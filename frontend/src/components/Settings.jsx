import React, { useEffect, useState } from 'react'
import { useRailSaathiAccount } from '../context/AccountContext'
import { searchStations, saveAccountPreferences } from '../services/api'
import { DEFAULT_PREFS, loadPrefs, savePrefs } from '../utils/prefs'
import { makeT } from '../utils/i18n'
import { useRailSaathiTicket } from '../context/TicketContext'
import { SunIcon, MoonIcon, GlobeIcon, SearchIcon, SpeakerIcon, MicIcon, InfoIcon, SettingsIcon } from './Icons'

const SECTION_KEYS = [
  ['account','settings.account','settings.accountDesc'],['ticket','Saved ticket','Manage your saved journey details'],['appearance','settings.appearance','settings.appearanceDesc'],['preferences','settings.preferences','settings.preferencesDesc'],['notifications','settings.notifications','settings.notificationsDesc'],['journey-ai','settings.journeyAI','settings.journeyAIDesc'],['privacy','settings.privacy','settings.privacyDesc'],['about','settings.about','settings.aboutDesc'],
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
  const { ticket, openTicket, clearTicket } = useRailSaathiTicket()
  const t = makeT(lang)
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
    setNotice(t('settings.homeUpdated'))
  }
  const chooseLanguage = (value) => {
    if (value === 'en' || value === 'hi') {
      setLang(value)
      updatePref('browser_translation_language', '')
      setNotice('')
      return
    }
    updatePref('browser_translation_language', value)
    setNotice(t('settings.browserTranslateSelected'))
  }

  const clearLocalPrefs = () => {
    if (!window.confirm(t('settings.resetConfirm'))) return
    setPrefs({ ...DEFAULT_PREFS })
    setStationQuery('')
    setNotice(t('settings.resetDone'))
  }

  const sections = SECTION_KEYS.map(([id, label, description]) => ({ id, label: t(label), description: t(description) }))
  const active = sections.find((item) => item.id === section) || sections[0]

  return (
    <section className="settings-page animate-fade-in">
      <div className="settings-heading">
        <div className="settings-heading-icon"><SettingsIcon /></div>
        <div><span className="settings-eyebrow">{t('settings.eyebrow')}</span><h1>{t('settings.title')}</h1><p>{t('settings.subtitle')}</p></div>
      </div>

      <div className="settings-layout">
        <aside className="settings-nav" aria-label={t('settings.categoriesAria')}>
          {sections.map((item) => (
            <button key={item.id} type="button" className={section === item.id ? 'active' : ''} onClick={() => { setSection(item.id); setNotice('') }}>
              <span>{item.label}</span><small>{item.description}</small>
            </button>
          ))}
        </aside>

        <div className="settings-content">
          <div className="settings-content-heading"><div><span className="settings-eyebrow">{t('settings.panelEyebrow')}</span><h2>{active.label}</h2><p>{active.description}</p></div></div>

          {section === 'account' && (
            <div className="settings-card">
              {account ? (
                <div className="settings-profile">
                  {account.picture ? <img src={account.picture} alt="" referrerPolicy="no-referrer" /> : <div className="settings-avatar-fallback">RS</div>}
                  <div className="min-w-0 flex-1"><strong>{account.name || 'RailSaathi account'}</strong><small>{account.email}</small><span className="settings-status">{t('settings.connected')}</span></div>
                  <button className="settings-secondary-button" type="button" onClick={signOut}>{t('settings.signOut')}</button>
                </div>
              ) : (
                <div className="settings-empty-account"><div className="settings-avatar-fallback">RS</div><div><strong>{t('settings.guest')}</strong><p>{t('settings.guestDesc')}</p><button className="settings-primary-button" type="button" onClick={promptSignIn}>{t('settings.continueGoogle')}</button></div></div>
              )}
              {(accountError || syncError) && <p className="settings-error" role="alert">{accountError || syncError}</p>}
              <p className="settings-note">{t('settings.guestNote')}</p>
            </div>
          )}

          {section === 'ticket' && (
            <div className="settings-card settings-stack">
              <div>
                <strong>Passenger ticket details</strong>
                <small className="settings-help">Save your current journey details on this device. Journey AI can use them when you ask for help.</small>
              </div>
              {ticket ? (
                <div className="rounded-xl border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] p-4 text-sm">
                  <div className="mb-2 font-bold text-[var(--c-text-main)]">{ticket.train || 'Train not added'}</div>
                  <div className="text-[var(--c-text-muted)]">{ticket.from_station} → {ticket.to_station}</div>
                  <div className="mt-1 text-xs text-[var(--c-text-muted)]">{[ticket.journey_date, ticket.coach, ticket.seat].filter(Boolean).join(' · ') || 'No date or seat details added'}</div>
                </div>
              ) : <p className="settings-note">No ticket details saved on this device yet.</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="settings-primary-button" onClick={openTicket}>{ticket ? 'Edit ticket details' : 'Add ticket'}</button>
                {ticket && <button type="button" className="settings-danger-button" onClick={clearTicket}>Remove saved ticket</button>}
              </div>
              <p className="settings-note">Stored only in this browser's local storage. It is not synced to your Google account. When you message Journey AI, these saved fields are sent with that request so it can help with your journey. Do not save PNRs or passenger/payment information here.</p>
            </div>
          )}

          {section === 'appearance' && (
            <div className="settings-card">
              <div className="settings-option"><div className="settings-option-icon">{theme === 'dark' ? <MoonIcon /> : <SunIcon />}</div><div><strong>{t('settings.theme')}</strong><small>{t('settings.themeDesc')}</small></div></div>
              <div className="settings-choice-row">
                <button type="button" className={theme === 'dark' ? 'selected' : ''} onClick={() => setTheme('dark')}><MoonIcon /> {t('settings.dark')}</button>
                <button type="button" className={theme === 'light' ? 'selected' : ''} onClick={() => setTheme('light')}><SunIcon /> {t('settings.light')}</button>
              </div>
              <p className="settings-note">{t('settings.themeNote')}</p>
            </div>
          )}

          {section === 'preferences' && (
            <div className="settings-card settings-stack">
              <div>
                <strong>{t('settings.appLanguage')}</strong>
                <small className="settings-help">{t('settings.appLanguageDesc')}</small>
                <select className="settings-language-select" value={prefs.browser_translation_language || lang} onChange={(e) => chooseLanguage(e.target.value)} aria-label={t('settings.appLanguage')}>
                  <option value="en">English — English</option>
                  <option value="hi">हिन्दी — Hindi</option>
                  <optgroup label="Other Indian languages · Browser translation">
                    <option value="as">অসমীয়া — Assamese</option>
                    <option value="bn">বাংলা — Bengali</option>
                    <option value="brx">बड़ो — Bodo</option>
                    <option value="doi">डोगरी — Dogri</option>
                    <option value="gu">ગુજરાતી — Gujarati</option>
                    <option value="kn">ಕನ್ನಡ — Kannada</option>
                    <option value="ks">कॉशुर / كٲشُر — Kashmiri</option>
                    <option value="gom">कोंकणी — Konkani</option>
                    <option value="mai">मैथिली — Maithili</option>
                    <option value="ml">മലയാളം — Malayalam</option>
                    <option value="mni">মৈতৈলোন্ — Manipuri (Meitei)</option>
                    <option value="mr">मराठी — Marathi</option>
                    <option value="ne">नेपाली — Nepali</option>
                    <option value="or">ଓଡ଼ିଆ — Odia</option>
                    <option value="pa">ਪੰਜਾਬੀ — Punjabi</option>
                    <option value="sa">संस्कृतम् — Sanskrit</option>
                    <option value="sat">ᱥᱟᱱᱛᱟᱲᱤ — Santali</option>
                    <option value="sd">سنڌي — Sindhi</option>
                    <option value="ta">தமிழ் — Tamil</option>
                    <option value="te">తెలుగు — Telugu</option>
                    <option value="ur">اردو — Urdu</option>
                  </optgroup>
                </select>
                {prefs.browser_translation_language && <div className="settings-browser-translate-note" role="status">
                  <strong>{t('settings.browserTranslateTitle')}</strong>
                  <p>{t('settings.browserTranslateHow')}</p>
                  <p>{t('settings.browserTranslateLimit')}</p>
                </div>}
              </div>
              <div className="settings-divider" />
              <div><strong>{t('settings.homeStation')}</strong><small className="settings-help">{t('settings.homeStationDesc')}</small>
                {prefs.home_station ? <div className="settings-home-station"><span>{prefs.home_station.code}</span><strong>{prefs.home_station.name}</strong><button type="button" onClick={() => updatePref('home_station', null)}>{t('settings.remove')}</button></div> : <div className="settings-search-wrap"><SearchIcon /><input value={stationQuery} onChange={(e) => setStationQuery(e.target.value)} placeholder={t('settings.searchStation')} />{stationLoading && <small>{t('settings.searching')}</small>}</div>}
                {stationHits.length > 0 && <div className="settings-station-results">{stationHits.map((station) => <button type="button" key={station.code} onClick={() => chooseStation(station)}><span>{station.code}</span>{station.name}</button>)}</div>}
              </div>
            </div>
          )}

          {section === 'notifications' && (
            <div className="settings-card settings-coming-soon"><div className="settings-option-icon"><InfoIcon /></div><strong>{t('settings.notificationsSoon')}</strong><p>{t('settings.remindersText')} {t('settings.notificationsDescLong')}</p></div>
          )}

          {section === 'journey-ai' && (
            <div className="settings-card settings-stack">
              <Toggle checked={prefs.personalization_enabled !== false} onChange={(value) => updatePref('personalization_enabled', value)} label={t('settings.personalization')} description={t('settings.personalizationDesc')} />
              <div className="settings-divider" />
              <Toggle checked={prefs.speak} onChange={(value) => updatePref('speak', value)} label={t('settings.speak')} description={t('settings.speakDesc')} />
              <div className="settings-divider" />
              <Toggle checked={prefs.autoSendVoice} onChange={(value) => updatePref('autoSendVoice', value)} label={t('settings.autoVoice')} description={t('settings.autoVoiceDesc')} />
              <p className="settings-note">{t('settings.aiNote')}</p>
            </div>
          )}

          {section === 'privacy' && (
            <div className="settings-card settings-stack">
              <div><strong>{t('settings.personalizationData')}</strong><small className="settings-help">{t('settings.personalizationDataDesc')}</small><Toggle checked={prefs.personalization_enabled !== false} onChange={(value) => updatePref('personalization_enabled', value)} label={t('settings.allowPersonalization')} /></div>
              <div className="settings-divider" />
              <div><strong>{t('settings.resetPrefs')}</strong><small className="settings-help">{t('settings.resetPrefsDesc')}</small><button type="button" className="settings-danger-button" onClick={clearLocalPrefs}>{t('settings.reset')}</button></div>
            </div>
          )}

          {section === 'about' && (
            <div className="settings-card settings-stack">
              <div className="settings-about-brand"><span className="settings-brand-mark">R</span><div><strong>RailSaathi</strong><small>{t('settings.tagline')}</small></div></div>
              <div className="settings-about-row"><span>{t('settings.application')}</span><strong>RailSaathi Web</strong></div>
              <div className="settings-about-row"><span>{t('settings.version')}</span><strong>1.0.0</strong></div>
              <div className="settings-about-row"><span>{t('settings.documentation')}</span><a href="/docs/" target="_blank" rel="noreferrer">{t('settings.openDocs')}</a></div>
              <p className="settings-note">{t('settings.disclaimer')}</p>
            </div>
          )}

          {notice && <p className="settings-notice" role="status">{notice}</p>}
          {syncError && section !== 'account' && <p className="settings-error" role="alert">{syncError}</p>}
        </div>
      </div>
    </section>
  )
}
