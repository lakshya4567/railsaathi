import React, { useEffect, useMemo, useState } from 'react'
import { makeT } from '../utils/i18n'
import { PhoneIcon, SearchIcon, ExternalLinkIcon } from './Icons'

const HELPLINES = [
  { id: 'rail-139', number: '139', nameKey: 'rail139Name', categoryKey: 'railway', descriptionKey: 'rail139Desc' },
  { id: 'rail-wa', number: '7982139139', nameKey: 'railWhatsAppName', categoryKey: 'railway', descriptionKey: 'railWhatsAppDesc', whatsapp: true },
  { id: 'food-1323', number: '1323', nameKey: 'food1323Name', categoryKey: 'food', descriptionKey: 'food1323Desc' },
  { id: 'food-wa', number: '8750001323', nameKey: 'foodWhatsAppName', categoryKey: 'food', descriptionKey: 'foodWhatsAppDesc', whatsapp: true },
  { id: 'parcel-139', number: '139', nameKey: 'parcel139Name', categoryKey: 'parcel', descriptionKey: 'parcel139Desc' },
  { id: 'rail-enquiry-139', number: '139', nameKey: 'railEnquiry139Name', categoryKey: 'railway', descriptionKey: 'railEnquiry139Desc' },
  { id: 'post-18002666868', number: '18002666868', nameKey: 'indiaPostName', categoryKey: 'postal', descriptionKey: 'indiaPostDesc' },
  { id: 'ippb-155299', number: '155299', nameKey: 'ippbName', categoryKey: 'postal', descriptionKey: 'ippbDesc' },
  { id: 'emergency-112', number: '112', nameKey: 'emergency112Name', categoryKey: 'emergency', descriptionKey: 'emergency112Desc', priority: true },
  { id: 'ambulance-102', number: '102', nameKey: 'ambulanceName', categoryKey: 'emergency', descriptionKey: 'ambulanceDesc' },
  { id: 'fire-101', number: '101', nameKey: 'fireName', categoryKey: 'emergency', descriptionKey: 'fireDesc' },
  { id: 'cyber-1930', number: '1930', nameKey: 'cyberName', categoryKey: 'public', descriptionKey: 'cyberDesc' },
  { id: 'lpg-1906', number: '1906', nameKey: 'lpgName', categoryKey: 'public', descriptionKey: 'lpgDesc' },
  { id: 'women-181', number: '181', nameKey: 'womenName', categoryKey: 'women', descriptionKey: 'womenDesc' },
  { id: 'child-1098', number: '1098', nameKey: 'childName', categoryKey: 'children', descriptionKey: 'childDesc' },
  { id: 'senior-14567', number: '14567', nameKey: 'seniorName', categoryKey: 'public', descriptionKey: 'seniorDesc' },
  { id: 'uidai-1947', number: '1947', nameKey: 'uidaiName', categoryKey: 'public', descriptionKey: 'uidaiDesc' },
  { id: 'consumer-1915', number: '1915', nameKey: 'consumerName', categoryKey: 'public', descriptionKey: 'consumerDesc' },
  { id: 'tourist-1363', number: '1363', nameKey: 'touristName', categoryKey: 'tourism', descriptionKey: 'touristDesc' },
  { id: 'disaster-1070', number: '1070', nameKey: 'disasterName', categoryKey: 'emergency', descriptionKey: 'disasterDesc' },
]

export default function Helplines({ lang = 'en' }) {
  const t = makeT(lang)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [sortBy, setSortBy] = useState('category')
  const [direction, setDirection] = useState('asc')

  useEffect(() => {
    const handleAssistantAction = (event) => {
      const action = event.detail
      if (action?.type !== 'helpline-search' || typeof action.query !== 'string') return
      setQuery(action.query.slice(0, 100))
      setCategory('all')
      setSortBy('category')
      setDirection('asc')
    }
    window.addEventListener('railsaathi:assistant-action', handleAssistantAction)
    return () => window.removeEventListener('railsaathi:assistant-action', handleAssistantAction)
  }, [])

  const categoryLabels = {
    railway: t('helplines.categoryRailway'),
    emergency: t('helplines.categoryEmergency'),
    women: t('helplines.categoryWomen'),
    children: t('helplines.categoryChildren'),
    public: t('helplines.categoryPublic'),
    tourism: t('helplines.categoryTourism'),
    food: t('helplines.categoryFood'),
    parcel: t('helplines.categoryParcel'),
    postal: t('helplines.categoryPostal'),
  }

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    const list = HELPLINES.filter((item) => {
      const searchable = [item.number, t(`helplines.${item.nameKey}`), t(`helplines.${item.descriptionKey}`), categoryLabels[item.categoryKey]].join(' ').toLocaleLowerCase()
      return (!term || searchable.includes(term)) && (category === 'all' || item.categoryKey === category)
    })
    const sorted = [...list].sort((a, b) => {
      let comparison = 0
      if (sortBy === 'number') comparison = a.number.localeCompare(b.number, undefined, { numeric: true })
      else if (sortBy === 'name') comparison = t(`helplines.${a.nameKey}`).localeCompare(t(`helplines.${b.nameKey}`), lang)
      else comparison = categoryLabels[a.categoryKey].localeCompare(categoryLabels[b.categoryKey], lang) || t(`helplines.${a.nameKey}`).localeCompare(t(`helplines.${b.nameKey}`), lang)
      return direction === 'asc' ? comparison : -comparison
    })
    return sorted
  }, [query, category, sortBy, direction, lang])

  useEffect(() => {
    const term = query.trim()
    if (!term && category === 'all') return
    window.dispatchEvent(new CustomEvent('railsaathi:page-state', { detail: {
      kind: 'helplines', page: 'helplines',
      query: term || categoryLabels[category] || category,
      results: filtered.slice(0, 8).map((item) => ({
        number: String(item.number), name: t(`helplines.${item.nameKey}`),
      })),
    } }))
  }, [query, category, filtered, lang])

  return (
    <section className="helplines-page animate-fade-in">
      <header className="helplines-heading">
        <div className="helplines-heading-icon"><PhoneIcon /></div>
        <div>
          <span className="helplines-eyebrow">{t('helplines.eyebrow')}</span>
          <h1>{t('helplines.title')}</h1>
          <p>{t('helplines.subtitle')}</p>
        </div>
      </header>

      <div className="helplines-emergency-banner">
        <div><strong>{t('helplines.emergencyTitle')}</strong><p>{t('helplines.emergencyDesc')}</p></div>
        <a href="tel:112" aria-label={t('helplines.call')}><span>112</span><small>{t('helplines.call')}</small></a>
      </div>

      <div className="helplines-toolbar">
        <label className="helplines-search">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('helplines.search')} aria-label={t('helplines.search')} />
        </label>
        <label className="helplines-control"><span>{t('helplines.category')}</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">{t('helplines.allCategories')}</option>
            {Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="helplines-control"><span>{t('helplines.sortBy')}</span>
          <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="category">{t('helplines.sortCategory')}</option>
            <option value="name">{t('helplines.sortName')}</option>
            <option value="number">{t('helplines.sortNumber')}</option>
          </select>
        </label>
        <button type="button" className="helplines-direction" onClick={() => setDirection((value) => value === 'asc' ? 'desc' : 'asc')} aria-label={direction === 'asc' ? t('helplines.descending') : t('helplines.ascending')}>
          {direction === 'asc' ? 'A → Z' : 'Z → A'} <span>{direction === 'asc' ? '↑' : '↓'}</span>
        </button>
      </div>

      <div className="helplines-results-meta">{t('helplines.showing', { count: filtered.length })}</div>
      <div className="helplines-list">
        {filtered.map((item) => (
          <article className={`helpline-card ${item.priority ? 'priority' : ''}`} key={item.id}>
            <div className="helpline-card-main">
              <span className="helpline-category">{categoryLabels[item.categoryKey]}</span>
              <h2>{t(`helplines.${item.nameKey}`)}</h2>
              <p>{t(`helplines.${item.descriptionKey}`)}</p>
            </div>
            <div className="helpline-card-actions">
              <a className="helpline-number" href={item.whatsapp ? `https://wa.me/91${item.number}` : `tel:${item.number}`} target={item.whatsapp ? '_blank' : undefined} rel={item.whatsapp ? 'noreferrer' : undefined}>
                <strong>{item.number}</strong><span>{item.whatsapp ? t('helplines.openWhatsApp') : t('helplines.call')}</span>
              </a>
            </div>
          </article>
        ))}
        {filtered.length === 0 && <div className="helplines-empty">{t('helplines.noResults')}</div>}
      </div>

      <div className="helplines-sources">
        <strong>{t('helplines.verifyTitle')}</strong>
        <p>{t('helplines.verifyDesc')}</p>
        <div>
          <a href="https://railmadad.indianrailways.gov.in/madad/final/home.jsp" target="_blank" rel="noreferrer">{t('helplines.railMadad')} <ExternalLinkIcon /></a>
          <a href="https://www.india.gov.in/directory/helpline" target="_blank" rel="noreferrer">{t('helplines.govDirectory')} <ExternalLinkIcon /></a>
        </div>
      </div>
    </section>
  )
}
