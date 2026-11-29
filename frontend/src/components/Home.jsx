import React from 'react'
import { makeT } from '../utils/i18n'
import { SparkIcon, TrainIcon, StationIcon, MapIcon, WaveIcon, CrosshairIcon, ZigzagIcon, ArrowRightIcon } from './Icons'
import TrainRouteSearch from './TrainRouteSearch'

export default function Home({ setActiveTab, onSelectTrain, onSelectStation, onAskAI, lang = 'en' }) {
  const t = makeT(lang)
  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> {t('home.eyebrow')}</div>
          <h1>{t('home.title')}<br /><em>{t('home.titleAccent')}</em></h1>
          <p>{t('home.intro')}</p>
          <div className="hero-trust"><span><SparkIcon /></span> {t('home.trust')}</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-sun" />
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-track track-back" /><div className="hero-track track-front" />
          <div className="hero-train"><div className="train-window-row"><i/><i/><i/><i/></div><div className="train-nose"/><div className="train-base"/><b/><b/><b/></div>
          <div className="hero-station-label label-left"><span>01</span> DISCOVER</div>
          <div className="hero-station-label label-right"><span>02</span> CONNECT</div>
        </div>

        <div className="home-route-search"><TrainRouteSearch lang={lang} /></div>
      </section>

      <section className="explore-section">
        <div className="section-heading"><div><span className="mini-eyebrow">{t('home.experience')}</span><h2>{t('home.everything')}</h2></div><span className="section-aside">{t('home.aside')}</span></div>
        <div className="feature-grid">
          <button className="feature-card feature-trains" onClick={() => setActiveTab('trains')}><span className="feature-index">01 / EXPLORE</span><span className="feature-icon"><TrainIcon /></span><h3>{t('home.find')}</h3><p>{t('home.trainsDesc')}</p><span className="feature-link">{t('home.exploreTrains')} <ArrowRightIcon className="ml-1" /></span><span className="feature-decoration rail-decoration"><WaveIcon strokeWidth={0.8} /></span></button>
          <button className="feature-card feature-stations" onClick={() => setActiveTab('stations')}><span className="feature-index">02 / DISCOVER</span><span className="feature-icon"><StationIcon /></span><h3>{t('home.know')}</h3><p>{t('home.stationsDesc')}</p><span className="feature-link">{t('home.browseStations')} <ArrowRightIcon className="ml-1" /></span><span className="feature-decoration station-decoration"><CrosshairIcon strokeWidth={0.8} /></span></button>
          <button className="feature-card feature-map" onClick={() => setActiveTab('map')}><span className="feature-index">03 / VISUALISE</span><span className="feature-icon"><MapIcon /></span><h3>{t('home.network')}</h3><p>{t('home.mapDesc')}</p><span className="feature-link">{t('home.openMap')} <ArrowRightIcon className="ml-1" /></span><span className="feature-decoration map-decoration"><ZigzagIcon strokeWidth={0.8} /></span></button>
        </div>
      </section>

      <section className="assistant-banner"><div className="assistant-orb"><SparkIcon /></div><div className="assistant-banner-copy"><span className="mini-eyebrow">A LITTLE HELP ALONG THE WAY</span><h2>Questions about your journey?</h2><p>Meet your RailSaathi journey assistant. Ask about trains, routes and stations in simple language.</p></div><button onClick={() => setActiveTab('assistant')}>Meet your assistant <ArrowRightIcon /></button></section>
      <div className="home-bottom-note"><span>RAILSAATHI</span><span>MADE FOR THE MANY WAYS INDIA MOVES.</span></div>
    </div>
  )
}
