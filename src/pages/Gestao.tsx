import { AvisosCelular } from '../components/AvisosCelular'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ListChecks, Box, CalendarDays, ClipboardCheck, Clock, Gavel, Pencil, Plus, Route, Undo2, Users } from 'lucide-react'
import Layout from '../components/Layout'
import { useBase, useConcluidasAntigas, useProjetoCompleto, type Base } from '../lib/dados'
import { useAuth } from '../auth'
import { dinheiro, hojeISO, primeiroNome, quando } from '../lib/format'
import { COMPRA_ABERTA, ESTADOS, ORDEM_ESTADOS, compraAtrasada, conflitos, datasTxt, noDia, periodoTxt, pessoasDa, ultimoDia, valorCompra } from '../lib/regras'
import { CTag, Carregando, EspTag, Passos, StTag, Urgente, Vazio, useUI, clicavel } from '../components/ui'
import { Conferir, ProjetoForm, TarefaDetalhe, TarefaForm } from '../components/modais'
import type { Projeto, Tarefa } from '../lib/supabase'
import { useImplantacao } from '../lib/implantacao'

/** Andamento do projeto: contagens de todo o período vêm do banco (resumo_projetos);
 *  ts = tarefas do projeto que estão carregadas (abertas e recentes) */
export function progresso(b: Base, pid: string) {
  const ts = b.tarefas.filter((t) => t.projeto_id === pid)
  const r = b.resumo(pid)
  const total = r?.total ?? ts.length
  const feitas = r?.feitas ?? ts.filter((t) => t.status === 'concluida').length
  return { ts, total, feitas, pct: total ? Math.round((feitas / total) * 100) : 0 }
}
/** Material comprado + mão de obra paga, de todo o período */
export const gasto = (b: Base, pid: string) =>
  b.resumo(pid)?.gasto ?? (
    b.compras.filter((c) => b.tarefa(c.tarefa_id)?.projeto_id === pid && ['comprada', 'recebida', 'entregue'].includes(c.status)).reduce((a, c) => a + valorCompra(c), 0)
    + b.tarefas.filter((t) => t.projeto_id === pid && t.servico_pago_em).reduce((a, t) => a + Number(t.valor_servico ?? 0), 0))

/* ====================================================================== */
export function Painel() {
  const b = useBase()
  const { abrir } = useUI()
  const nav = useNavigate()
  const impl = useImplantacao()
  if (b.carregando) return <Layout titulo="Painel"><Carregando /></Layout>
  const hoje = hojeISO()
  const conf = conflitos(b.tarefas, b.espacos, hoje)
  const deHoje = b.tarefas.filter((t) => noDia(t, hoje))
  const exec = b.tarefas.filter((t) => t.status === 'em_execucao')
  const mat = b.tarefas.filter((t) => t.status === 'aguardando_material')
  const abertas = b.compras.filter((c) => COMPRA_ABERTA.includes(c.status))
  const prontas = b.tarefas.filter((t) => t.status === 'a_agendar')
  const atrasadas = b.compras.filter((c) => compraAtrasada(c, hoje))
  const vencidas = b.tarefas.filter((t) => t.data && ultimoDia(t)! < hoje && t.status !== 'concluida')
  const aConferir = b.tarefas.filter((t) => t.status === 'concluida' && !t.cancelada_em && t.exige_conferencia && !t.conferida_em)
  const det = (id: string) => abrir(<TarefaDetalhe id={id} />)
  const form = (id: string) => abrir(<TarefaForm id={id} />, true)

  type A = { k: string; cls: string; ic: React.ReactNode; h: React.ReactNode; s: string; btn: React.ReactNode }
  const att: A[] = [
    ...conf.map((c) => {
      const p = b.pessoa(c.pessoa_id)
      const ruas = new Set(c.tarefas.map((t) => b.esp(t.espaco_id)?.grupo_rua)).size > 1
      const ultima = c.tarefas[c.tarefas.length - 1]
      return {
        k: 'c' + c.pessoa_id + c.data, cls: 'red', ic: <Route size={17} />,
        h: <><b>{p?.nome}</b> está em {ruas ? 'endereços diferentes' : 'dois espaços no mesmo horário'} {quando(c.data).toLowerCase()}</>,
        s: c.tarefas.map((t) => `${b.esp(t.espaco_id)?.curto} · ${periodoTxt(t)}`).join('  ×  ') + (c.tarefas.some((t) => t.excecao_justificativa) ? ' · exceção autorizada' : ''),
        btn: <button className="btn sm dan" onClick={() => form(ultima.id)}>Resolver</button>,
      }
    }),
    ...aConferir.map((t) => ({
      k: 'f' + t.id, cls: 'blue', ic: <ClipboardCheck size={17} />, h: <>Conferir serviço: <b>{t.titulo}</b></>,
      s: `${b.esp(t.espaco_id)?.curto} · ${pessoasDa(t).map((x) => primeiroNome(b.pessoa(x)?.nome)).join(', ')}${t.valor_servico != null ? ' · ' + dinheiro(Number(t.valor_servico)) + ' a liberar' : ''}`,
      btn: <button className="btn sm pri" onClick={() => abrir(<Conferir t={t} />)}>Conferir</button>,
    })),
    ...prontas.map((t) => {
      const lib = b.comprasDa(t.id).some((c) => ['recebida', 'entregue'].includes(c.status))
      const devolvida = !!t.pessoa_id
      return {
        k: 't' + t.id, cls: lib ? 'green' : 'amber', ic: lib ? <Box size={17} /> : devolvida ? <Undo2 size={17} /> : <CalendarDays size={17} />,
        h: <><b>{t.titulo}</b> {lib ? 'pode ser agendada: o material chegou' : devolvida ? `precisa de nova data (${primeiroNome(b.pessoa(t.pessoa_id)?.nome)})` : t.plano_id ? 'preventiva sem profissional' : 'ainda sem data e profissional'}</>,
        s: `${b.esp(t.espaco_id)?.curto} · ${b.especialidade(t.especialidade)} · ${t.projeto_id ? b.projeto(t.projeto_id)?.nome : 'Avulsa'}`,
        btn: <button className="btn sm pri" onClick={() => form(t.id)}>Agendar</button>,
      }
    }),
    ...b.compras.filter((c) => c.status === 'conselho').map((c) => ({
      k: 'k' + c.id, cls: 'blue', ic: <Gavel size={17} />, h: <>Aguardando o conselho: <b>{c.itens}</b></>,
      s: `${dinheiro(valorCompra(c))} · limite de ${dinheiro(Number(b.config?.limite_conselho))}`,
      btn: <button className="btn sm" onClick={() => nav('/conselho')}>Ver</button>,
    })),
    ...atrasadas.map((c) => ({
      k: 'a' + c.id, cls: 'red', ic: <Clock size={17} />, h: <>Compra atrasada: <b>{c.itens}</b></>,
      s: `Previsão era ${quando(c.previsao, false)}${c.fornecedor ? ' · ' + c.fornecedor : ''}`,
      btn: <button className="btn sm" onClick={() => nav('/compras')}>Ver</button>,
    })),
    ...vencidas.map((t) => ({
      k: 'v' + t.id, cls: 'amber', ic: <AlertTriangle size={17} />, h: <>Tarefa vencida: <b>{t.titulo}</b></>,
      s: `Era para ${datasTxt(t, false)} · ${b.esp(t.espaco_id)?.curto}`,
      btn: <button className="btn sm" onClick={() => form(t.id)}>Remarcar</button>,
    })),
  ]
  const ativos = b.projetos.filter((p) => p.status !== 'concluido')

  return (
    <Layout titulo="Painel">
      <AvisosCelular compacto dispensavel />
      {impl.feitos < impl.total && (
        <Link to="/implantacao" className="card pad impl-atalho">
          <div className="ico brand"><ListChecks size={17} /></div>
          <div className="grow"><b>Implantação do sistema</b><div className="small muted">{impl.feitos} de {impl.total} passos feitos · continue o passo a passo</div><div className="prog" style={{ marginTop: 8 }}><i style={{ width: Math.round((impl.feitos / impl.total) * 100) + '%' }} /></div></div>
          <span className="btn sm pri">Continuar</span>
        </Link>
      )}
      <div className="kpis">
        <div className="card kpi"><div className="l">Tarefas hoje</div><div className="v">{deHoje.length}</div></div>
        <div className="card kpi"><div className="l">Em execução agora</div><div className="v">{exec.length}</div></div>
        <div className="card kpi"><div className="l">Paradas por material</div><div className="v">{mat.length}</div></div>
        <div className="card kpi"><div className="l">Compras em andamento</div><div className="v">{abertas.length}</div></div>
        <div className={`card kpi ${conf.length ? 'kpi-alert' : ''}`}><div className="l">Conflitos de agenda</div><div className="v">{conf.length}</div></div>
      </div>
      <div className="two">
        <div className="card pad">
          <div className="sec-h"><h2>Precisa da sua atenção</h2><span className="sub">{att.length} {att.length === 1 ? 'item' : 'itens'}</span></div>
          <div className="list">
            {att.map((a) => (
              <div className="item" key={a.k}>
                <div className={`ico ${a.cls}`}>{a.ic}</div>
                <div className="grow"><div>{a.h}</div><div className="small muted">{a.s}</div></div>{a.btn}
              </div>
            ))}
            {!att.length && <Vazio>Tudo em ordem por aqui.</Vazio>}
          </div>
        </div>
        <div className="card pad">
          <div className="sec-h"><h2>Quem está onde hoje</h2></div>
          <div className="today-grid">
            {b.espacos.map((e) => {
              const ts = deHoje.filter((t) => t.espaco_id === e.id && t.pessoa_id && t.status !== 'concluida')
              const fixos = b.pessoas.filter((p) => p.ativo && p.espaco_fixo === e.id)
              return (
                <div className="today-esp" key={e.id} style={{ '--c': e.cor } as React.CSSProperties}>
                  <h4>{e.curto}</h4>
                  {ts.map((t) => <div className="p" key={t.id} style={{ cursor: 'pointer' }} {...clicavel(() => det(t.id))}><span>{pessoasDa(t).map((x) => primeiroNome(b.pessoa(x)?.nome)).join(', ')}</span><span className="muted">{b.especialidade(t.especialidade)}</span></div>)}
                  {fixos.map((p) => <div className="p" key={p.id}><span>{primeiroNome(p.nome)}</span><span className="muted">fixa</span></div>)}
                  {!ts.length && !fixos.length && <div className="small faint">ninguém escalado</div>}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div className="card pad">
        <div className="sec-h"><h2>Projetos em andamento</h2><div className="spacer" /><Link className="btn sm" to="/projetos">Ver todos</Link></div>
        {ativos.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ minWidth: 640 }}>
              <thead><tr><th>Projeto</th><th>Espaço</th><th style={{ width: '28%' }}>Andamento</th><th>Prazo</th><th>Gasto / orçamento</th></tr></thead>
              <tbody>
                {ativos.map((p) => {
                  const g = progresso(b, p.id), e = b.esp(p.espaco_id)
                  return (
                    <tr className="click" key={p.id} {...clicavel(() => nav('/projetos/' + p.id))}>
                      <td><b>{p.nome}</b></td><td><EspTag e={e} /></td>
                      <td><div className="row"><div className="prog grow" style={{ '--c': e?.cor } as React.CSSProperties}><i style={{ width: g.pct + '%' }} /></div><span className="small muted">{g.feitas}/{g.total}</span></div></td>
                      <td>{p.prazo ? quando(p.prazo, false) : '—'}</td>
                      <td>{dinheiro(gasto(b, p.id))} <span className="muted">/ {p.orcamento ? dinheiro(Number(p.orcamento)) : '—'}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : <Vazio>Nenhum projeto ativo. Crie em Projetos e obras.</Vazio>}
      </div>
    </Layout>
  )
}

/* ====================================================================== */
export function KCard({ t, b, conf }: { t: Tarefa; b: Base; conf?: boolean }) {
  const { abrir } = useUI()
  const cs = b.comprasDa(t.id).filter((c) => c.status !== 'entregue' && c.status !== 'recusada')
  const p = b.pessoa(t.pessoa_id)
  return (
    <div className={`kc ${conf ? 'conf' : ''}`} {...clicavel(() => abrir(<TarefaDetalhe id={t.id} />))}>
      <div className="row"><EspTag e={b.esp(t.espaco_id)} /><Urgente t={t} />{conf && <span className="tag red">Conflito</span>}</div>
      <div className="t">{t.titulo}</div>
      <div className="m">{t.projeto_id ? b.projeto(t.projeto_id)?.nome : 'Avulsa'} · {b.especialidade(t.especialidade)}</div>
      <div className="row m"><Users size={13} />{p ? p.nome + (t.equipe.length ? ` +${t.equipe.length}` : '') : <span style={{ color: 'var(--warn)' }}>Sem profissional</span>}<span className="spacer" />{t.data && `${datasTxt(t)} · ${periodoTxt(t)}`}</div>
      {t.status === 'concluida' && !t.cancelada_em && t.exige_conferencia && !t.conferida_em && <div className="row m" style={{ color: 'var(--warn)' }}><ClipboardCheck size={13} />Falta conferir</div>}
      {cs.map((c) => <div className="row m" key={c.id}><Box size={13} /><span className="grow ellipsis">{c.itens}</span><CTag c={c} /></div>)}
    </div>
  )
}

export function Tarefas() {
  const b = useBase()
  const [sp, setSp] = useSearchParams()
  const fEsp = sp.get('espaco') ?? ''
  const fProj = sp.get('projeto') ?? ''
  const [concl, setConcl] = useState(false)
  const antigas = useConcluidasAntigas(concl)
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }
  if (b.carregando) return <Layout titulo="Tarefas"><Carregando /></Layout>
  const hoje = hojeISO()
  const ids = new Set(conflitos(b.tarefas, b.espacos, hoje).flatMap((c) => c.tarefas.map((t) => t.id)))
  const limite = new Date(Date.now() - 14 * 864e5).toISOString()
  // com "todas as concluídas", soma as antigas (fora da janela de 90 dias), sem repetir
  const ids0 = new Set(b.tarefas.map((t) => t.id))
  const todas = concl ? [...b.tarefas, ...(antigas.data?.pages.flat() ?? []).filter((t) => !ids0.has(t.id))] : b.tarefas
  const f = todas.filter((t) => (!fEsp || t.espaco_id === fEsp) && (!fProj || (fProj === 'avulsa' ? !t.projeto_id : t.projeto_id === fProj)))
  return (
    <Layout titulo="Tarefas">
      <div className="toolbar">
        <select className="f" value={fEsp} onChange={(e) => set('espaco', e.target.value)}><option value="">Todos os espaços</option>{b.espacos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
        <select className="f" value={fProj} onChange={(e) => set('projeto', e.target.value)}><option value="">Projetos e avulsas</option><option value="avulsa">Só avulsas</option>{b.projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
        <span className="small muted">{f.filter((t) => t.status !== 'concluida').length} abertas</span>
        <div className="spacer" />
        <label className="check small"><input type="checkbox" checked={concl} onChange={(e) => setConcl(e.target.checked)} />Mostrar todas as concluídas</label>
      </div>
      <div className="kb">
        {ORDEM_ESTADOS.map((s) => {
          let ts = f.filter((t) => t.status === s)
          if (s === 'concluida' && !concl) ts = ts.filter((t) => (t.concluida_em ?? '') >= limite)
          ts.sort((a, c) => (s === 'concluida' ? (c.concluida_em ?? '').localeCompare(a.concluida_em ?? '') : (a.data ?? '9').localeCompare(c.data ?? '9')))
          return (
            <div className="col" key={s}>
              <h3>{ESTADOS[s]} <span>{ts.length}</span></h3>
              {ts.map((t) => <KCard key={t.id} t={t} b={b} conf={ids.has(t.id)} />)}
              {!ts.length && <Vazio>—</Vazio>}
            </div>
          )
        })}
      </div>
      {!concl && <p className="small muted" style={{ marginTop: 8 }}>Concluídas: mostrando as dos últimos 14 dias.</p>}
      {concl && (
        <div className="row" style={{ marginTop: 10, gap: 10 }}>
          {antigas.hasNextPage && <button className="btn sm" disabled={antigas.isFetchingNextPage} onClick={() => antigas.fetchNextPage()}>{antigas.isFetchingNextPage ? 'Carregando…' : 'Carregar concluídas mais antigas'}</button>}
          {antigas.isLoading && <span className="small muted">Carregando histórico…</span>}
          {!antigas.isLoading && !antigas.hasNextPage && <span className="small muted">Todo o histórico de concluídas está na tela.</span>}
        </div>
      )}
    </Layout>
  )
}

/** Abre uma tarefa pelo link dos avisos (/tarefas/:id) por cima da tela certa */
export function TarefaRota({ voltar }: { voltar: string }) {
  const { id } = useParams()
  const { abrir } = useUI()
  const nav = useNavigate()
  useEffect(() => {
    nav(voltar, { replace: true })
    if (id) setTimeout(() => abrir(<TarefaDetalhe id={id} />), 0)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/* ====================================================================== */
export function Projetos() {
  const b = useBase()
  const { tem } = useAuth()
  const { abrir } = useUI()
  const nav = useNavigate()
  const [ver, setVer] = useState<'ativos' | 'concluido'>('ativos')
  if (b.carregando) return <Layout titulo="Projetos e obras"><Carregando /></Layout>
  const lista = b.projetos.filter((p) => (ver === 'ativos' ? p.status !== 'concluido' : p.status === 'concluido'))
  const SIT: Record<string, string> = { planejamento: 'Planejamento', andamento: 'Em andamento', pausado: 'Pausado', concluido: 'Concluído' }
  return (
    <Layout titulo="Projetos e obras" acao={tem('gestao') && <button className="btn" onClick={() => abrir(<ProjetoForm />)}><Plus size={16} />Novo projeto</button>}>
      <div className="toolbar"><div className="seg"><button className={ver === 'ativos' ? 'on' : ''} onClick={() => setVer('ativos')}>Ativos</button><button className={ver === 'concluido' ? 'on' : ''} onClick={() => setVer('concluido')}>Concluídos</button></div></div>
      <div className="pgrid">
        {lista.map((p) => {
          const g = progresso(b, p.id), e = b.esp(p.espaco_id)
          const mat = g.ts.filter((t) => t.status === 'aguardando_material').length
          return (
            <div className="card proj" key={p.id} style={{ '--c': e?.cor } as React.CSSProperties} {...clicavel(() => nav('/projetos/' + p.id))}>
              <div className="row"><EspTag e={e} />{p.status !== 'andamento' && <span className="tag">{SIT[p.status]}</span>}{mat > 0 && <span className="tag amber"><Box size={12} />{mat} aguardando material</span>}</div>
              <h3>{p.nome}</h3>
              {p.descricao && <div className="small muted">{p.descricao}</div>}
              <div className="prog"><i style={{ width: g.pct + '%' }} /></div>
              <div className="stats">
                <div><b>{g.pct}%</b>concluído</div><div><b>{g.feitas}/{g.total}</b>tarefas</div>
                <div><b>{dinheiro(gasto(b, p.id))}</b>de {p.orcamento ? dinheiro(Number(p.orcamento)) : '—'}</div>
                <div><b>{p.prazo ? quando(p.prazo, false) : '—'}</b>prazo</div>
              </div>
            </div>
          )
        })}
      </div>
      {!lista.length && <div className="card"><Vazio>{ver === 'ativos' ? 'Nenhum projeto ativo ainda.' : 'Nenhum projeto concluído.'}</Vazio></div>}
    </Layout>
  )
}

export function ProjetoDetalhe() {
  const { id } = useParams()
  const b = useBase()
  const { tem } = useAuth()
  const { abrir } = useUI()
  const p = b.projeto(id) as Projeto | undefined
  const todo = useProjetoCompleto(p?.id)
  if (b.carregando || todo.isLoading) return <Layout titulo="Projeto"><Carregando /></Layout>
  if (!p) return <Layout titulo="Projeto"><Vazio>Projeto não encontrado.</Vazio></Layout>
  const g = progresso(b, p.id), e = b.esp(p.espaco_id)
  // todas as tarefas do projeto (inclusive antigas); se a busca falhar, fica com as carregadas
  const tsProj = todo.data?.tarefas ?? g.ts
  const cs = todo.data?.compras ?? b.compras.filter((c) => g.ts.some((t) => t.id === c.tarefa_id))
  const ordenadas = [...tsProj].sort((a, c) => ORDEM_ESTADOS.indexOf(a.status as never) - ORDEM_ESTADOS.indexOf(c.status as never))
  return (
    <Layout titulo="Projeto">
      <Link to="/projetos" className="btn sm ghost" style={{ marginBottom: 10 }}><ArrowLeft size={14} />Projetos</Link>
      <div className="card pad proj" style={{ '--c': e?.cor, marginBottom: 16, cursor: 'default' } as React.CSSProperties}>
        <div className="row"><EspTag e={e} />{p.responsavel_id && <span className="tag">Responsável: {b.pessoa(p.responsavel_id)?.nome}</span>}<div className="spacer" />{tem('gestao') && <button className="btn sm" onClick={() => abrir(<ProjetoForm p={p} />)}><Pencil size={13} />Editar</button>}</div>
        <h2 style={{ margin: '4px 0 0', fontSize: 26 }}>{p.nome}</h2>
        {p.descricao && <div className="muted">{p.descricao}</div>}
        <div className="prog" style={{ '--c': e?.cor } as React.CSSProperties}><i style={{ width: g.pct + '%' }} /></div>
        <div className="stats">
          <div><b>{g.pct}%</b>concluído</div><div><b>{g.feitas}/{g.total}</b>tarefas</div>
          <div><b>{dinheiro(gasto(b, p.id))}</b>gasto (material + mão de obra)</div><div><b>{p.orcamento ? dinheiro(Number(p.orcamento)) : '—'}</b>orçamento</div>
          <div><b>{p.prazo ? quando(p.prazo, false) : '—'}</b>prazo final</div>
        </div>
      </div>
      <div className="two">
        <div className="card pad">
          <div className="sec-h"><h2>Etapas e tarefas</h2><div className="spacer" />{tem('gestao') && <button className="btn sm pri" onClick={() => abrir(<TarefaForm pre={{ projeto_id: p.id, espaco_id: p.espaco_id }} />, true)}><Plus size={14} />Tarefa</button>}</div>
          <table><tbody>
            {ordenadas.map((t) => (
              <tr className="click" key={t.id} {...clicavel(() => abrir(<TarefaDetalhe id={t.id} />))}>
                <td><b>{t.titulo}</b><div className="small muted">{b.especialidade(t.especialidade)} · {b.pessoa(t.pessoa_id)?.nome ?? 'sem profissional'}</div></td>
                <td className="small">{t.data ? <>{datasTxt(t)}<br /><span className="muted">{periodoTxt(t)}</span></> : '—'}</td>
                <td><StTag t={t} /></td>
              </tr>
            ))}
          </tbody></table>
          {!tsProj.length && <Vazio>Nenhuma tarefa ainda.</Vazio>}
        </div>
        <div className="card pad">
          <div className="sec-h"><h2>Compras do projeto</h2></div>
          <div className="list">
            {cs.map((c) => (
              <div className="item" key={c.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                <div className="row"><b className="grow">{c.itens}</b><CTag c={c} /></div>
                <div className="small muted">{dinheiro(valorCompra(c))}{c.previsao && ` · previsão ${quando(c.previsao, false)}`} · para "{b.tarefa(c.tarefa_id)?.titulo}"</div>
                <Passos c={c} />
              </div>
            ))}
            {!cs.length && <Vazio>Nenhuma compra.</Vazio>}
          </div>
        </div>
      </div>
    </Layout>
  )
}

/* ====================================================================== */
export function Espacos() {
  const b = useBase()
  const nav = useNavigate()
  if (b.carregando) return <Layout titulo="Espaços"><Carregando /></Layout>
  const hoje = hojeISO()
  return (
    <Layout titulo="Espaços">
      <div className="pgrid">
        {b.espacos.map((e) => {
          const abertas = b.tarefas.filter((t) => t.espaco_id === e.id && t.status !== 'concluida')
          const ps = b.projetos.filter((p) => p.espaco_id === e.id && p.status !== 'concluido')
          const aqui = [...new Set(b.tarefas.filter((t) => t.espaco_id === e.id && noDia(t, hoje) && t.status !== 'concluida').flatMap(pessoasDa).map((x) => primeiroNome(b.pessoa(x)?.nome)))]
          const fixos = b.pessoas.filter((p) => p.ativo && p.espaco_fixo === e.id)
          return (
            <div className="card proj" key={e.id} style={{ '--c': e.cor, cursor: 'default' } as React.CSSProperties}>
              <div className="row"><span className="esp" style={{ '--c': e.cor } as React.CSSProperties}>{e.bairro}</span></div>
              <h3>{e.nome}</h3>
              <div className="stats"><div><b>{abertas.length}</b>tarefas abertas</div><div><b>{ps.length}</b>projetos</div><div><b>{abertas.filter((t) => t.prioridade === 'alta').length}</b>urgentes</div></div>
              <div className="small"><span className="muted">Hoje aqui:</span> {aqui.join(', ') || 'ninguém escalado'}{fixos.map((p) => ` · ${primeiroNome(p.nome)} (fixa)`).join('')}</div>
              <div className="row">
                <button className="btn sm" onClick={() => nav('/agenda?modo=esp&espaco=' + e.id)}>Ver agenda</button>
                <button className="btn sm" onClick={() => nav('/tarefas?espaco=' + e.id)}>Ver tarefas</button>
              </div>
            </div>
          )
        })}
      </div>
    </Layout>
  )
}
