import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'

const TicketContext = createContext(null)
const TICKET_KEY = 'railsaathi_saved_ticket_v1'
const EMPTY_TICKET = { train: '', from_station: '', to_station: '', journey_date: '', coach: '', seat: '' }

function readTicket() {
  try {
    const value = JSON.parse(localStorage.getItem(TICKET_KEY) || 'null')
    return value && typeof value === 'object' ? { ...EMPTY_TICKET, ...value } : null
  } catch { return null }
}

export function TicketProvider({ children }) {
  const [ticket, setTicket] = useState(readTicket)
  const [modalOpen, setModalOpen] = useState(false)
  const [draft, setDraft] = useState(EMPTY_TICKET)

  useEffect(() => {
    const open = () => {
      setDraft(ticket ? { ...EMPTY_TICKET, ...ticket } : EMPTY_TICKET)
      setModalOpen(true)
    }
    window.addEventListener('railsaathi:open-ticket', open)
    return () => window.removeEventListener('railsaathi:open-ticket', open)
  }, [ticket])

  const openTicket = () => {
    setDraft(ticket ? { ...EMPTY_TICKET, ...ticket } : EMPTY_TICKET)
    setModalOpen(true)
  }
  const closeTicket = () => setModalOpen(false)
  const saveTicket = (event) => {
    event.preventDefault()
    const clean = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, String(value || '').trim()]))
    if (!clean.train || !clean.from_station || !clean.to_station) return
    try { localStorage.setItem(TICKET_KEY, JSON.stringify(clean)) } catch {}
    setTicket(clean)
    setModalOpen(false)
    window.dispatchEvent(new CustomEvent('railsaathi:ticket-saved'))
  }
  const clearTicket = () => {
    try { localStorage.removeItem(TICKET_KEY) } catch {}
    setTicket(null)
    setDraft(EMPTY_TICKET)
  }
  const value = useMemo(() => ({ ticket, openTicket, closeTicket, clearTicket }), [ticket])

  return (
    <TicketContext.Provider value={value}>
      {children}
      {modalOpen && (
        <div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/75 p-3 sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeTicket() }}>
          <section className="relative w-full max-w-[560px] rounded-[22px] border border-[#344642] bg-[#172724] p-5 text-[#f1f3ed] shadow-2xl sm:p-6" role="dialog" aria-modal="true" aria-labelledby="ticket-modal-title">
            <button type="button" onClick={closeTicket} className="absolute right-5 top-5 rounded-md p-1 text-xl leading-none text-[#d4ddd7] hover:text-white" aria-label="Close ticket form">×</button>
            <div className="mb-2 text-[10px] font-black uppercase tracking-[1px] text-[#f4a000]">Passenger ticket details</div>
            <h2 id="ticket-modal-title" className="mb-2 pr-8 text-[23px] font-black tracking-tight">Add ticket information</h2>
            <p className="mb-5 max-w-[470px] text-[11px] leading-[1.55] text-[#aebbb5]">Enter what you know. These journey details are saved locally and shared with Journey AI when you submit. Do not enter PNR, passenger names, passwords or payment details.</p>
            <form onSubmit={saveTicket}>
              <div className="grid grid-cols-1 gap-x-2.5 gap-y-3 sm:grid-cols-2">
                {[
                  ['train', 'Train number/name', 'e.g. 12860 or Gitanjali Express', 'text'],
                  ['from_station', 'From station', 'Station name or code', 'text'],
                  ['to_station', 'To station', 'Station name or code', 'text'],
                  ['journey_date', 'Journey date', '', 'date'],
                  ['coach', 'Coach', 'e.g. B2, S4, CC', 'text'],
                  ['seat', 'Seat/berth', 'e.g. 36, UB, Side Lower', 'text'],
                ].map(([key, label, placeholder, type]) => (
                  <label key={key} className="block min-w-0">
                    <span className="mb-1.5 block text-[10px] font-extrabold text-[#e4e9e4]">{label}</span>
                    <input type={type} value={draft[key] || ''} onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))} placeholder={placeholder} maxLength={key === 'train' ? 100 : 80} className="h-[35px] w-full rounded-[8px] border border-[#344642] bg-[#101c19] px-3 text-[12px] text-white outline-none placeholder:text-[#71817a] focus:border-[#f4a000] focus:ring-1 focus:ring-[#f4a000]/30" />
                  </label>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="submit" disabled={!draft.train.trim() || !draft.from_station.trim() || !draft.to_station.trim()} className="rounded-[10px] bg-[#f4a000] px-4 py-3 text-[13px] font-black text-[#171b18] transition hover:bg-[#ffb21a] disabled:cursor-not-allowed disabled:opacity-50">Save details &amp; ask Journey AI</button>
                {ticket && <button type="button" onClick={() => { clearTicket(); closeTicket() }} className="rounded-lg px-2 py-2 text-xs font-semibold text-[#aebbb5] hover:text-red-300">Remove saved ticket</button>}
              </div>
            </form>
          </section>
        </div>
      )}
    </TicketContext.Provider>
  )
}

export function useRailSaathiTicket() {
  const value = useContext(TicketContext)
  if (!value) throw new Error('useRailSaathiTicket must be used inside TicketProvider')
  return value
}
