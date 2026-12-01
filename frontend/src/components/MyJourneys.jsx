import React, { useEffect, useMemo, useState } from 'react'
import { useRailSaathiAccount } from '../context/AccountContext'
import {
  getSavedJourneys, createSavedJourney, updateSavedJourney, deleteSavedJourney,
} from '../services/api'
import { TrainIcon, PlusIcon, CalendarIcon, CloseIcon } from './Icons'

const STORAGE_KEY = 'railsaathi_my_journeys_v1'
const EMPTY = {
  train_number: '', train_name: '', from_station: '', to_station: '',
  journey_date: '', coach: '', seat: '', status_override: null,
}

function readLocalJourneys() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(value) ? value : []
  } catch { return [] }
}

function effectiveStatus(journey) {
  if (journey.status_override) return journey.status_override
  const today = new Date()
  const localToday = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-')
  return journey.journey_date && journey.journey_date < localToday ? 'completed' : 'upcoming'
}

function JourneyForm({ initial, onSave, onCancel, busy }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial })
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const valid = form.train_number.trim() && form.from_station.trim() && form.to_station.trim() && form.journey_date
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (valid) onSave(form) }} className="rounded-2xl border border-[var(--c-slate-border)] bg-[var(--c-slate-dark)] p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-amber-500">Journey details</p><h3 className="mt-1 text-lg font-bold text-[var(--c-text-main)]">{initial?.id ? 'Edit journey' : 'Add a journey'}</h3></div>
        <button type="button" onClick={onCancel} className="rounded-lg p-2 text-[var(--c-text-muted)] hover:bg-[var(--c-slate-surface)]" aria-label="Close form"><CloseIcon /></button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-[var(--c-text-muted)]">Train number *<input required maxLength={12} value={form.train_number} onChange={(e) => set('train_number', e.target.value)} placeholder="e.g. 12860" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-3 text-sm text-[var(--c-text-main)] outline-none focus:border-amber-500" /></label>
        <label className="text-xs font-semibold text-[var(--c-text-muted)]">Train name<input maxLength={100} value={form.train_name} onChange={(e) => set('train_name', e.target.value)} placeholder="Optional train name" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-3 text-sm text-[var(--c-text-main)] outline-none focus:border-amber-500" /></label>
        <label className="text-xs font-semibold text-[var(--c-text-muted)]">From station *<input required maxLength={100} value={form.from_station} onChange={(e) => set('from_station', e.target.value)} placeholder="Station name or code" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-3 text-sm text-[var(--c-text-main)] outline-none focus:border-amber-500" /></label>
        <label className="text-xs font-semibold text-[var(--c-text-muted)]">To station *<input required maxLength={100} value={form.to_station} onChange={(e) => set('to_station', e.target.value)} placeholder="Station name or code" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-3 text-sm text-[var(--c-text-main)] outline-none focus:border-amber-500" /></label>
        <label className="text-xs font-semibold text-[var(--c-text-muted)]">Journey date *<input required type="date" value={form.journey_date} onChange={(e) => set('journey_date', e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-3 text-sm text-[var(--c-text-main)] outline-none focus:border-amber-500" /></label>
        <label className="text-xs font-semibold text-[var(--c-text-muted)]">Coach<input maxLength={20} value={form.coach} onChange={(e) => set('coach', e.target.value)} placeholder="e.g. B2" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-3 text-sm text-[var(--c-text-main)] outline-none focus:border-amber-500" /></label>
        <label className="text-xs font-semibold text-[var(--c-text-muted)] sm:col-span-2">Seat / berth<input maxLength={30} value={form.seat} onChange={(e) => set('seat', e.target.value)} placeholder="Optional" className="mt-1.5 h-10 w-full rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-3 text-sm text-[var(--c-text-main)] outline-none focus:border-amber-500" /></label>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-[var(--c-text-muted)]">Only save journey details here. Do not enter PNRs, passenger names, passwords or payment information.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-[var(--c-slate-border)] px-4 py-2.5 text-xs font-bold text-[var(--c-text-muted)]">Cancel</button>
        <button type="submit" disabled={!valid || busy} className="rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-black hover:bg-amber-400 disabled:opacity-50">{busy ? 'Saving…' : 'Save journey'}</button>
      </div>
    </form>
  )
}

function JourneyCard({ journey, status, onEdit, onStatus, onDelete, onAskAI }) {
  const date = journey.journey_date ? new Date(`${journey.journey_date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date not set'
  const statusClass = status === 'completed' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : status === 'cancelled' ? 'border-red-500/30 bg-red-500/10 text-red-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
  return (
    <article className="rounded-2xl border border-[var(--c-slate-border)] bg-[var(--c-slate-dark)] p-4 transition hover:border-amber-500/40 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-xl text-amber-500"><TrainIcon /></div>
          <div className="min-w-0"><p className="truncate text-sm font-bold text-[var(--c-text-main)]">{journey.train_name || `Train ${journey.train_number}`}</p><p className="mt-1 text-[11px] text-[var(--c-text-muted)]">#{journey.train_number}</p></div>
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold capitalize ${statusClass}`}>{status}</span>
      </div>
      <div className="my-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="min-w-0"><p className="truncate text-base font-extrabold text-[var(--c-text-main)]">{journey.from_station}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-[var(--c-text-muted)]">From</p></div>
        <div className="flex items-center gap-1 text-amber-500"><span className="h-px w-5 bg-current" /><span>›</span><span className="h-px w-5 bg-current" /></div>
        <div className="min-w-0 text-right"><p className="truncate text-base font-extrabold text-[var(--c-text-main)]">{journey.to_station}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-[var(--c-text-muted)]">To</p></div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-[var(--c-slate-border)] pt-3 text-[11px] text-[var(--c-text-muted)]">
        <span className="inline-flex items-center gap-1.5"><CalendarIcon />{date}</span>
        {(journey.coach || journey.seat) && <span>{[journey.coach, journey.seat].filter(Boolean).join(' · ')}</span>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onAskAI(journey)} className="rounded-lg bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-500 hover:bg-amber-500/20">Ask Journey AI</button>
        <button type="button" onClick={onEdit} className="rounded-lg border border-[var(--c-slate-border)] px-3 py-2 text-[11px] font-semibold text-[var(--c-text-muted)] hover:text-[var(--c-text-main)]">Edit</button>
        <select aria-label="Change journey status" value={journey.status_override || 'automatic'} onChange={(e) => onStatus(e.target.value === 'automatic' ? null : e.target.value)} className="ml-auto max-w-[145px] rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-obsidian)] px-2 py-2 text-[10px] text-[var(--c-text-muted)]">
          <option value="automatic">Automatic status</option><option value="upcoming">Mark upcoming</option><option value="completed">Mark completed</option><option value="cancelled">Mark cancelled</option>
        </select>
        <button type="button" onClick={onDelete} className="rounded-lg px-2 py-2 text-[11px] font-semibold text-red-400 hover:bg-red-500/10">Remove</button>
      </div>
    </article>
  )
}

export default function MyJourneys({ onAskAI, ticket }) {
  const { account, googleCredential, promptSignIn } = useRailSaathiAccount()
  const [journeys, setJourneys] = useState(readLocalJourneys)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [activeFilter, setActiveFilter] = useState('upcoming')
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!googleCredential) {
      setJourneys(readLocalJourneys())
      return
    }
    let cancelled = false
    setLoading(true)
    getSavedJourneys(googleCredential)
      .then(async (result) => {
        if (cancelled) return
        let cloud = Array.isArray(result.journeys) ? result.journeys : []
        const local = readLocalJourneys()
        if (cloud.length === 0 && local.length) {
          for (const item of local) {
            const { id, created_at, updated_at, ...payload } = item
            try {
              const saved = await createSavedJourney(googleCredential, payload)
              cloud = [...cloud, saved.journey]
            } catch { /* keep the cloud list usable if one import fails */ }
          }
        }
        if (!cancelled) setJourneys(cloud)
      })
      .catch((err) => { if (!cancelled) setError(err.message || 'Could not load saved journeys.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [googleCredential])

  useEffect(() => {
    if (!googleCredential) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(journeys)) } catch {}
    }
  }, [journeys, googleCredential])

  useEffect(() => {
    const safeJourneys = journeys.map(({ id, train_number, train_name, from_station, to_station, journey_date, coach, seat, status_override }) => ({
      id, train_number, train_name, from_station, to_station, journey_date, coach, seat, status: effectiveStatus({ journey_date, status_override }),
    }))
    window.dispatchEvent(new CustomEvent('railsaathi:journeys-updated', { detail: { journeys: safeJourneys } }))
  }, [journeys])

  const counts = useMemo(() => journeys.reduce((acc, item) => {
    const status = effectiveStatus(item)
    acc[status] = (acc[status] || 0) + 1
    return acc
  }, { upcoming: 0, completed: 0, cancelled: 0 }), [journeys])

  const visible = useMemo(() => journeys.filter((item) => {
    const matchesStatus = effectiveStatus(item) === activeFilter
    const text = [item.train_number, item.train_name, item.from_station, item.to_station].join(' ').toLowerCase()
    return matchesStatus && text.includes(query.trim().toLowerCase())
  }), [journeys, activeFilter, query])

  const save = async (values) => {
    setBusy(true); setError('')
    const payload = {
      train_number: values.train_number.trim(), train_name: values.train_name.trim(),
      from_station: values.from_station.trim(), to_station: values.to_station.trim(),
      journey_date: values.journey_date, coach: values.coach.trim(), seat: values.seat.trim(),
      status_override: values.status_override || null,
    }
    try {
      if (googleCredential) {
        const result = values.id
          ? await updateSavedJourney(googleCredential, values.id, payload)
          : await createSavedJourney(googleCredential, payload)
        setJourneys((current) => values.id ? current.map((item) => item.id === values.id ? result.journey : item) : [result.journey, ...current])
      } else {
        const item = { ...payload, id: values.id || (window.crypto?.randomUUID ? window.crypto.randomUUID() : `journey-${Date.now()}`), created_at: values.created_at || new Date().toISOString(), updated_at: new Date().toISOString() }
        setJourneys((current) => values.id ? current.map((journey) => journey.id === values.id ? item : journey) : [item, ...current])
      }
      setForm(null)
    } catch (err) { setError(err.message || 'Could not save this journey.') }
    finally { setBusy(false) }
  }

  const changeStatus = async (journey, status) => {
    const payload = { ...journey, status_override: status }
    try {
      if (googleCredential) {
        const result = await updateSavedJourney(googleCredential, journey.id, payload)
        setJourneys((current) => current.map((item) => item.id === journey.id ? result.journey : item))
      } else setJourneys((current) => current.map((item) => item.id === journey.id ? payload : item))
    } catch (err) { setError(err.message || 'Could not update journey status.') }
  }

  const remove = async (journey) => {
    if (!window.confirm(`Remove the saved journey for train ${journey.train_number}?`)) return
    try {
      if (googleCredential) await deleteSavedJourney(googleCredential, journey.id)
      setJourneys((current) => current.filter((item) => item.id !== journey.id))
    } catch (err) { setError(err.message || 'Could not remove this journey.') }
  }

  const addFromTicket = () => {
    if (!ticket) return
    setForm({
      ...EMPTY,
      train_number: ticket.train || '',
      from_station: ticket.from_station || '',
      to_station: ticket.to_station || '',
      journey_date: ticket.journey_date || '',
      coach: ticket.coach || '',
      seat: ticket.seat || '',
    })
  }

  return (
    <section className="animate-fade-in">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-amber-500">Your travel, organised</p><h1 className="mt-2 text-3xl font-black tracking-tight text-[var(--c-text-main)] sm:text-4xl">My Journeys</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--c-text-muted)]">Keep your upcoming train trips, completed journeys and saved ticket details together.</p></div>
        <button type="button" onClick={() => setForm({ ...EMPTY })} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-xs font-extrabold text-black shadow-lg shadow-amber-500/10 hover:bg-amber-400"><PlusIcon /> Add journey</button>
      </div>
      <div className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
        {[['upcoming','Upcoming'],['completed','Completed'],['cancelled','Cancelled']].map(([key,label]) => <button type="button" key={key} onClick={() => setActiveFilter(key)} className={`rounded-xl border p-3 text-left transition sm:p-4 ${activeFilter === key ? 'border-amber-500/50 bg-amber-500/10' : 'border-[var(--c-slate-border)] bg-[var(--c-slate-dark)]'}`}><span className="block text-[10px] font-bold text-[var(--c-text-muted)] sm:text-xs">{label}</span><strong className="mt-1 block text-xl text-[var(--c-text-main)] sm:text-2xl">{counts[key]}</strong></button>)}
      </div>
      {form && <div className="mb-5"><JourneyForm initial={form} onSave={save} onCancel={() => setForm(null)} busy={busy} /></div>}
      {ticket && !form && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3"><div><p className="text-xs font-bold text-[var(--c-text-main)]">You have saved ticket details</p><p className="mt-1 text-[11px] text-[var(--c-text-muted)]">Use them to prefill a journey card.</p></div><button type="button" onClick={addFromTicket} className="rounded-lg border border-amber-500/30 px-3 py-2 text-[11px] font-bold text-amber-500">Use saved ticket</button></div>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-[var(--c-text-main)]">{activeFilter === 'upcoming' ? 'Upcoming journeys' : activeFilter === 'completed' ? 'Completed journeys' : 'Cancelled journeys'}</h2><p className="mt-1 text-[11px] text-[var(--c-text-muted)]">Automatic date-based sorting with manual status controls</p></div><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search journeys" className="h-10 w-full max-w-[230px] rounded-lg border border-[var(--c-slate-border)] bg-[var(--c-slate-dark)] px-3 text-xs text-[var(--c-text-main)] outline-none focus:border-amber-500" /></div>
      {error && <div role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">{error}</div>}
      {loading ? <div className="rounded-2xl border border-[var(--c-slate-border)] bg-[var(--c-slate-dark)] p-10 text-center text-sm text-[var(--c-text-muted)]">Loading your journeys…</div>
        : visible.length ? <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{visible.map((journey) => <JourneyCard key={journey.id} journey={journey} status={effectiveStatus(journey)} onEdit={() => setForm({ ...journey })} onStatus={(status) => changeStatus(journey, status)} onDelete={() => remove(journey)} onAskAI={(item) => onAskAI?.(item)} />)}</div>
        : <div className="rounded-2xl border border-dashed border-[var(--c-slate-border)] bg-[var(--c-slate-dark)] px-5 py-12 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500"><TrainIcon /></div><h3 className="mt-4 text-base font-bold text-[var(--c-text-main)]">No {activeFilter} journeys yet</h3><p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-[var(--c-text-muted)]">Add a journey to keep its train, route and travel date ready whenever you need them.</p><button type="button" onClick={() => setForm({ ...EMPTY })} className="mt-5 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-black">Add your first journey</button></div>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--c-text-muted)]"><span>{googleCredential ? 'Synced to your RailSaathi account' : 'Saved on this device · Guest mode'}</span>{!account && <button type="button" onClick={promptSignIn} className="font-bold text-amber-500 hover:underline">Sign in to sync across devices</button>}</div>
    </section>
  )
}
