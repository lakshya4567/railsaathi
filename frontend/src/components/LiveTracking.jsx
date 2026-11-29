import React, { useRef } from 'react'
import { MaximizeIcon, ExternalLinkIcon } from './Icons'
import { makeT } from '../utils/i18n'

const TRACKING_URL = 'https://railradar.in/railradar'

export default function LiveTracking({ lang = 'en' }) {
  const t = makeT(lang)
  const frameRef = useRef(null)

  const handleFullscreen = () => {
    const frame = frameRef.current
    if (frame?.requestFullscreen) frame.requestFullscreen()
    else if (frame?.webkitRequestFullscreen) frame.webkitRequestFullscreen()
  }

  return (
    <section className="live-tracking-page">
      <div className="live-tracking-heading">
        <div>
          <div className="live-tracking-eyebrow"><span /> {t('live.eyebrow')}</div>
          <h1>{t('live.title')}</h1>
          <p>{t('live.desc')}</p>
        </div>
        <a className="live-tracking-open" href={TRACKING_URL} target="_blank" rel="noreferrer">
          {t('live.open')} <ExternalLinkIcon className="ml-1" />
        </a>
      </div>

      <div className="live-tracking-frame-card">
        <div className="live-tracking-frame-topbar">
          <div className="live-tracking-provider">
            <span className="live-tracking-provider-mark">R</span>
            <span><strong>RailSaathi Live Tracking</strong><small>{t('live.provider')}</small></span>
          </div>
          <button className="live-tracking-fullscreen" type="button" onClick={handleFullscreen}>
            <MaximizeIcon /> {t('live.fullscreen')}
          </button>
        </div>
        <div className="live-tracking-frame-wrap">
          <iframe
            ref={frameRef}
            src={TRACKING_URL}
            title="RailRadar live train map"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="fullscreen"
            allowFullScreen
          />
        </div>
        <div className="live-tracking-frame-footer">
          <span>{t('live.sourceNote')}</span>
          <a href={TRACKING_URL} target="_blank" rel="noreferrer">{t('live.visit')} <ExternalLinkIcon className="ml-1" /></a>
        </div>
      </div>

      <p className="live-tracking-notice">
        {t('live.notice')}
      </p>
    </section>
  )
}
