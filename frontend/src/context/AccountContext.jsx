import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getAccountProfile, exchangeAetherCode, beginAetherSignIn } from '../services/api'

const AccountContext = createContext(null)
const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
const ACCOUNT_KEY = 'railsaathi_google_account_v1'
const AETHER_TOKEN_KEY = 'railsaathi_aether_session_v1'

function readCachedAccount() {
  try { return JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null') } catch { return null }
}

export function AccountProvider({ children }) {
  const [account, setAccount] = useState(readCachedAccount)
  const [googleCredential, setGoogleCredential] = useState(null)
  const [accountError, setAccountError] = useState('')
  const [signInOpen, setSignInOpen] = useState(false)
  const [gisReady, setGisReady] = useState(false)
  const googleButtonRef = useRef(null)


  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams(window.location.search)
    const handoffCode = params.get('aether_code')
    const aetherError = params.get('aether_error')
    const cleanUrl = () => {
      params.delete('aether_code')
      params.delete('aether_error')
      const query = params.toString()
      window.history.replaceState({}, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash)
    }

    if (handoffCode) {
      cleanUrl()
      ;(async () => {
        try {
          const result = await exchangeAetherCode(handoffCode)
          const profile = await getAccountProfile(result.token)
          if (cancelled) return
          setGoogleCredential(result.token)
          setAccount(profile.user)
          setAccountError('')
          try {
            localStorage.setItem(AETHER_TOKEN_KEY, result.token)
            localStorage.setItem(ACCOUNT_KEY, JSON.stringify(profile.user))
          } catch {}
        } catch (error) {
          if (!cancelled) { setAccountError(error.message || 'Aether sign-in could not be completed.'); setSignInOpen(true) }
        }
      })()
    } else if (aetherError) {
      cleanUrl()
      setAccountError('Aether sign-in could not be completed. Please try again.')
      setSignInOpen(true)
    } else {
      let savedToken = null
      try { savedToken = localStorage.getItem(AETHER_TOKEN_KEY) } catch {}
      if (savedToken) {
        getAccountProfile(savedToken).then((profile) => {
          if (cancelled) return
          setGoogleCredential(savedToken)
          setAccount(profile.user)
        }).catch(() => {
          try { localStorage.removeItem(AETHER_TOKEN_KEY) } catch {}
          if (!cancelled) setGoogleCredential(null)
        })
      }
    }
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return undefined
    let cancelled = false
    const onCredential = async (response) => {
      if (!response?.credential) return
      setAccountError('')
      try {
        const profile = await getAccountProfile(response.credential)
        if (cancelled) return
        setGoogleCredential(response.credential)
        try { localStorage.removeItem(AETHER_TOKEN_KEY) } catch {}
        setAccount(profile.user)
        setSignInOpen(false)
        try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(profile.user)) } catch {}
      } catch (error) {
        if (!cancelled) {
          setGoogleCredential(null)
          setAccountError(error.message || 'Could not load your RailSaathi account.')
        }
      }
    }
    window.__railsaathiGoogleCredentialHandler = onCredential
    const initialize = () => {
      if (cancelled || !window.google?.accounts?.id) return
      if (!window.__railsaathiGoogleInitialized) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          auto_select: false,
          callback: (response) => window.__railsaathiGoogleCredentialHandler?.(response),
        })
        window.__railsaathiGoogleInitialized = true
      }
      if (!cancelled) setGisReady(true)
    }
    if (window.google?.accounts?.id) initialize()
    else {
      let script = document.querySelector('script[data-railsaathi-google-identity]')
      if (!script) {
        script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.defer = true
        script.dataset.railsaathiGoogleIdentity = 'true'
        document.head.appendChild(script)
      }
      script.addEventListener('load', initialize)
      script.addEventListener('error', () => {
        if (!cancelled) setAccountError('Google sign-in could not load. Check your connection and try again.')
      })
    }
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!signInOpen || !gisReady || !googleButtonRef.current || !window.google?.accounts?.id) return
    googleButtonRef.current.innerHTML = ''
    window.google.accounts.id.renderButton(googleButtonRef.current, {
      type: 'standard',
      theme: 'filled_black',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      width: 260,
      logo_alignment: 'left',
    })
  }, [signInOpen, gisReady])

  const promptSignIn = () => {
    setAccountError('')
    if (!GOOGLE_CLIENT_ID) {
      setAccountError('Google sign-in is not configured. Please try again later.')
      setSignInOpen(true)
      return
    }
    setSignInOpen(true)
  }
  const signOut = () => {
    window.google?.accounts?.id?.disableAutoSelect()
    setGoogleCredential(null)
    setAccount(null)
    setAccountError('')
    setSignInOpen(false)
    try { localStorage.removeItem(ACCOUNT_KEY); localStorage.removeItem(AETHER_TOKEN_KEY) } catch {}
  }

  const value = useMemo(() => ({ account, googleCredential, accountError, promptSignIn, signOut }), [account, googleCredential, accountError])
  return (
    <AccountContext.Provider value={value}>
      {children}
      {signInOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setSignInOpen(false) }}
        >
          <section className="w-full max-w-sm rounded-2xl border border-[var(--c-slate-border)] bg-[var(--c-slate-dark)] p-6 text-center shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="railsaathi-signin-title">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-lg font-bold text-amber-500">R</div>
            <h2 id="railsaathi-signin-title" className="text-lg font-bold text-[var(--c-text-main)]">Sign in to RailSaathi</h2>
            <p className="mt-2 text-sm text-[var(--c-text-muted)]">Choose an account provider to sync your preferences and saved journeys across devices.</p>
            <div className="mt-5 flex min-h-11 justify-center">
              {gisReady ? <div ref={googleButtonRef} /> : <p className="self-center text-xs text-[var(--c-text-muted)]">{GOOGLE_CLIENT_ID ? 'Loading Google sign-in…' : 'Google sign-in is not configured for this deployment.'}</p>}
            </div>
            <div className="mt-3"><button type="button" onClick={() => { setAccountError(''); beginAetherSignIn() }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--c-slate-border)] bg-[var(--c-slate-surface)] px-4 py-2 text-sm font-semibold text-[var(--c-text-main)] transition hover:border-amber-500/60 hover:bg-amber-500/10"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-black text-black">A</span>Sign in with Aether</button></div>
            {accountError && <p className="mt-3 text-xs text-red-400" role="alert">{accountError}</p>}
            <button type="button" onClick={() => setSignInOpen(false)} className="mt-5 rounded-lg px-4 py-2 text-sm font-semibold text-[var(--c-text-muted)] hover:bg-[var(--c-slate-surface)]">Continue as guest / Close</button>
          </section>
        </div>
      )}
    </AccountContext.Provider>
  )
}

export function useRailSaathiAccount() {
  const value = useContext(AccountContext)
  if (!value) throw new Error('useRailSaathiAccount must be used inside AccountProvider')
  return value
}
