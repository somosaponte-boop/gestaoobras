import { useState } from 'react'
import { Box, Check, Gavel, Info } from 'lucide-react'
import Layout from '../components/Layout'
import { useBase, type Base } from '../lib/dados'
import { useAuth } from '../auth'
import { useAcoes } from '../lib/acoes'
import { dinheiro, hojeISO, quando } from '../lib/format'
import { ESTADOS_COMPRA, ORDEM_COMPRA, compraAtrasada, valorCompra } from '../lib/regras'
import { Alerta, BotaoAcao, CTag, Carregando, EspTag, Vazio, useUI } from '../components/ui'
import { Analisar, Chegou, DecisaoConselho, PedirMaterial, RegistrarCompra, TarefaDetalhe } from '../components/modais'
import type { Compra } from '../lib/supabase'
import { gasto } from './Gestao'

function CCard({ c, b }: { c: Compra; b: Base }) {
  const { tem } = useAuth()
  const { abrir } = useUI()
  const ac = useAcoes()
  const t = b.tarefa(c.tarefa_id)
  const hoje = hojeISO()
  const atras = compraAtrasada(c, hoje)
  const fin = tem('financeiro') || tem('gestao')
  const sec = tem('secretaria') || tem('gestao')
  let acao: React.ReactNode = null
  if (c.status === 'solicitada' && fin) acao = <button className="btn sm pri" onClick={(e) => { e.stopPropagation(); abrir(<Analisar c={c} />) }}>Analisar pedido</button>
  if (c.status === 'aprovada' && fin) acao = <button className="btn sm pri" onClick={(e) => { e.stopPropagation(); abrir(<RegistrarCompra c={c} />) }}>Registrar compra</button>
  if (c.status === 'conselho' && sec) acao = <div className="row" style={{ gap: 6 }}>
    <button className="btn sm ok" onClick={(e) => { e.stopPropagation(); abrir(<DecisaoConselho c={c} aprovar />) }}>Aprovado</button>
    <button className="btn sm" onClick={(e) => { e.stopPropagation(); abrir(<DecisaoConselho c={c} aprovar={false} />) }}>Recusado</button></div>
  if (c.status === 'comprada') acao = <button className="btn sm ok" onClick={(e) => { e.stopPropagation(); abrir(<Chegou c={c} />) }}><Box size={13} />Registrar chegada</button>
  if (c.status === 'recebida' && sec) acao = <BotaoAcao className="btn sm" acao={() => ac.atualizarCompra(c, { status: 'entregue' }, 'Retirada confirmada', true)}>Confirmar retirada</BotaoAcao>

  return (
    <div className={`kc ${atras ? 'late' : ''}`} onClick={() => t && abrir(<TarefaDetalhe id={t.id} />)}>
      <div className="row"><EspTag e={b.esp(t?.espaco_id)} />{c.urgente && <span className="tag red">Urgente</span>}{atras && <CTag c={c} />}</div>
      <div className="t">{c.itens}</div>
      {t && <div className="m">Para: {t.titulo}</div>}
      <div className="m">Pedido por {b.pessoa(c.solicitante_id)?.nome ?? '—'} · {quando(c.created_at.slice(0, 10))}</div>
      <div className="row m">
        <b style={{ color: 'var(--ink)' }}>{valorCompra(c) ? dinheiro(valorCompra(c)) : 'sem valor'}</b>
        {c.status === 'solicitada' && <span>estimado</span>}
        {c.via_conselho && c.status !== 'conselho' && <span className="tag">via conselho</span>}
        <span className="spacer" />
        {c.status === 'comprada' && c.previsao && 'Chega ' + quando(c.previsao).toLowerCase()}
        {['recebida', 'entregue'].includes(c.status) && c.local_guarda}
      </div>
      {c.obs_financeiro && <div className="m">Obs.: {c.obs_financeiro}</div>}
      {c.status === 'recebida' && c.recebido_por && <div className="m">Recebido por {c.recebido_por}</div>}
      {acao}
    </div>
  )
}

export function Compras() {
  const b = useBase()
  const { tem } = useAuth()
  const { abrir } = useUI()
  const [todas, setTodas] = useState(false)
  if (b.carregando) return <Layout titulo="Compras de material"><Carregando /></Layout>
  const limite = new Date(Date.now() - 30 * 864e5).toISOString()
  const recusadas = b.compras.filter((c) => c.status === 'recusada' && c.updated_at >= limite)
  return (
    <Layout titulo="Compras de material" acao={tem('gestao') && <button className="btn" onClick={() => abrir(<PedirMaterial />)}><Box size={16} />Pedir material</button>}>
      {tem('financeiro') && (
        <Alerta tipo="brand" icone={<Info size={17} />}>
          <b>Analise</b> o pedido e informe o valor cotado. Até {dinheiro(Number(b.config?.limite_conselho))} o Financeiro aprova; a partir disso vai <b>automaticamente para o conselho</b>. Depois, <b>registre a compra</b> com a previsão. A Secretaria registra a chegada e a tarefa é liberada.
        </Alerta>
      )}
      <div className="toolbar" style={{ marginTop: tem('financeiro') ? 14 : 0 }}>
        <div className="spacer" /><label className="check small"><input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} />Mostrar todas as entregues</label>
      </div>
      <div className="kb">
        {ORDEM_COMPRA.map((s) => {
          let cs = b.compras.filter((c) => c.status === s)
          if (s === 'entregue' && !todas) cs = cs.filter((c) => c.updated_at >= limite)
          const total = cs.reduce((a, c) => a + valorCompra(c), 0)
          return (
            <div className="col" key={s}>
              <h3>{ESTADOS_COMPRA[s]} <span>{cs.length}{total ? ' · ' + dinheiro(total) : ''}</span></h3>
              {cs.map((c) => <CCard key={c.id} c={c} b={b} />)}
              {!cs.length && <Vazio>—</Vazio>}
            </div>
          )
        })}
      </div>
      {recusadas.length > 0 && <p className="small muted" style={{ marginTop: 12 }}>Recusados nos últimos 30 dias: {recusadas.map((c) => c.itens).join(', ')}</p>}
    </Layout>
  )
}

export function Recebimentos() {
  const b = useBase()
  const { abrir } = useUI()
  const ac = useAcoes()
  if (b.carregando) return <Layout titulo="Recebimento de material"><Carregando /></Layout>
  const hoje = hojeISO()
  const vem = b.compras.filter((c) => c.status === 'comprada').sort((a, c) => (a.previsao ?? '').localeCompare(c.previsao ?? ''))
  const guardado = b.compras.filter((c) => c.status === 'recebida')
  const linha = (c: Compra, botao: React.ReactNode) => {
    const t = b.tarefa(c.tarefa_id), atras = compraAtrasada(c, hoje)
    return (
      <div className="item" key={c.id}>
        <div className={`ico ${atras ? 'red' : c.status === 'recebida' ? 'green' : 'blue'}`}><Box size={17} /></div>
        <div className="grow">
          <b>{c.itens}</b>
          <div className="small muted row" style={{ gap: 6 }}>
            <EspTag e={b.esp(t?.espaco_id)} />{t?.titulo}
            {c.status === 'comprada'
              ? <span>· {atras ? <span style={{ color: 'var(--danger)' }}>atrasada, previsão era {quando(c.previsao, false)}</span> : 'previsão ' + quando(c.previsao, false)}{c.fornecedor && ' · ' + c.fornecedor}</span>
              : <span>· {c.local_guarda} · recebido por {c.recebido_por ?? '—'}</span>}
          </div>
        </div>
        {botao}
      </div>
    )
  }
  return (
    <Layout titulo="Recebimento de material">
      <Alerta tipo="brand">
        A Secretaria recebe o material, guarda no almoxarifado (padrão: <b>Ponte BV</b> ou <b>Portal BV</b>) e registra aqui. No fim de semana a entrega vai para o <b>Portal BV</b> e <b>qualquer pessoa</b> pode registrar, inclusive pelo celular. No registro, a tarefa é liberada e o profissional é avisado de onde buscar.
      </Alerta>
      <div className="two" style={{ marginTop: 16 }}>
        <div className="card pad">
          <div className="sec-h"><h2>Para chegar</h2><span className="sub">{vem.length}</span></div>
          <div className="list">{vem.map((c) => linha(c, <button className="btn sm ok" onClick={() => abrir(<Chegou c={c} />)}>Registrar chegada</button>))}{!vem.length && <Vazio>Nada a caminho.</Vazio>}</div>
        </div>
        <div className="card pad">
          <div className="sec-h"><h2>Guardado, esperando retirada</h2><span className="sub">{guardado.length}</span></div>
          <div className="list">{guardado.map((c) => linha(c, <BotaoAcao className="btn sm" acao={() => ac.atualizarCompra(c, { status: 'entregue' }, 'Retirada confirmada', true)}>Confirmar retirada</BotaoAcao>))}{!guardado.length && <Vazio>Nada guardado.</Vazio>}</div>
        </div>
      </div>
    </Layout>
  )
}

export function Conselho() {
  const b = useBase()
  const { abrir } = useUI()
  if (b.carregando) return <Layout titulo="Decisões do conselho"><Carregando /></Layout>
  const pend = b.compras.filter((c) => c.status === 'conselho')
  const decididos = b.compras.filter((c) => c.via_conselho && c.status !== 'conselho').sort((a, c) => (c.data_reuniao ?? '').localeCompare(a.data_reuniao ?? ''))
  return (
    <Layout titulo="Decisões do conselho">
      <Alerta tipo="brand" icone={<Gavel size={17} />}>
        Pedidos a partir de <b>{dinheiro(Number(b.config?.limite_conselho))}</b> vão para o conselho. O conselho decide <b>em reunião</b>; aqui a Secretaria apenas <b>registra a decisão</b>, com a data e a ata. O limite é ajustado pela Gestão em Configurações.
      </Alerta>
      <div className="sec-h" style={{ marginTop: 20 }}><h2>Para levar à próxima reunião</h2><span className="sub">{pend.length}</span></div>
      <div className="pgrid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))' }}>
        {pend.map((c) => {
          const t = b.tarefa(c.tarefa_id), p = b.projeto(t?.projeto_id)
          return (
            <div className="card pad" key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="row"><EspTag e={b.esp(t?.espaco_id)} />{c.urgente && <span className="tag red">Urgente</span>}<span className="spacer" /><b style={{ fontSize: 22, fontFamily: 'var(--display)' }}>{dinheiro(valorCompra(c))}</b></div>
              <h3 style={{ margin: 0, fontSize: 17 }}>{c.itens}</h3>
              <dl className="dl">
                <dt>Para a tarefa</dt><dd>{t?.titulo ?? '—'}</dd>
                <dt>Projeto</dt><dd>{p ? <>{p.nome} <span className="muted">· gasto {dinheiro(gasto(b, p.id))} de {p.orcamento ? dinheiro(Number(p.orcamento)) : '—'}</span></> : 'Avulsa'}</dd>
                <dt>Pedido por</dt><dd>{b.pessoa(c.solicitante_id)?.nome ?? '—'} · {quando(c.created_at.slice(0, 10), false)}</dd>
                {c.obs_financeiro && <><dt>Obs. do Financeiro</dt><dd>{c.obs_financeiro}</dd></>}
              </dl>
              <div className="row">
                <button className="btn ok" onClick={() => abrir(<DecisaoConselho c={c} aprovar />)}><Check size={15} />Registrar aprovação</button>
                <button className="btn" onClick={() => abrir(<DecisaoConselho c={c} aprovar={false} />)}>Registrar recusa</button>
              </div>
            </div>
          )
        })}
      </div>
      {!pend.length && <div className="card"><Vazio>Nada pendente para o conselho.</Vazio></div>}
      <div className="sec-h" style={{ marginTop: 26 }}><h2>Decididos</h2></div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {decididos.length ? (
          <table style={{ minWidth: 600 }}><tbody>
            {decididos.map((c) => (
              <tr key={c.id}>
                <td><b>{c.itens}</b><div className="small muted">{b.tarefa(c.tarefa_id)?.titulo}</div></td>
                <td>{dinheiro(valorCompra(c))}</td>
                <td>{c.decisao_conselho === 'recusado' ? <span className="tag red">Recusado</span> : <span className="tag green">Aprovado</span>}</td>
                <td className="small muted">{c.data_reuniao && 'Reunião de ' + quando(c.data_reuniao, false)}{c.ata && ' · ' + c.ata}</td>
              </tr>
            ))}
          </tbody></table>
        ) : <Vazio>—</Vazio>}
      </div>
    </Layout>
  )
}
