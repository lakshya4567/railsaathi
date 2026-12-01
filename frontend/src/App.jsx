import React, { useState, useEffect } from 'react'
import Navbar from './components/Navbar'
import Home from './components/Home'
import Trains from './components/Trains'
import Stations from './components/Stations'
import NationalMap from './components/NationalMap'
import JourneyAssistant from './components/JourneyAssistant'
import JourneyAIWidget from './components/JourneyAIWidget'
import Services from './components/Services'
import LiveTracking from './components/LiveTracking'
import Settings from './components/Settings'
import MyJourneys from './components/MyJourneys'
import Helplines from './components/Helplines'
import TrainDetailModal from './components/TrainDetailModal'
import StationDetailModal from './components/StationDetailModal'
import { TrainIcon } from './components/Icons'
import { getInitialLang, saveLang } from './utils/i18n'
import { AccountProvider, useRailSaathiAccount } from './context/AccountContext'
import { TicketProvider, useRailSaathiTicket } from './context/TicketContext'
import { makeT } from './utils/i18n'
import { getSavedJourneys } from './services/api'

// Dark is the default appearance. A passenger's saved choice (via the theme button) still wins.
const DEFAULT_THEME = 'dark'
const SEARCH_HISTORY_KEY = 'railsaathi_search_history_v1'
function loadSearchHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '[]')
    return Array.isArray(saved) ? saved.slice(0, 30) : []
  } catch { return [] }
}
function loadSavedJourneys() {
  try {
    const saved = JSON.parse(localStorage.getItem('railsaathi_my_journeys_v1') || '[]')
    return Array.isArray(saved) ? saved.slice(0, 50) : []
  } catch { return [] }
}
function getInitialTheme() {
  try {
    const saved = localStorage.getItem('railsaathi_theme')
    return saved === 'light' || saved === 'dark' ? saved : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME // storage blocked (private mode, etc.)
  }
}

function AppContent() {
  const { ticket } = useRailSaathiTicket()
  const { googleCredential } = useRailSaathiAccount()
  const [activeTab, setActiveTab] = useState('home')
  const [theme, setTheme] = useState(getInitialTheme)
  const [selectedTrainNumber, setSelectedTrainNumber] = useState(null)
  const [mapSelectedTrainNumber, setMapSelectedTrainNumber] = useState(null)
  const [selectedStationCode, setSelectedStationCode] = useState(null)
  const [mapInitialTrain, setMapInitialTrain] = useState(null)
  const [lang, setLangState] = useState(getInitialLang)
  const [assistantQuestion, setAssistantQuestion] = useState(null)
  const [servicesInitial, setServicesInitial] = useState(null)
  const [pageSearchState, setPageSearchState] = useState(null)
  const [searchHistory, setSearchHistory] = useState(loadSearchHistory)
  const [savedJourneys, setSavedJourneys] = useState(loadSavedJourneys)

  useEffect(() => {
    if (!googleCredential) return undefined
    let cancelled = false
    getSavedJourneys(googleCredential)
      .then((result) => {
        if (!cancelled && Array.isArray(result.journeys)) setSavedJourneys(result.journeys.slice(0, 50))
      })
      .catch(() => { /* My Journeys shows account-sync errors when opened. */ })
    return () => { cancelled = true }
  }, [googleCredential])

  // Page components publish small, non-sensitive search snapshots here. This state
  // survives page unmounts so Journey AI can understand what was just explored.
  useEffect(() => {
    const receivePageState = (event) => {
      const detail = event.detail
      if (!detail || !['trains', 'stations', 'map', 'helplines', 'route', 'train-detail', 'station-detail'].includes(detail.kind)) return
      const safeQuery = typeof detail.query === 'string' ? detail.query.slice(0, 100) : ''
      setPageSearchState({
        kind: detail.kind,
        page: detail.page || detail.kind,
        query: safeQuery,
        total: Number.isFinite(detail.total) ? Math.max(0, Math.min(detail.total, 1000000)) : null,
        results: Array.isArray(detail.results) ? detail.results.slice(0, 8) : [],
      })
      // Keep a compact, non-sensitive app-wide history for Journey AI.
      // PNRs, passenger details, account data and free-form form contents are never recorded.
      if (!safeQuery && !['train-detail', 'station-detail'].includes(detail.kind)) return
      const entry = {
        kind: detail.kind,
        page: typeof detail.page === 'string' ? detail.page.slice(0, 24) : detail.kind,
        query: safeQuery,
        total: Number.isFinite(detail.total) ? Math.max(0, Math.min(detail.total, 1000000)) : null,
        results: Array.isArray(detail.results) ? detail.results.slice(0, 5).map((item) => ({
          trainNumber: typeof item.trainNumber === 'string' ? item.trainNumber.slice(0, 8) : undefined,
          trainName: typeof item.trainName === 'string' ? item.trainName.slice(0, 80) : undefined,
          code: typeof item.code === 'string' ? item.code.slice(0, 10) : undefined,
          name: typeof item.name === 'string' ? item.name.slice(0, 80) : undefined,
          number: typeof item.number === 'string' ? item.number.slice(0, 16) : undefined,
          source: typeof item.source === 'string' ? item.source.slice(0, 60) : undefined,
          destination: typeof item.destination === 'string' ? item.destination.slice(0, 60) : undefined,
        })).map((item) => Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined))) : [],
        at: new Date().toISOString(),
      }
      setSearchHistory((current) => {
        const same = current[0] && current[0].kind === entry.kind && current[0].query === entry.query
          && Date.now() - new Date(current[0].at).getTime() < 60000
        const next = (same ? current.slice(1) : current).slice(0, 29)
        const updated = [entry, ...next]
        try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated)) } catch {}
        return updated
      })
    }
    window.addEventListener('railsaathi:page-state', receivePageState)
    return () => window.removeEventListener('railsaathi:page-state', receivePageState)
  }, [])

  useEffect(() => {
    const receiveJourneys = (event) => {
      const items = Array.isArray(event.detail?.journeys) ? event.detail.journeys.slice(0, 50) : []
      setSavedJourneys(items)
    }
    window.addEventListener('railsaathi:journeys-updated', receiveJourneys)
    return () => window.removeEventListener('railsaathi:journeys-updated', receiveJourneys)
  }, [])

  useEffect(() => {
    if (selectedTrainNumber) {
      window.dispatchEvent(new CustomEvent('railsaathi:page-state', { detail: {
        kind: 'train-detail', page: activeTab, query: String(selectedTrainNumber),
        results: [{ trainNumber: String(selectedTrainNumber) }],
      } }))
    }
  }, [selectedTrainNumber])

  useEffect(() => {
    if (selectedStationCode) {
      window.dispatchEvent(new CustomEvent('railsaathi:page-state', { detail: {
        kind: 'station-detail', page: activeTab, query: String(selectedStationCode),
        results: [{ code: String(selectedStationCode) }],
      } }))
    }
  }, [selectedStationCode])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang)
  }, [lang])

  const setLang = (l) => { setLangState(l); saveLang(l); document.documentElement.setAttribute('lang', l) }
  const t = makeT(lang)
  useEffect(() => {
    const onTicketSaved = () => {
      setAssistantQuestion('Please use my saved ticket details to help with my journey.')
      setActiveTab('assistant')
    }
    window.addEventListener('railsaathi:ticket-saved', onTicketSaved)
    return () => window.removeEventListener('railsaathi:ticket-saved', onTicketSaved)
  }, [])

  const appContext = {
    page: activeTab,
    selected_train: (selectedTrainNumber || mapSelectedTrainNumber) ? String(selectedTrainNumber || mapSelectedTrainNumber) : null,
    selected_station: selectedStationCode ? String(selectedStationCode) : null,
    service: activeTab === 'services' ? (servicesInitial?.tab || null) : null,
    search: pageSearchState,
    search_history: searchHistory.slice(0, 20),
    saved_ticket: ticket,
    saved_journeys: savedJourneys,
  }

  // Send a typed question (e.g. from the Home search) to the Journey AI tab.
  const handleAskAI = (text) => { setAssistantQuestion(text); setActiveTab('assistant') }
  const handleOpenServices = (tab, params) => { setServicesInitial({ tab, ...(params || {}) }); setActiveTab('services') }

  const handleViewMap = (trainNumber) => {
    setMapInitialTrain(trainNumber)
    setActiveTab('map')
  }

  return (
    <div className="app-shell min-h-screen flex flex-col font-sans">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenServices={handleOpenServices}
        theme={theme}
        setTheme={setTheme}
        lang={lang}
        setLang={setLang}
      />

      <main className="app-main flex-1 w-full mx-auto">
        {activeTab === 'home' && (
          <Home lang={lang}
            setActiveTab={setActiveTab}
            onSelectTrain={(num) => setSelectedTrainNumber(num)}
            onSelectStation={(code) => setSelectedStationCode(code)}
            onAskAI={handleAskAI}
          />
        )}
        {activeTab === 'trains' && (
          <Trains lang={lang} onSelectTrain={(num) => setSelectedTrainNumber(num)} />
        )}
        {activeTab === 'stations' && (
          <Stations lang={lang} onSelectStation={(code) => setSelectedStationCode(code)} />
        )}
        {activeTab === 'map' && (
          <NationalMap initialTrainNumber={mapInitialTrain} lang={lang} onSelectTrain={setMapSelectedTrainNumber} />
        )}
        {activeTab === 'journeys' && (
          <MyJourneys
            ticket={ticket}
            onAskAI={(journey) => handleAskAI(`Help me with my saved journey: train ${journey.train_number} ${journey.train_name || ''}, from ${journey.from_station} to ${journey.to_station}, date ${journey.journey_date}. Use this journey as context.`)}
          />
        )}
        {activeTab === 'assistant' && (
          <JourneyAssistant
            lang={lang}
            initialQuestion={assistantQuestion}
            onInitialQuestionUsed={() => setAssistantQuestion(null)}
            onSelectTrain={(num) => setSelectedTrainNumber(num)}
            onSelectStation={(code) => setSelectedStationCode(code)}
            onViewMap={handleViewMap}
            onOpenServices={handleOpenServices}
            onNavigate={setActiveTab}
            appContext={appContext}
          />
        )}
        {activeTab === 'services' && (
          <Services lang={lang} initial={servicesInitial} onAskAI={handleAskAI} />
        )}
        {activeTab === 'live-tracking' && <LiveTracking lang={lang} />}
        {activeTab === 'helplines' && <Helplines lang={lang} />}
        {activeTab === 'settings' && <Settings theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />}
      </main>

      <JourneyAIWidget
        activeTab={activeTab}
        onNavigate={setActiveTab}
        onOpenServices={handleOpenServices}
        onSelectTrain={setSelectedTrainNumber}
        onSelectStation={setSelectedStationCode}
        onViewMap={handleViewMap}
        lang={lang}
        appContext={appContext}
      />

      {/* Modals */}
      {selectedTrainNumber && (
        <TrainDetailModal
          trainNumber={selectedTrainNumber}
          lang={lang}
          onClose={() => setSelectedTrainNumber(null)}
          onViewMap={handleViewMap}
        />
      )}

      {selectedStationCode && (
        <StationDetailModal
          stationCode={selectedStationCode}
          lang={lang}
          onClose={() => setSelectedStationCode(null)}
          onSelectTrain={(num) => setSelectedTrainNumber(num)}
        />
      )}

      {/* Footer */}
      <footer className="app-footer py-6 text-xs mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center space-x-2">
            <TrainIcon className="text-base" />
            <span className="font-bold text-slate-300">RailSaathi · {t('app.tagline')}</span>
          </div>
          <p>{t('app.footer')}</p>
        </div>
      </footer>
    </div>
  )
}


export default function App() {
  return <AccountProvider><TicketProvider><AppContent /></TicketProvider></AccountProvider>
}
