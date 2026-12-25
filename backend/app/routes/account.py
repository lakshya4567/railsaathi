"""Google ID-token verification and per-user RailSaathi preferences."""
from datetime import datetime, timezone, timedelta
from uuid import uuid4

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
import jwt

from ..config import settings
from ..database import get_db

router = APIRouter(prefix="/api/account", tags=["account"])


class PreferencesPayload(BaseModel):
    home_station: dict | None = None
    language: str = Field(default="en", pattern="^(en|hi)$")
    personalization_enabled: bool = True


def verified_user(authorization: str | None):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sign in to continue")
    raw_token = authorization[7:].strip()

    # RailSaathi-issued Aether session tokens are signed server-side.
    if settings.auth_session_secret:
        try:
            app_claims = jwt.decode(
                raw_token, settings.auth_session_secret, algorithms=["HS256"],
                audience="railsaathi-api", issuer="railsaathi-api",
            )
            if app_claims.get("token_use") == "railsaathi_session" and app_claims.get("provider") == "aether" and app_claims.get("sub"):
                return {
                    "google_sub": f"aether:{app_claims['sub']}",
                    "email": app_claims.get("email", ""),
                    "name": app_claims.get("name", ""),
                    "picture": app_claims.get("picture", ""),
                    "provider": "aether",
                }
        except jwt.PyJWTError:
            pass

    if not settings.google_client_id:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured yet")
    try:
        claims = id_token.verify_oauth2_token(
            raw_token, google_requests.Request(), settings.google_client_id
        )
    except Exception:
        raise HTTPException(status_code=401, detail="Google sign-in token is invalid or expired")
    if not claims.get("sub") or not claims.get("email_verified"):
        raise HTTPException(status_code=401, detail="A verified Google account is required")
    return {
        "google_sub": claims["sub"], "email": claims.get("email", ""),
        "name": claims.get("name", ""), "picture": claims.get("picture", ""), "provider": "google",
    }


@router.get("/me")
def get_me(authorization: str | None = Header(default=None)):
    user = verified_user(authorization)
    profile = get_db()["user_profiles"].find_one({"google_sub": user["google_sub"]}, {"_id": 0}) or {}
    return {
        "user": {key: user.get(key, "") for key in ("email", "name", "picture")} | {"provider": user.get("provider", "google")},
        "preferences": profile.get("preferences", {
            "home_station": None, "language": "en", "personalization_enabled": True
        }),
    }


@router.put("/me/preferences")
def save_preferences(payload: PreferencesPayload, authorization: str | None = Header(default=None)):
    user = verified_user(authorization)
    home = payload.home_station
    if home is not None:
        code = home.get("code") if isinstance(home, dict) else None
        name = home.get("name") if isinstance(home, dict) else None
        if not isinstance(code, str) or not (1 <= len(code) <= 10):
            raise HTTPException(status_code=422, detail="Invalid home station")
        home = {"code": code.upper(), "name": str(name or "")[:80]}
    preferences = {
        "home_station": home, "language": payload.language,
        "personalization_enabled": payload.personalization_enabled,
    }
    get_db()["user_profiles"].update_one(
        {"google_sub": user["google_sub"]},
        {"$set": {
            "google_sub": user["google_sub"], "email": user["email"],
            "name": user["name"], "picture": user["picture"], "auth_provider": user.get("provider", "google"), "preferences": preferences,
        }},
        upsert=True,
    )
    return {"preferences": preferences}


# ── Saved journeys ──────────────────────────────────────────────────────────
class JourneyPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")
    train_number: str = Field(min_length=1, max_length=12)
    train_name: str = Field(default="", max_length=100)
    from_station: str = Field(min_length=1, max_length=100)
    to_station: str = Field(min_length=1, max_length=100)
    journey_date: str = Field(min_length=10, max_length=10)
    coach: str = Field(default="", max_length=20)
    seat: str = Field(default="", max_length=30)
    status_override: str | None = Field(default=None, pattern="^(upcoming|completed|cancelled)$")


def _clean_journey(payload: JourneyPayload, journey_id: str | None = None):
    try:
        datetime.strptime(payload.journey_date, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=422, detail="journey_date must use YYYY-MM-DD")
    values = [payload.train_number.strip(), payload.from_station.strip(), payload.to_station.strip()]
    if any(not value for value in values):
        raise HTTPException(status_code=422, detail="Train number and both stations are required")
    now = datetime.now(timezone.utc).isoformat()
    return {
        "id": journey_id or str(uuid4()),
        "train_number": payload.train_number.strip(),
        "train_name": payload.train_name.strip(),
        "from_station": payload.from_station.strip(),
        "to_station": payload.to_station.strip(),
        "journey_date": payload.journey_date,
        "coach": payload.coach.strip(),
        "seat": payload.seat.strip(),
        "status_override": payload.status_override,
        "created_at": now,
        "updated_at": now,
    }


@router.get("/me/journeys")
def get_journeys(authorization: str | None = Header(default=None)):
    user = verified_user(authorization)
    profile = get_db()["user_profiles"].find_one(
        {"google_sub": user["google_sub"]}, {"_id": 0, "journeys": 1}
    ) or {}
    return {"journeys": profile.get("journeys", [])}


@router.post("/me/journeys")
def add_journey(payload: JourneyPayload, authorization: str | None = Header(default=None)):
    user = verified_user(authorization)
    journey = _clean_journey(payload)
    get_db()["user_profiles"].update_one(
        {"google_sub": user["google_sub"]},
        {"$setOnInsert": {"google_sub": user["google_sub"]}, "$push": {"journeys": journey}},
        upsert=True,
    )
    return {"journey": journey}


@router.put("/me/journeys/{journey_id}")
def update_journey(journey_id: str, payload: JourneyPayload, authorization: str | None = Header(default=None)):
    user = verified_user(authorization)
    existing = get_db()["user_profiles"].find_one(
        {"google_sub": user["google_sub"], "journeys.id": journey_id},
        {"_id": 0, "journeys.$": 1},
    )
    if not existing or not existing.get("journeys"):
        raise HTTPException(status_code=404, detail="Saved journey not found")
    previous = existing["journeys"][0]
    journey = _clean_journey(payload, journey_id)
    journey["created_at"] = previous.get("created_at", journey["created_at"])
    result = get_db()["user_profiles"].update_one(
        {"google_sub": user["google_sub"], "journeys.id": journey_id},
        {"$set": {"journeys.$": journey}},
    )
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Saved journey not found")
    return {"journey": journey}


@router.delete("/me/journeys/{journey_id}")
def delete_journey(journey_id: str, authorization: str | None = Header(default=None)):
    user = verified_user(authorization)
    result = get_db()["user_profiles"].update_one(
        {"google_sub": user["google_sub"]},
        {"$pull": {"journeys": {"id": journey_id}}},
    )
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Account profile not found")
    return {"deleted": True}
