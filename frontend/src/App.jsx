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
import Helplines from './components/Helplines'
import TrainDetailModal from './components/TrainDetailModal'
import StationDetailModal from './components/StationDetailModal'
import { TrainIcon } from './components/Icons'
import { getInitialLang, saveLang } from './utils/i18n'
import { AccountProvider } from './context/AccountContext'
import { makeT } from './utils/i18n'

// Dark is the default appearance. A passenger's saved choice (via the theme button) still wins.
const DEFAULT_THEME = 'dark'
function getInitialTheme() {
  try {
    const saved = localStorage.getItem('railsaathi_theme')
    return saved === 'light' || saved === 'dark' ? saved : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME // storage blocked (private mode, etc.)
  }
}

function AppContent() {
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

  // Page components publish small, non-sensitive search snapshots here. This state
  // survives page unmounts so Journey AI can understand what was just explored.
  useEffect(() => {
    const receivePageState = (event) => {
      const detail = event.detail
      if (!detail || !['trains', 'stations', 'map', 'helplines'].includes(detail.kind)) return
      setPageSearchState({
        kind: detail.kind,
        page: detail.page || detail.kind,
        query: typeof detail.query === 'string' ? detail.query.slice(0, 100) : '',
        total: Number.isFinite(detail.total) ? Math.max(0, Math.min(detail.total, 1000000)) : null,
        results: Array.isArray(detail.results) ? detail.results.slice(0, 8) : [],
      })
    }
    window.addEventListener('railsaathi:page-state', receivePageState)
    return () => window.removeEventListener('railsaathi:page-state', receivePageState)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang)
  }, [lang])

  const setLang = (l) => { setLangState(l); saveLang(l); document.documentElement.setAttribute('lang', l) }
  const t = makeT(lang)
  const appContext = {
    page: activeTab,
    selected_train: (selectedTrainNumber || mapSelectedTrainNumber) ? String(selectedTrainNumber || mapSelectedTrainNumber) : null,
    selected_station: selectedStationCode ? String(selectedStationCode) : null,
    service: activeTab === 'services' ? (servicesInitial?.tab || null) : null,
    search: pageSearchState,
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
  return <AccountProvider><AppContent /></AccountProvider>
}
