import React, { useEffect, useState } from 'react'
import { useRailSaathiAccount } from '../context/AccountContext'
import { searchStations, saveAccountPreferences } from '../services/api'
import { DEFAULT_PREFS, loadPrefs, savePrefs } from '../utils/prefs'
import { SunIcon, MoonIcon, GlobeIcon, SearchIcon, SpeakerIcon, MicIcon, InfoIcon, SettingsIcon } from './Icons'

const SECTIONS = [
  { id: 'account', label: 'Account', description: 'Your RailSaathi profile' },
  { id: 'appearance', label: 'Appearance', description: 'Theme and interface' },
  { id: 'preferences', label: 'Preferences', description: 'Language and home station' },
  { id: 'notifications', label: 'Notifications', description: 'Alerts and reminders' },
  { id: 'journey-ai', label: 'Journey AI', description: 'Assistant preferences' },
  { id: 'privacy', label: 'Privacy & Data', description: 'Control your local preferences' },
  { id: 'about', label: 'About RailSaathi', description: 'Version and project information' },
]

function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="settings-toggle-row">
      <span className="min-w-0"><strong>{label}</strong>{description && <small>{description}</small>}</span>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="settings-switch" aria-hidden="true" />
    </label>
  )
}

export default function Settings({ theme, setTheme, lang, setLang }) {
  const { account, googleCredential, accountError, promptSignIn, signOut } = useRailSaathiAccount()
  const [section, setSection] = useState('account')
  const [prefs, setPrefs] = useState(loadPrefs)
  const [stationQuery, setStationQuery] = useState('')
  const [stationHits, setStationHits] = useState([])
  const [stationLoading, setStationLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [syncError, setSyncError] = useState('')

  useEffect(() => { savePrefs(prefs) }, [prefs])
  useEffect(() => { try { localStorage.setItem('railsaathi_theme', theme) } catch {} }, [theme])

  useEffect(() => {
    if (!googleCredential || !account) return
    saveAccountPreferences(googleCredential, { ...prefs, language: lang })
      .then(() => setSyncError(''))
      .catch((error) => setSyncError(error.message || 'Could not sync preferences.'))
  }, [prefs, googleCredential, account, lang])

  useEffect(() => {
    if (stationQuery.trim().length < 2) { setStationHits([]); return undefined }
    let cancelled = false
    const timer = setTimeout(async () => {
      setStationLoading(true)
      try {
        const result = await searchStations(stationQuery.trim(), 1, 6)
        if (!cancelled) setStationHits(result.results || [])
      } catch {
        if (!cancelled) setStationHits([])
      } finally {
        if (!cancelled) setStationLoading(false)
      }
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [stationQuery])

  const updatePref = (key, value) => setPrefs((current) => ({ ...current, [key]: value }))
  const chooseStation = (station) => {
    updatePref('home_station', { code: station.code, name: station.name })
    setStationQuery('')
    setStationHits([])
    setNotice('Home station updated.')
  }
  const clearLocalPrefs = () => {
    if (!window.confirm('Reset your saved Journey AI preferences in this browser? Your RailSaathi account will not be deleted.')) return
    setPrefs({ ...DEFAULT_PREFS })
    setStationQuery('')
    setNotice('Local Journey AI preferences reset.')
  }

  const active = SECTIONS.find((item) => item.id === section) || SECTIONS[0]

  return (
    <section className="settings-page animate-fade-in">
      <div className="settings-heading">
        <div className="settings-heading-icon"><SettingsIcon /></div>
        <div><span className="settings-eyebrow">RAILSAATHI CONTROL CENTRE</span><h1>Settings</h1><p>Manage your account and app experience.</p></div>
      </div>

      <div className="settings-layout">
        <aside className="settings-nav" aria-label="Settings categories">
          {SECTIONS.map((item) => (
            <button key={item.id} type="button" className={section === item.id ? 'active' : ''} onClick={() => { setSection(item.id); setNotice('') }}>
              <span>{item.label}</span><small>{item.description}</small>
            </button>
          ))}
        </aside>

        <div className="settings-content">
          <div className="settings-content-heading"><div><span className="settings-eyebrow">SETTINGS</span><h2>{active.label}</h2><p>{active.description}</p></div></div>

          {section === 'account' && (
            <div className="settings-card">
              {account ? (
                <div className="settings-profile">
                  {account.picture ? <img src={account.picture} alt="" referrerPolicy="no-referrer" /> : <div className="settings-avatar-fallback">RS</div>}
                  <div className="min-w-0 flex-1"><strong>{account.name || 'RailSaathi account'}</strong><small>{account.email}</small><span className="settings-status">Google account connected</span></div>
                  <button className="settings-secondary-button" type="button" onClick={signOut}>Sign out</button>
                </div>
              ) : (
                <div className="settings-empty-account"><div className="settings-avatar-fallback">RS</div><div><strong>Continue as a guest</strong><p>Sign in with Google to sync your supported preferences across devices.</p><button className="settings-primary-button" type="button" onClick={promptSignIn}>Continue with Google</button></div></div>
              )}
              {(accountError || syncError) && <p className="settings-error" role="alert">{accountError || syncError}</p>}
              <p className="settings-note">Guest mode remains available. Signing out does not delete your saved browser preferences.</p>
            </div>
          )}

          {section === 'appearance' && (
            <div className="settings-card">
              <div className="settings-option"><div className="settings-option-icon">{theme === 'dark' ? <MoonIcon /> : <SunIcon />}</div><div><strong>Colour theme</strong><small>Choose how RailSaathi looks on this device.</small></div></div>
              <div className="settings-choice-row">
                <button type="button" className={theme === 'dark' ? 'selected' : ''} onClick={() => setTheme('dark')}><MoonIcon /> Dark</button>
                <button type="button" className={theme === 'light' ? 'selected' : ''} onClick={() => setTheme('light')}><SunIcon /> Light</button>
              </div>
              <p className="settings-note">Your theme choice is saved in this browser.</p>
            </div>
          )}

          {section === 'preferences' && (
            <div className="settings-card settings-stack">
              <div><strong>App language</strong><small className="settings-help">Choose the language used by supported RailSaathi interface sections.</small><div className="settings-choice-row"><button type="button" className={lang === 'en' ? 'selected' : ''} onClick={() => setLang('en')}><GlobeIcon /> English</button><button type="button" className={lang === 'hi' ? 'selected' : ''} onClick={() => setLang('hi')}><GlobeIcon /> हिन्दी</button></div></div>
              <div className="settings-divider" />
              <div><strong>Home station</strong><small className="settings-help">Used by Journey AI when you ask for journeys starting from home.</small>
                {prefs.home_station ? <div className="settings-home-station"><span>{prefs.home_station.code}</span><strong>{prefs.home_station.name}</strong><button type="button" onClick={() => updatePref('home_station', null)}>Remove</button></div> : <div className="settings-search-wrap"><SearchIcon /><input value={stationQuery} onChange={(e) => setStationQuery(e.target.value)} placeholder="Search station name or code..." />{stationLoading && <small>Searching…</small>}</div>}
                {stationHits.length > 0 && <div className="settings-station-results">{stationHits.map((station) => <button type="button" key={station.code} onClick={() => chooseStation(station)}><span>{station.code}</span>{station.name}</button>)}</div>}
              </div>
            </div>
          )}

          {section === 'notifications' && (
            <div className="settings-card settings-coming-soon"><div className="settings-option-icon"><InfoIcon /></div><strong>Notification controls are coming soon</strong><p>Journey reminders and railway update alerts are not enabled yet. We’ll add controls here when those notification features are available.</p></div>
          )}

          {section === 'journey-ai' && (
            <div className="settings-card settings-stack">
              <Toggle checked={prefs.personalization_enabled !== false} onChange={(value) => updatePref('personalization_enabled', value)} label="Journey AI personalization" description="Allow the assistant to use your saved home station preference." />
              <div className="settings-divider" />
              <Toggle checked={prefs.speak} onChange={(value) => updatePref('speak', value)} label="Read answers aloud" description="Use your browser’s speech synthesis to read assistant replies." />
              <div className="settings-divider" />
              <Toggle checked={prefs.autoSendVoice} onChange={(value) => updatePref('autoSendVoice', value)} label="Automatically send completed voice input" description="Send a voice transcription when speech recognition finishes." />
              <p className="settings-note">These assistant controls are saved locally. Supported account preferences also sync when you are signed in.</p>
            </div>
          )}

          {section === 'privacy' && (
            <div className="settings-card settings-stack">
              <div><strong>Personalization data</strong><small className="settings-help">Turn off Journey AI personalization at any time. This prevents the assistant from using your saved home station preference.</small><Toggle checked={prefs.personalization_enabled !== false} onChange={(value) => updatePref('personalization_enabled', value)} label="Allow personalization" /></div>
              <div className="settings-divider" />
              <div><strong>Reset browser preferences</strong><small className="settings-help">Resets your saved home station and Journey AI options on this browser. It does not delete your account or server-side profile.</small><button type="button" className="settings-danger-button" onClick={clearLocalPrefs}>Reset local preferences</button></div>
            </div>
          )}

          {section === 'about' && (
            <div className="settings-card settings-stack">
              <div className="settings-about-brand"><span className="settings-brand-mark">R</span><div><strong>RailSaathi</strong><small>Your railway companion</small></div></div>
              <div className="settings-about-row"><span>Application</span><strong>RailSaathi Web</strong></div>
              <div className="settings-about-row"><span>Version</span><strong>1.0.0</strong></div>
              <div className="settings-about-row"><span>Documentation</span><a href="/docs/" target="_blank" rel="noreferrer">Open documentation ↗</a></div>
              <p className="settings-note">Train routes and journey information are based on the RailSaathi railway database. They should not be treated as live train-running status unless explicitly identified as live data.</p>
            </div>
          )}

          {notice && <p className="settings-notice" role="status">{notice}</p>}
          {syncError && section !== 'account' && <p className="settings-error" role="alert">{syncError}</p>}
        </div>
      </div>
    </section>
  )
}
