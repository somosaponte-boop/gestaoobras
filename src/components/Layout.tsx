import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, Bell, Box, CalendarClock, CalendarDays, FolderKanban, Gavel, Home, KeyRound, LayoutList, LogOut, MapPin, Plus, Settings, ShoppingCart, Smartphone, Users } from 'lucide-react'
import { useAuth } from '../auth'
import { useBase, useCodigosPendentes, useNotificacoes } from '../lib/dados'
import { useAcoes } from '../lib/acoes'
import { conflitos } from '../lib/regras'
import { haQuanto, hojeExtenso, hojeISO, iniciais } from '../lib/format'
import { PAPEIS } from '../lib/regras'
import { useUI } from './ui'
import { TarefaForm } from './modais'
import { AvisosCelular } from './AvisosCelular'

type Item = { to: string; label: string; icon: ReactNode; badge?: number; red?: boolean }

export default function Layout({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  const { eu, tem, sair } = useAuth()
  const b = useBase()
  const { abrir } = useUI()
  const [pop, setPop] = useState(false)
  const loc = useLocation()
  useEffect(() => setPop(false), [loc.pathname])

  const hoje = hojeISO()
  const nConf = tem('gestao') ? conflitos(b.tarefas, b.espacos, hoje).length : 0
  const nAnalise = b.compras.filter((c) => c.status === 'solicitada' || c.status === 'aprovada').length
  const nCons = b.compras.filter((c) => c.status === 'conselho').length
  const nRec = b.compras.filter((c) => c.status === 'comprada').length
  const codigos = useCodigosPendentes(tem('gestao')).data ?? []

  const g: Item[] = [], op: Item[] = [], cad: Item[] = []
  if (tem('gestao')) g.push({ to: '/painel', label: 'Painel', icon: <Home size={18} />, badge: nConf, red: true })
  if (tem('gestao') || tem('financeiro') || tem('secretaria')) g.push({ to: '/agenda', label: 'Agenda da equipe', icon: <CalendarDays size={18} /> })
  if (tem('gestao')) g.push({ to: '/tarefas', label: 'Tarefas', icon: <LayoutList size={18} /> })
  if (tem('gestao') || tem('financeiro')) g.push({ to: '/projetos', label: 'Projetos e obras', icon: <FolderKanban size={18} /> })
  if (tem('gestao')) g.push({ to: '/preventivas', label: 'Preventivas', icon: <CalendarClock size={18} /> })
  if (tem('gestao') || tem('financeiro')) g.push({ to: '/relatorios', label: 'Relatórios', icon: <BarChart3 size={18} /> })
  if (tem('gestao') || tem('financeiro') || tem('secretaria')) op.push({ to: '/compras', label: 'Compras', icon: <ShoppingCart size={18} />, badge: tem('financeiro') ? nAnalise : 0 })
  if (tem('gestao') || tem('secretaria')) op.push({ to: '/recebimentos', label: 'Recebimentos', icon: <Box size={18} />, badge: tem('secretaria') ? nRec : 0 })
  if (tem('gestao') || tem('secretaria')) op.push({ to: '/conselho', label: 'Decisões do conselho', icon: <Gavel size={18} />, badge: nCons })
  if (tem('gestao')) {
    cad.push({ to: '/equipe', label: 'Equipe', icon: <Users size={18} />, badge: codigos.length, red: true })
    cad.push({ to: '/espacos', label: 'Espaços', icon: <MapPin size={18} /> })
    cad.push({ to: '/config', label: 'Configurações', icon: <Settings size={18} /> })
  }
  if (tem('profissional')) cad.push({ to: '/app', label: 'Minhas tarefas', icon: <Smartphone size={18} /> })

  const sec = (nome: string, itens: Item[]) => itens.length > 0 && (
    <>
      <div className="nav-sec">{nome}</div>
      {itens.map((i) => (
        <NavLink key={i.to} to={i.to} className={({ isActive }) => `nav ${isActive || (i.to === '/projetos' && loc.pathname.startsWith('/projetos')) ? 'on' : ''}`}>
          {i.icon}{i.label}{!!i.badge && <span className={`n ${i.red ? 'red' : ''}`}>{i.badge}</span>}
        </NavLink>
      ))}
    </>
  )

  return (
    <div className="app">
      <aside className="side">
        <div className="marca">
          <img src={import.meta.env.BASE_URL + 'ponte-icon.svg'} alt="" style={{ filter: 'brightness(0) invert(1)' }} />
          <div><b>Obras</b><small>A Ponte · 6 espaços</small></div>
        </div>
        {sec('Visão geral', g)}
        {sec('Material', op)}
        {sec('Cadastros', cad)}
        <div className="side-foot">
          <div className="avatar">{iniciais(eu?.nome)}</div>
          <div className="who"><b>{eu?.nome}</b><small>{eu?.papeis.filter((p) => p !== 'profissional').map((p) => PAPEIS[p as keyof typeof PAPEIS]).join(' · ') || 'Profissional'}</small></div>
          <button title="Sair" onClick={() => confirm('Sair deste aparelho?') && sair()}><LogOut size={17} /></button>
        </div>
      </aside>
      <main>
        <div className="top">
          <div>
            <h1>{titulo}</h1>
            <div className="date">{hojeExtenso()}</div>
          </div>
          <div className="spacer" />
          {acao}
          <Sino aberto={pop} setAberto={setPop} />
          {tem('gestao') && <button className="btn pri" onClick={() => abrir(<TarefaForm />, true)}><Plus size={16} />Nova demanda</button>}
        </div>
        {pop && <Avisos fechar={() => setPop(false)} codigos={codigos.length} />}
        <div className="content" key={loc.pathname}>{children}</div>
      </main>
    </div>
  )
}

function Sino({ aberto, setAberto }: { aberto: boolean; setAberto: (v: boolean) => void }) {
  const { eu } = useAuth()
  const n = (useNotificacoes(eu?.id).data ?? []).filter((x) => !x.lida).length
  return (
    <button className="icon-btn" title="Avisos" onClick={() => setAberto(!aberto)}>
      <Bell size={18} />{n > 0 && <span className="dot">{n > 9 ? '9+' : n}</span>}
    </button>
  )
}

export function Avisos({ fechar, codigos = 0 }: { fechar: () => void; codigos?: number }) {
  const { eu } = useAuth()
  const lista = useNotificacoes(eu?.id).data ?? []
  const ac = useAcoes()
  const nav = useNavigate()
  return (
    <div className="card notif-pop pad">
      <div className="sec-h"><h2>Avisos</h2><div className="spacer" />{lista.some((n) => !n.lida) && <button className="btn sm ghost" onClick={ac.marcarLidas}>Marcar todos como lidos</button>}</div>
      <AvisosCelular />
      {codigos > 0 && (
        <div className="alert brand" style={{ marginBottom: 8, cursor: 'pointer' }} onClick={() => { nav('/equipe?codigos=1'); fechar() }}>
          <KeyRound size={17} /><div><b>{codigos} código(s) de acesso</b> esperando você repassar.</div>
        </div>
      )}
      <div className="list">
        {lista.map((n) => (
          <div key={n.id} className={`notif ${n.lida ? 'lida' : ''}`} onClick={() => { if (n.link) nav(n.link); fechar() }}>
            <span className="pt" /><div className="grow"><div>{n.texto}</div><div className="small faint">{haQuanto(n.created_at)}</div></div>
          </div>
        ))}
        {!lista.length && <div className="empty">Nada novo por aqui.</div>}
      </div>
    </div>
  )
}
