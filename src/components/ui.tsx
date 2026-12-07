import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Box, CheckCircle2, Clock, Info, X } from 'lucide-react'
import type { Compra, Espaco, Tarefa } from '../lib/supabase'
import { ESTADOS, ESTADOS_COMPRA, compraAtrasada } from '../lib/regras'
import { hojeISO } from '../lib/format'

/* ---------------- modal e avisos rápidos ---------------- */
type UI = { abrir: (n: ReactNode, largo?: boolean) => void; fechar: () => void; toast: (m: string, erro?: boolean) => void }
const UICtx = createContext<UI>(null as unknown as UI)
export const useUI = () => useContext(UICtx)

export function UIProvider({ children }: { children: ReactNode }) {
  const [modal, setModal] = useState<{ n: ReactNode; largo?: boolean } | null>(null)
  const [toasts, setToasts] = useState<{ id: number; m: string; erro?: boolean }[]>([])
  const seq = useRef(0)
  const fechar = useCallback(() => setModal(null), [])
  const abrir = useCallback((n: ReactNode, largo?: boolean) => setModal({ n, largo }), [])
  const toast = useCallback((m: string, erro?: boolean) => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, m, erro }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), erro ? 6000 : 3500)
  }, [])

  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && setModal(null)
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [])
  useEffect(() => {
    document.body.style.overflow = modal ? 'hidden' : ''
  }, [modal])

  return (
    <UICtx.Provider value={{ abrir, fechar, toast }}>
      {children}
      {modal && (
        <div className="ov" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <div className={`modal ${modal.largo ? 'wide' : ''}`} role="dialog" aria-modal="true">{modal.n}</div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.erro ? 'erro' : ''}`}>
            {t.erro ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}{t.m}
          </div>
        ))}
      </div>
    </UICtx.Provider>
  )
}

export function MH({ titulo, sub }: { titulo: ReactNode; sub?: ReactNode }) {
  const { fechar } = useUI()
  return (
    <div className="mh">
      <div className="grow">
        <h3>{titulo}</h3>
        {sub && <div className="small muted" style={{ marginTop: 3 }}>{sub}</div>}
      </div>
      <button className="btn sm ghost" onClick={fechar} aria-label="Fechar"><X size={18} /></button>
    </div>
  )
}

/* ---------------- etiquetas ---------------- */
export function EspTag({ e }: { e?: Espaco }) {
  if (!e) return null
  return <span className="esp" style={{ '--c': e.cor } as React.CSSProperties}>{e.curto}</span>
}

export function StTag({ t }: { t: Tarefa }) {
  if (t.cancelada_em) return <span className="tag red">Cancelada</span>
  if (t.status === 'concluida' && t.exige_conferencia && !t.conferida_em) return <span className="tag amber">A conferir</span>
  const c = { a_agendar: 'amber', aguardando_material: 'amber', agendada: 'blue', em_execucao: 'green', concluida: '' }[t.status]
  return (
    <span className={`tag ${c}`}>
      {t.status === 'aguardando_material' && <Box size={12} />}
      {ESTADOS[t.status as keyof typeof ESTADOS]}
    </span>
  )
}

export function CTag({ c }: { c: Compra }) {
  if (compraAtrasada(c, hojeISO())) return <span className="tag red"><Clock size={12} />Atrasada</span>
  const k = { solicitada: 'amber', conselho: 'amber', aprovada: 'blue', comprada: 'blue', recebida: 'green', entregue: '', recusada: 'red' }[c.status]
  return <span className={`tag ${k}`}>{ESTADOS_COMPRA[c.status as keyof typeof ESTADOS_COMPRA]}</span>
}

export const Urgente = ({ t }: { t: Tarefa }) => (t.prioridade === 'alta' ? <span className="tag red">Urgente</span> : null)

export function Passos({ c }: { c: Compra }) {
  if (c.status === 'recusada') return <div className="small" style={{ color: 'var(--danger)' }}>Pedido recusado{c.via_conselho ? ' pelo conselho' : ''}</div>
  const ks = c.via_conselho ? ['solicitada', 'conselho', 'aprovada', 'comprada', 'recebida', 'entregue'] : ['solicitada', 'aprovada', 'comprada', 'recebida', 'entregue']
  const lb: Record<string, string> = { solicitada: 'Pedido', conselho: 'Conselho', aprovada: 'Aprovado', comprada: 'Comprado', recebida: 'Chegou', entregue: 'Entregue' }
  const i = ks.indexOf(c.status)
  return <div className="steps">{ks.map((x, k) => <div key={x} className={`s ${k <= i ? 'on' : ''}`}>{lb[x]}</div>)}</div>
}

export function Alerta({ tipo, icone, children }: { tipo: 'red' | 'amber' | 'green' | 'blue' | 'brand'; icone?: ReactNode; children: ReactNode }) {
  return <div className={`alert ${tipo}`}>{icone ?? <Info size={17} />}<div>{children}</div></div>
}

export function Carregando() {
  return <div className="carregando"><div className="spin" /></div>
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

/** Botão que mostra "carregando" enquanto a ação roda e trata erro */
export function BotaoAcao({ acao, children, className = 'btn pri', disabled, title }: {
  acao: () => Promise<unknown>; children: ReactNode; className?: string; disabled?: boolean; title?: string
}) {
  const [ocupado, setOcupado] = useState(false)
  return (
    <button className={className} disabled={disabled || ocupado} title={title}
      onClick={async (e) => {
        e.stopPropagation()
        setOcupado(true)
        try { await acao() } finally { setOcupado(false) }
      }}>
      {ocupado ? <span className="spin" style={{ width: 14, height: 14, borderTopColor: 'currentColor' }} /> : null}
      {children}
    </button>
  )
}
