import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, Bell, Box, CalendarClock, CalendarDays, FolderKanban, Gavel, Home, KeyRound, LayoutList, ListChecks, LogOut, MapPin, Menu, Plus, Search, Settings, ShoppingCart, Smartphone, Users } from 'lucide-react'
import { useAuth } from '../auth'
import { useBase, useCodigosPendentes, useNotificacoes } from '../lib/dados'
import { useAcoes } from '../lib/acoes'
import { conflitos } from '../lib/regras'
import { haQuanto, hojeExtenso, hojeISO, iniciais } from '../lib/format'
import { PAPEIS } from '../lib/regras'
import { MH, clicavel, useUI } from './ui'
import { TarefaForm } from './modais'
import { AvisosCelular } from './AvisosCelular'
import { Busca } from './Busca'
import { FilaAviso } from './FilaAviso'
import { FaixaDemo } from './Demo'
import { BotaoTutorial } from './BotaoTutorial'

type Item = { to: string; label: string; icon: ReactNode; badge?: number; red?: boolean }

export default function Layout({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  const { eu, tem, sair } = useAuth()
  const b = useBase()
  const { abrir, confirmar } = useUI()
  const [pop, setPop] = useState(false)
  const loc = useLocation()
  useEffect(() => setPop(false), [loc.pathname])
  // Ctrl/⌘ + K abre a busca em qualquer tela
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrir(<Busca />, true) }
    }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [abrir])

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
    cad.push({ to: '/implantacao', label: 'Implantação', icon: <ListChecks size={18} /> })
  }
  if (tem('profissional')) cad.push({ to: '/app', label: 'Minhas tarefas', icon: <Smartphone size={18} /> })

  // Celular: 4 atalhos principais embaixo + "Mais"
  const todos = [...g, ...op, ...cad]
  const pref = ['/painel', '/agenda', '/tarefas', '/compras', '/recebimentos', '/conselho', '/projetos', '/relatorios', '/app']
  const principais = [...todos].sort((a, c) => (pref.indexOf(a.to) + 1 || 99) - (pref.indexOf(c.to) + 1 || 99)).slice(0, 4)
  const resto = todos.filter((i) => !principais.includes(i))
  const badgeResto = resto.reduce((a, i) => a + (i.badge ?? 0), 0)
  const sairConfirmado = async () => (await confirmar({ titulo: 'Sair deste aparelho?', texto: 'Para entrar de novo, você vai precisar de um código.', ok: 'Sair' })) && sair()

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
          <button title="Sair" onClick={sairConfirmado}><LogOut size={17} /></button>
        </div>
      </aside>
      <main>
        <FaixaDemo />
        <div className="top">
          <div>
            <h1>{titulo}</h1>
            <div className="date">{hojeExtenso()}</div>
          </div>
          <div className="spacer" />
          {acao}
          <button className="icon-btn" title="Buscar (Ctrl+K)" aria-label="Buscar" onClick={() => abrir(<Busca />, true)}><Search size={18} /></button>
          <Sino aberto={pop} setAberto={setPop} />
          {tem('gestao') && <button className="btn pri nova" onClick={() => abrir(<TarefaForm />, true)} aria-label="Nova demanda"><Plus size={16} /><span className="nova-txt">Nova demanda</span></button>}
        </div>
        <FilaAviso />
        {pop && <Avisos fechar={() => setPop(false)} codigos={codigos.length} />}
        <div className="content" key={loc.pathname}>{children}</div>
      </main>
      <BotaoTutorial />
      <nav className="adm-tabs" aria-label="Navegação principal">
        {principais.map((i) => (
          <NavLink key={i.to} to={i.to} className={({ isActive }) => (isActive || (i.to === '/projetos' && loc.pathname.startsWith('/projetos')) ? 'on' : '')}>
            {i.icon}<span>{i.label.replace(' da equipe', '').replace('Decisões do conselho', 'Conselho').replace('Projetos e obras', 'Projetos')}</span>
            {!!i.badge && <span className="n">{i.badge}</span>}
          </NavLink>
        ))}
        <button onClick={() => abrir(<MenuMais itens={resto} sair={sairConfirmado} />)} className={resto.some((i) => loc.pathname.startsWith(i.to)) ? 'on' : ''}>
          <Menu size={18} /><span>Mais</span>{badgeResto > 0 && <span className="n">{badgeResto}</span>}
        </button>
      </nav>
    </div>
  )
}

function MenuMais({ itens, sair }: { itens: Item[]; sair: () => void }) {
  const { eu } = useAuth()
  const { fechar } = useUI()
  return (
    <>
      <MH titulo="Menu" sub={eu?.nome} />
      <div className="mb">
        <div className="menu-mais">
          {itens.map((i) => (
            <NavLink key={i.to} to={i.to} onClick={fechar} className={({ isActive }) => (isActive ? 'on' : '')}>
              {i.icon}<span className="grow">{i.label}</span>{!!i.badge && <span className={`tag ${i.red ? 'red' : ''}`}>{i.badge}</span>}
            </NavLink>
          ))}
          <button onClick={() => { fechar(); sair() }}><LogOut size={18} /><span className="grow">Sair deste aparelho</span></button>
        </div>
      </div>
    </>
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

type Aviso = { id: number; texto: string; link: string | null; lida: boolean; created_at: string }

/** Lista de avisos: agrupa repetidos e marca como lido ao abrir (os novos continuam destacados enquanto a lista está aberta) */
export function ListaAvisos({ lista, marcarLidas, abrirLink }: { lista: Aviso[]; marcarLidas: () => void; abrirLink: (link: string | null) => void }) {
  const [novos] = useState(() => new Set(lista.filter((n) => !n.lida).map((n) => n.id)))
  const marcar = useRef(marcarLidas)
  useEffect(() => { marcar.current = marcarLidas })
  const temNaoLida = lista.some((n) => !n.lida)
  useEffect(() => {
    if (!temNaoLida) return
    const t = setTimeout(() => marcar.current(), 1200)
    return () => clearTimeout(t)
  }, [temNaoLida])
  // Mesmo texto e mesmo destino viram uma linha só, com a contagem
  const grupos: { n: Aviso; qtd: number; novo: boolean }[] = []
  for (const n of lista) {
    const g = grupos.find((x) => x.n.texto === n.texto && x.n.link === n.link)
    const novo = novos.has(n.id) || !n.lida
    if (g) { g.qtd++; g.novo ||= novo } else grupos.push({ n, qtd: 1, novo })
  }
  return (
    <div className="list">
      {grupos.map(({ n, qtd, novo }) => (
        <div key={n.id} className={`notif ${novo ? '' : 'lida'} ${n.link ? '' : 'sem-link'}`} {...clicavel(() => abrirLink(n.link))}>
          <span className="pt" />
          <div className="grow"><div>{n.texto}{qtd > 1 && <span className="tag" style={{ marginLeft: 6 }}>{qtd}×</span>}</div><div className="small faint">{haQuanto(n.created_at)}{qtd > 1 && ' (o mais recente)'}</div></div>
        </div>
      ))}
      {!grupos.length && <div className="empty">Nada novo por aqui.</div>}
    </div>
  )
}

export function Avisos({ fechar, codigos = 0 }: { fechar: () => void; codigos?: number }) {
  const { eu } = useAuth()
  const lista = useNotificacoes(eu?.id).data ?? []
  const ac = useAcoes()
  const nav = useNavigate()
  return (
    <div className="card notif-pop pad">
      <div className="sec-h"><h2>Avisos</h2></div>
      <AvisosCelular />
      {codigos > 0 && (
        <div className="alert brand" style={{ marginBottom: 8, cursor: 'pointer' }} {...clicavel(() => { nav('/equipe?codigos=1'); fechar() })}>
          <KeyRound size={17} /><div><b>{codigos} código(s) de acesso</b> esperando você repassar.</div>
        </div>
      )}
      <ListaAvisos lista={lista} marcarLidas={ac.marcarLidas} abrirLink={(link) => { if (link) { nav(link); fechar() } }} />
    </div>
  )
}
