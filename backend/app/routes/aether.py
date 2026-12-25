"""Server-side Logto OIDC login for RailSaathi."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from secrets import token_urlsafe
from base64 import urlsafe_b64encode
from urllib.parse import urlencode

import jwt
import requests
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import RedirectResponse
from jwt import PyJWKClient
from pymongo import ReturnDocument

from ..config import settings
from ..database import get_db

router = APIRouter(prefix="/api/account/aether", tags=["account"])


def _frontend_url():
    # The production frontend is the only post-authentication destination.
    return "https://www.railsaathi.isroot.in/"


def _oidc_metadata():
    endpoint = settings.logto_endpoint.rstrip("/")
    discovery_url = f"{endpoint}/oidc/.well-known/openid-configuration"
    response = requests.get(discovery_url, timeout=10)
    response.raise_for_status()
    metadata = response.json()
    required = ("authorization_endpoint", "token_endpoint", "jwks_uri", "issuer")
    if any(not metadata.get(key) for key in required):
        raise RuntimeError("Logto discovery document is incomplete")
    return metadata


def _ready():
    if not (settings.logto_app_id and settings.logto_app_secret and settings.auth_session_secret):
        raise HTTPException(status_code=503, detail="Aether sign-in is not configured")
    if len(settings.auth_session_secret) < 32:
        raise HTTPException(status_code=503, detail="Aether session configuration is invalid")


@router.get("/login")
def aether_login():
    _ready()
    try:
        metadata = _oidc_metadata()
    except Exception:
        raise HTTPException(status_code=503, detail="Aether sign-in is temporarily unavailable")

    state = token_urlsafe(32)
    nonce = token_urlsafe(32)
    code_verifier = token_urlsafe(64)
    code_challenge = urlsafe_b64encode(sha256(code_verifier.encode()).digest()).rstrip(b"=").decode()
    now = datetime.now(timezone.utc)
    get_db()["auth_transactions"].insert_one({
        "_id": state,
        "nonce": nonce,
        "code_verifier": code_verifier,
        "created_at": now,
        "expires_at": now + timedelta(minutes=10),
    })
    callback_uri = "https://railsaathi-api.vercel.app/api/account/aether/callback"
    params = {
        "client_id": settings.logto_app_id,
        "redirect_uri": callback_uri,
        "response_type": "code",
        "scope": "openid profile email",
        "state": state,
        "nonce": nonce,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
    }
    return RedirectResponse(f"{metadata['authorization_endpoint']}?{urlencode(params)}", status_code=302)


@router.get("/callback")
def aether_callback(code: str | None = None, state: str | None = None, error: str | None = None):
    if error or not code or not state:
        return RedirectResponse(_frontend_url() + "?" + urlencode({"aether_error": "signin_failed"}), status_code=302)

    now = datetime.now(timezone.utc)
    transaction = get_db()["auth_transactions"].find_one_and_delete({
        "_id": state,
        "expires_at": {"$gt": now},
    })
    if not transaction:
        return RedirectResponse(_frontend_url() + "?" + urlencode({"aether_error": "session_expired"}), status_code=302)

    try:
        metadata = _oidc_metadata()
        callback_uri = "https://railsaathi-api.vercel.app/api/account/aether/callback"
        token_response = requests.post(
            metadata["token_endpoint"],
            data={
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": callback_uri,
                "code_verifier": transaction["code_verifier"],
            },
            auth=(settings.logto_app_id, settings.logto_app_secret),
            timeout=15,
        )
        token_response.raise_for_status()
        id_token_value = token_response.json().get("id_token")
        if not id_token_value:
            raise ValueError("No ID token returned")

        jwks = PyJWKClient(metadata["jwks_uri"], cache_keys=True)
        signing_key = jwks.get_signing_key_from_jwt(id_token_value)
        claims = jwt.decode(
            id_token_value,
            signing_key.key,
            algorithms=["RS256"],
            audience=settings.logto_app_id,
            issuer=metadata["issuer"],
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
        )
        if claims.get("nonce") != transaction["nonce"]:
            raise ValueError("OIDC nonce mismatch")
        if claims.get("email") and claims.get("email_verified") is not True:
            raise ValueError("A verified email is required")

        handoff = token_urlsafe(32)
        get_db()["auth_handoffs"].insert_one({
            "_id": sha256(handoff.encode()).hexdigest(),
            "sub": claims["sub"],
            "email": claims.get("email", ""),
            "name": claims.get("name", ""),
            "picture": claims.get("picture", ""),
            "created_at": now,
            "expires_at": now + timedelta(minutes=2),
        })
        return RedirectResponse(_frontend_url() + "?" + urlencode({"aether_code": handoff}), status_code=302)
    except Exception:
        return RedirectResponse(_frontend_url() + "?" + urlencode({"aether_error": "verification_failed"}), status_code=302)


@router.post("/exchange")
def exchange_handoff(payload: dict):
    _ready()
    code = payload.get("code") if isinstance(payload, dict) else None
    if not isinstance(code, str) or len(code) < 20 or len(code) > 200:
        raise HTTPException(status_code=400, detail="Invalid sign-in handoff")
    code_hash = sha256(code.encode()).hexdigest()
    now = datetime.now(timezone.utc)
    handoff = get_db()["auth_handoffs"].find_one_and_delete({
        "_id": code_hash,
        "expires_at": {"$gt": now},
    })
    if not handoff:
        raise HTTPException(status_code=401, detail="Sign-in link expired or already used")

    session = jwt.encode({
        "iss": "railsaathi-api",
        "aud": "railsaathi-api",
        "sub": handoff["sub"],
        "provider": "aether",
        "token_use": "railsaathi_session",
        "email": handoff.get("email", ""),
        "name": handoff.get("name", ""),
        "picture": handoff.get("picture", ""),
        "iat": now,
        "exp": now + timedelta(days=7),
    }, settings.auth_session_secret, algorithm="HS256")
    return {"token": session}
