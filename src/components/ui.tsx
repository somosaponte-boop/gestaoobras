import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Box, CheckCircle2, Clock, Info, X } from 'lucide-react'
import type { Compra, Espaco, Tarefa } from '../lib/supabase'
import { ESTADOS, ESTADOS_COMPRA, compraAtrasada } from '../lib/regras'
import { hojeISO } from '../lib/format'

/* ---------------- modal e avisos rápidos ---------------- */
type Pergunta = { titulo: string; texto?: ReactNode; ok?: string; cancelar?: string; perigo?: boolean }
type UI = {
  abrir: (n: ReactNode, largo?: boolean) => void; fechar: () => void; toast: (m: string, erro?: boolean) => void
  /** Diálogo de confirmação do próprio app (no lugar do confirm() do navegador) */
  confirmar: (p: Pergunta) => Promise<boolean>
}
const UICtx = createContext<UI>(null as unknown as UI)
export const useUI = () => useContext(UICtx)

export function UIProvider({ children }: { children: ReactNode }) {
  const [modal, setModal] = useState<{ n: ReactNode; largo?: boolean } | null>(null)
  const [toasts, setToasts] = useState<{ id: number; m: string; erro?: boolean }[]>([])
  const seq = useRef(0)
  const [pergunta, setPergunta] = useState<(Pergunta & { responder: (v: boolean) => void }) | null>(null)
  const confirmar = useCallback((p: Pergunta) => new Promise<boolean>((ok) => setPergunta({ ...p, responder: (v) => { setPergunta(null); ok(v) } })), [])
  const modalRef = useRef<HTMLDivElement>(null)
  const perguntaRef = useRef(pergunta)
  useEffect(() => { perguntaRef.current = pergunta }, [pergunta])
  const fechar = useCallback(() => setModal(null), [])
  const abrir = useCallback((n: ReactNode, largo?: boolean) => setModal({ n, largo }), [])
  const toast = useCallback((m: string, erro?: boolean) => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, m, erro }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), erro ? 6000 : 3500)
  }, [])

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Esc fecha primeiro a pergunta, depois o modal
      if (perguntaRef.current) perguntaRef.current.responder(false)
      else setModal(null)
    }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [])
  useEffect(() => {
    document.body.style.overflow = modal ? 'hidden' : ''
    // Leva o foco para dentro do modal (teclado e leitor de tela)
    if (modal) requestAnimationFrame(() => {
      const m = modalRef.current
      if (m && !m.contains(document.activeElement)) (m.querySelector<HTMLElement>('[autofocus], input, textarea, select') ?? m).focus()
    })
  }, [modal])

  return (
    <UICtx.Provider value={{ abrir, fechar, toast, confirmar }}>
      {children}
      {modal && (
        <div className="ov" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <div ref={modalRef} tabIndex={-1} className={`modal ${modal.largo ? 'wide' : ''}`} role="dialog" aria-modal="true">{modal.n}</div>
        </div>
      )}
      {pergunta && (
        <div className="ov ov-top" onMouseDown={(e) => e.target === e.currentTarget && pergunta.responder(false)}>
          <div className="modal pergunta" role="alertdialog" aria-modal="true" aria-labelledby="pergunta-t">
            <div className="mb">
              <h3 id="pergunta-t">{pergunta.titulo}</h3>
              {pergunta.texto && <div className="muted">{pergunta.texto}</div>}
            </div>
            <div className="mf">
              <button className="btn" onClick={() => pergunta.responder(false)}>{pergunta.cancelar ?? 'Voltar'}</button>
              <button autoFocus className={`btn ${pergunta.perigo ? 'dan' : 'pri'}`} onClick={() => pergunta.responder(true)}>{pergunta.ok ?? 'Confirmar'}</button>
            </div>
          </div>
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

/** Torna um elemento não-botão clicável também pelo teclado (Enter/Espaço) */
export const clicavel = (fn: () => void) => ({
  role: 'button' as const, tabIndex: 0, onClick: fn,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() }
  },
})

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
  // encerrado porque a tarefa foi cancelada: ninguém recusou
  if (c.status === 'recusada' && c.cancelada_em) return <span className="tag">Cancelado</span>
  if (compraAtrasada(c, hojeISO())) return <span className="tag red"><Clock size={12} />Atrasada</span>
  const k = { solicitada: 'amber', conselho: 'amber', aprovada: 'blue', comprada: 'blue', recebida: 'green', entregue: '', recusada: 'red' }[c.status]
  return <span className={`tag ${k}`}>{ESTADOS_COMPRA[c.status as keyof typeof ESTADOS_COMPRA]}</span>
}

export const Urgente = ({ t }: { t: Tarefa }) => (t.prioridade === 'alta' ? <span className="tag red">Urgente</span> : null)

export function Passos({ c }: { c: Compra }) {
  if (c.status === 'recusada' && c.cancelada_em) return <div className="small muted">Cancelado junto com a tarefa</div>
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
