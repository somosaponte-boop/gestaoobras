import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell, Box, CalendarDays, Check, Home, LayoutDashboard, LogOut, MapPin, Play, Plus, Undo2 } from 'lucide-react'
import { useAuth } from '../auth'
import { useBase, useNotificacoes } from '../lib/dados'
import { useAcoes } from '../lib/acoes'
import { hojeExtenso, hojeISO, primeiroNome, quando } from '../lib/format'
import { compraAtrasada, datasTxt, naTarefa, noDia, periodoTxt, ultimoDia } from '../lib/regras'
import { CTag, Carregando, EspTag, Passos, StTag, Urgente, Vazio, useUI, clicavel } from '../components/ui'
import { Concluir, Iniciar, NaoConsegui, PedirMaterial, QualChegou, Reportar, TarefaDetalhe } from '../components/modais'
import type { Tarefa } from '../lib/supabase'
import { AvisosCelular } from '../components/AvisosCelular'
import { ListaAvisos } from '../components/Layout'
import { FaixaDemo } from '../components/Demo'
import { BotaoTutorial } from '../components/BotaoTutorial'
import { FilaAviso } from '../components/FilaAviso'

type Aba = 'hoje' | 'semana' | 'material' | 'avisos'

export default function Profissional() {
  const b = useBase()
  const { eu, adm, sair } = useAuth()
  const { abrir, confirmar } = useUI()
  const ac = useAcoes()
  const nav = useNavigate()
  const [aba, setAba] = useState<Aba>('hoje')
  const avisos = useNotificacoes(eu?.id).data ?? []
  if (!eu || b.carregando) return <Carregando />
  const hoje = hojeISO()
  const minhas = b.tarefas.filter((t) => naTarefa(t, eu.id))
  const deHoje = minhas.filter((t) => (noDia(t, hoje) && t.status !== 'concluida') || t.status === 'em_execucao')
  const atrasadas = minhas.filter((t) => t.data && ultimoDia(t)! < hoje && !['concluida', 'em_execucao'].includes(t.status))
  const prox = minhas.filter((t) => t.data && t.data > hoje && t.status !== 'concluida').sort((a, c) => a.data!.localeCompare(c.data!))
  const espera = minhas.filter((t) => t.status === 'aguardando_material' && !deHoje.includes(t))
  const semData = minhas.filter((t) => !t.data && t.status !== 'concluida' && t.status !== 'aguardando_material')
  const pedidos = b.compras.filter((c) => c.solicitante_id === eu.id)
  const aCaminho = b.compras.filter((c) => c.status === 'comprada')
  const naoLidos = avisos.filter((n) => !n.lida).length

  const Card = ({ t }: { t: Tarefa }) => {
    const e = b.esp(t.espaco_id)
    const cs = b.comprasDa(t.id).filter((c) => c.status !== 'entregue' && c.status !== 'recusada')
    return (
      <div className="task-m" style={{ '--c': e?.cor } as React.CSSProperties}>
        <div className="row" onClick={() => abrir(<TarefaDetalhe id={t.id} />)} style={{ cursor: 'pointer' }}><EspTag e={e} /><Urgente t={t} /><span className="spacer" /><StTag t={t} /></div>
        <h4 {...clicavel(() => abrir(<TarefaDetalhe id={t.id} />))} style={{ cursor: 'pointer' }}>{t.titulo}</h4>
        <div className="small muted">{e?.nome} · {t.data && (t.data !== hoje || t.data_fim) ? datasTxt(t) + ' · ' : ''}{periodoTxt(t)}{t.projeto_id && ' · ' + b.projeto(t.projeto_id)?.nome}</div>
        {(t.equipe.length > 0 || t.pessoa_id !== eu.id) && <div className="small"><b>Equipe:</b> {[t.pessoa_id, ...t.equipe].map((x) => primeiroNome(b.pessoa(x)?.nome) + (x === t.pessoa_id ? ' (responsável)' : '')).join(', ')}</div>}
        {t.descricao && <div className="small" style={{ whiteSpace: 'pre-wrap' }}>{t.descricao}</div>}
        {cs.map((c) => (
          <div className="row small" key={c.id}><Box size={13} /><span className="grow">{c.itens}{c.status === 'recebida' && <span className="muted"> · buscar em {c.local_guarda}</span>}</span><CTag c={c} /></div>
        ))}
        {t.status !== 'concluida' && (
          <div className="acts">
            {t.status === 'agendada' && <button className="btn pri" onClick={() => abrir(<Iniciar t={t} />)}><Play size={15} />Iniciar</button>}
            {t.status === 'em_execucao' && <button className="btn ok" onClick={() => abrir(<Concluir id={t.id} />)}><Check size={15} />Concluir</button>}
            <button className="btn" onClick={() => abrir(<PedirMaterial tarefaId={t.id} />)}><Box size={15} />Pedir material</button>
            {!!t.data && <button className="btn ghost" onClick={() => abrir(<NaoConsegui t={t} />)}><Undo2 size={15} />Não consegui</button>}
          </div>
        )}
      </div>
    )
  }

  let corpo: React.ReactNode
  if (aba === 'hoje') corpo = <>
    <AvisosCelular compacto dispensavel />
    {eu.espaco_fixo && <div className="alert brand"><MapPin size={17} /><div>Sua lotação fixa é <b>{b.esp(eu.espaco_fixo)?.nome}</b>. A rotina diária não aparece aqui, só as demandas extras.</div></div>}
    {atrasadas.length > 0 && <><div className="sec-h" style={{ margin: '4px 0 0' }}><h2 style={{ color: 'var(--danger)' }}>Ficaram para trás</h2></div>{atrasadas.map((t) => <Card key={t.id} t={t} />)}</>}
    {deHoje.length ? deHoje.map((t) => <Card key={t.id} t={t} />) : <div className="card"><Vazio>Nenhuma tarefa para hoje.</Vazio></div>}
    {espera.length > 0 && <><div className="sec-h" style={{ margin: '6px 0 0' }}><h2>Esperando material</h2></div>{espera.map((t) => <Card key={t.id} t={t} />)}</>}
    {semData.length > 0 && <><div className="sec-h" style={{ margin: '6px 0 0' }}><h2>Ainda sem data</h2><span className="sub">a Gestão vai marcar</span></div>{semData.map((t) => <Card key={t.id} t={t} />)}</>}
  </>
  else if (aba === 'semana') corpo = prox.length
    ? prox.map((t) => (
      <div key={t.id} className="task-m" style={{ '--c': b.esp(t.espaco_id)?.cor, cursor: 'pointer' } as React.CSSProperties} {...clicavel(() => abrir(<TarefaDetalhe id={t.id} />))}>
        <div className="row"><b>{datasTxt(t)}</b><span className="small muted">{periodoTxt(t)}</span><span className="spacer" /><EspTag e={b.esp(t.espaco_id)} /></div>
        <div>{t.titulo}</div>
        {t.status === 'aguardando_material' && <div className="small" style={{ color: 'var(--warn)' }}>Aguardando material</div>}
      </div>))
    : <div className="card"><Vazio>Nada agendado para os próximos dias.</Vazio></div>
  else if (aba === 'material') corpo = <>
    <button className="btn pri lg" onClick={() => abrir(<PedirMaterial />)}><Plus size={17} />Pedir material</button>
    {aCaminho.length > 0 && <button className="btn lg" onClick={() => abrir(<QualChegou />)}><Box size={17} />Chegou material? Registrar</button>}
    {pedidos.map((c) => {
      const t = b.tarefa(c.tarefa_id)
      const txt = c.status === 'comprada' ? (compraAtrasada(c, hoje) ? <span style={{ color: 'var(--danger)' }}>Atrasada. Era para {quando(c.previsao, false)}</span> : <>Previsão de chegada: <b>{quando(c.previsao, false)}</b></>)
        : c.status === 'recebida' ? <>Disponível em <b>{c.local_guarda}</b></>
        : ({ solicitada: 'Aguardando análise do Financeiro', conselho: 'Com o conselho (valor acima do limite)', aprovada: 'Aprovado. O Financeiro vai comprar', recusada: c.cancelada_em ? 'Cancelado junto com a tarefa' : 'Recusado. Fale com a Gestão', entregue: 'Retirado' } as Record<string, string>)[c.status]
      return (
        <div className="task-m" key={c.id} style={{ '--c': b.esp(t?.espaco_id)?.cor ?? 'var(--brand)' } as React.CSSProperties}>
          <b>{c.itens}</b>
          {t && <div className="small muted">Para: {t.titulo}</div>}
          <Passos c={c} />
          <div className="small">{txt}</div>
        </div>
      )
    })}
    {!pedidos.length && <div className="card"><Vazio>Você ainda não pediu material.</Vazio></div>}
  </>
  else corpo = <div className="card pad">
    <AvisosCelular />
    <div className="sec-h"><h2>Avisos</h2></div>
    <ListaAvisos lista={avisos} marcarLidas={ac.marcarLidas} abrirLink={(link) => {
      const id = link?.match(/^\/tarefas\/(.+)$/)?.[1]
      if (id) abrir(<TarefaDetalhe id={id} />)
      else if (link?.startsWith('/compras') || link?.startsWith('/recebimentos')) { setAba('material'); window.scrollTo(0, 0) }
    }} />
  </div>

  const abas: [Aba, string, React.ReactNode, number?][] = [
    ['hoje', 'Hoje', <Home size={21} />], ['semana', 'Minha semana', <CalendarDays size={21} />],
    ['material', 'Material', <Box size={21} />], ['avisos', 'Avisos', <Bell size={21} />, naoLidos],
  ]
  return (
    <div className="mob">
      <FaixaDemo />
      <div className="mob-top">
        <div className="row">
          <div className="grow">
            <div className="hi">{hojeExtenso()}{eu.especialidade && ' · ' + b.especialidade(eu.especialidade)}</div>
            <h2>Olá, {primeiroNome(eu.nome)}</h2>
          </div>
          {adm && <button className="icon-btn" style={{ background: 'rgb(255 255 255 / .1)', borderColor: 'transparent', color: '#fff' }} title="Painel administrativo" onClick={() => nav('/')}><LayoutDashboard size={18} /></button>}
          <button className="icon-btn" style={{ background: 'rgb(255 255 255 / .1)', borderColor: 'transparent', color: '#fff' }} title="Sair" onClick={async () => (await confirmar({ titulo: 'Sair deste aparelho?', texto: 'Para entrar de novo, você vai precisar de um código.', ok: 'Sair' })) && sair()}><LogOut size={18} /></button>
        </div>
      </div>
      <div className="mob-body">
        <FilaAviso />
        {corpo}
        <button className="btn" style={{ marginTop: 8 }} onClick={() => abrir(<Reportar />)}><AlertTriangle size={15} />Reportar um problema</button>
      </div>
      <BotaoTutorial />
      <nav className="mob-tabs">
        {abas.map(([k, l, ic, n]) => <button key={k} className={aba === k ? 'on' : ''} onClick={() => { setAba(k); window.scrollTo(0, 0) }}>{ic}{l}{!!n && <span className="n">{n}</span>}</button>)}
      </nav>
    </div>
  )
}
