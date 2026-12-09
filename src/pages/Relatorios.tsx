import { useState } from 'react'
import { format, startOfYear, subMonths } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Download } from 'lucide-react'
import Layout from '../components/Layout'
import { useBase, usePeriodo } from '../lib/dados'
import { dinheiro, hojeISO, iso, parse } from '../lib/format'
import { valorCompra } from '../lib/regras'
import { Carregando, EspTag, Vazio } from '../components/ui'

type Lanc = { data: string; espaco_id: string; tipo: 'Material' | 'Mão de obra'; descricao: string; tarefa: string; valor: number }

/** Baixa um CSV que abre direto no Excel (ponto e vírgula + BOM) */
function baixarCsv(nome: string, linhas: (string | number)[][]) {
  const cel = (v: string | number) => {
    const s = typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const txt = '﻿' + linhas.map((l) => l.map(cel).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }))
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export default function Relatorios() {
  const b = useBase()
  const hoje = hojeISO()
  const [de, setDe] = useState(iso(startOfYear(new Date())))
  const [ate, setAte] = useState(hoje)
  // o período pode ir além dos 90 dias carregados: busca à parte
  const per = usePeriodo(de, ate)
  if (b.carregando || per.isLoading) return <Layout titulo="Relatórios"><Carregando /></Layout>
  const tarefas = per.data?.tarefas ?? b.tarefas, compras = per.data?.compras ?? b.compras
  const tarefa = (id?: string | null) => tarefas.find((t) => t.id === id) ?? b.tarefa(id)

  const no = (ts?: string | null) => !!ts && ts.slice(0, 10) >= de && ts.slice(0, 10) <= ate
  const gestores = new Set(b.pessoas.filter((p) => p.papeis.includes('gestao')).map((p) => p.id))

  // Lançamentos de gasto no período
  const lancs: Lanc[] = [
    ...compras.filter((c) => ['comprada', 'recebida', 'entregue'].includes(c.status) && no(c.comprado_em ?? c.updated_at)).map((c) => {
      const t = tarefa(c.tarefa_id)
      return { data: (c.comprado_em ?? c.updated_at).slice(0, 10), espaco_id: t?.espaco_id ?? '', tipo: 'Material' as const, descricao: c.itens + (c.fornecedor ? ` (${c.fornecedor})` : ''), tarefa: t?.titulo ?? '', valor: valorCompra(c) }
    }),
    ...tarefas.filter((t) => t.servico_pago_em && no(t.servico_pago_em)).map((t) => ({
      data: t.servico_pago_em!.slice(0, 10), espaco_id: t.espaco_id, tipo: 'Mão de obra' as const,
      descricao: 'Serviço · ' + (b.pessoa(t.pessoa_id)?.nome ?? ''), tarefa: t.titulo, valor: Number(t.valor_servico ?? 0),
    })),
  ].sort((a, c) => a.data.localeCompare(c.data))

  const feitas = tarefas.filter((t) => t.status === 'concluida' && !t.cancelada_em && no(t.concluida_em))
  const reportados = tarefas.filter((t) => no(t.created_at) && !t.plano_id && t.created_by && !gestores.has(t.created_by))

  const linhas = b.espacos.map((e) => {
    const l = lancs.filter((x) => x.espaco_id === e.id)
    const f = feitas.filter((t) => t.espaco_id === e.id)
    const dias = f.map((t) => (new Date(t.concluida_em!).getTime() - new Date(t.created_at).getTime()) / 864e5)
    return {
      e, material: l.filter((x) => x.tipo === 'Material').reduce((a, x) => a + x.valor, 0),
      servico: l.filter((x) => x.tipo === 'Mão de obra').reduce((a, x) => a + x.valor, 0),
      feitas: f.length, preventivas: f.filter((t) => t.plano_id).length,
      problemas: reportados.filter((t) => t.espaco_id === e.id).length,
      media: dias.length ? dias.reduce((a, x) => a + x, 0) / dias.length : null,
    }
  })
  const tot = {
    material: linhas.reduce((a, x) => a + x.material, 0), servico: linhas.reduce((a, x) => a + x.servico, 0),
    feitas: feitas.length, problemas: reportados.length,
  }

  // Gasto por mês
  const meses: string[] = []
  for (let d = parse(de.slice(0, 7) + '-01'); iso(d).slice(0, 7) <= ate.slice(0, 7) && meses.length < 36; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) meses.push(iso(d).slice(0, 7))
  const porMes = meses.map((m) => ({ m, v: lancs.filter((x) => x.data.startsWith(m)).reduce((a, x) => a + x.valor, 0) }))
  const maxMes = Math.max(1, ...porMes.map((x) => x.v))
  const nomeMes = (m: string) => format(parse(m + '-01'), 'MMM/yy', { locale: ptBR })

  const periodo = (ini: string) => { setDe(ini); setAte(hoje) }
  const sufixo = `${de}_a_${ate}`

  return (
    <Layout titulo="Relatórios">
      <div className="toolbar">
        <div className="seg">
          <button className={de === iso(subMonths(new Date(), 1)) ? 'on' : ''} onClick={() => periodo(iso(subMonths(new Date(), 1)))}>30 dias</button>
          <button className={de === iso(subMonths(new Date(), 3)) ? 'on' : ''} onClick={() => periodo(iso(subMonths(new Date(), 3)))}>3 meses</button>
          <button className={de === iso(startOfYear(new Date())) ? 'on' : ''} onClick={() => periodo(iso(startOfYear(new Date())))}>Este ano</button>
        </div>
        <label className="small muted row" style={{ gap: 6 }}>de <input className="f" type="date" value={de} max={ate} onChange={(e) => e.target.value && setDe(e.target.value)} /></label>
        <label className="small muted row" style={{ gap: 6 }}>até <input className="f" type="date" value={ate} min={de} onChange={(e) => e.target.value && setAte(e.target.value)} /></label>
        <div className="spacer" />
        <button className="btn sm" onClick={() => baixarCsv(`resumo_por_espaco_${sufixo}.csv`, [
          ['Espaço', 'Material (R$)', 'Mão de obra (R$)', 'Total (R$)', 'Tarefas concluídas', 'Preventivas', 'Problemas reportados', 'Dias até concluir (média)'],
          ...linhas.map((x) => [x.e.nome, x.material, x.servico, x.material + x.servico, String(x.feitas), String(x.preventivas), String(x.problemas), x.media == null ? '' : x.media.toFixed(1).replace('.', ',')]),
          ['Total', tot.material, tot.servico, tot.material + tot.servico, String(tot.feitas), '', String(tot.problemas), ''],
        ])}><Download size={14} />Resumo (Excel)</button>
        <button className="btn sm" onClick={() => baixarCsv(`gastos_${sufixo}.csv`, [
          ['Data', 'Espaço', 'Tipo', 'Descrição', 'Tarefa', 'Valor (R$)'],
          ...lancs.map((x) => [x.data.split('-').reverse().join('/'), b.esp(x.espaco_id)?.nome ?? '', x.tipo, x.descricao, x.tarefa, x.valor]),
        ])}><Download size={14} />Gastos detalhados (Excel)</button>
      </div>

      <div className="kpis">
        <div className="card kpi"><div className="l">Gasto total</div><div className="v">{dinheiro(tot.material + tot.servico)}</div></div>
        <div className="card kpi"><div className="l">Material</div><div className="v">{dinheiro(tot.material)}</div></div>
        <div className="card kpi"><div className="l">Mão de obra</div><div className="v">{dinheiro(tot.servico)}</div></div>
        <div className="card kpi"><div className="l">Tarefas concluídas</div><div className="v">{tot.feitas}</div></div>
        <div className="card kpi"><div className="l">Problemas reportados</div><div className="v">{tot.problemas}</div></div>
      </div>

      <div className="card pad" style={{ marginBottom: 16 }}>
        <div className="sec-h"><h2>Gasto por mês</h2><span className="sub">material + mão de obra</span></div>
        {lancs.length ? (
          <div className="barras" role="img" aria-label="Gasto por mês" ref={(el) => { if (el) el.scrollLeft = el.scrollWidth }}>
            {porMes.map((x) => (
              <div className="bcol" key={x.m} title={`${nomeMes(x.m)}: ${dinheiro(x.v, true)}`}>
                <span className="bv">{x.v ? dinheiro(x.v) : ''}</span>
                <div className="bar" style={{ height: `${(x.v / maxMes) * 100}%` }} />
                <span className="bl">{nomeMes(x.m)}</span>
              </div>
            ))}
          </div>
        ) : <Vazio>Nenhum gasto no período.</Vazio>}
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="tab-fixa" style={{ minWidth: 760 }}>
          <thead><tr><th>Espaço</th><th className="num">Material</th><th className="num">Mão de obra</th><th className="num">Total</th><th className="num">Concluídas</th><th className="num">Problemas reportados</th><th className="num">Dias até concluir</th></tr></thead>
          <tbody>
            {linhas.map((x) => (
              <tr key={x.e.id}>
                <td><EspTag e={x.e} /> {x.e.nome}</td>
                <td className="num">{dinheiro(x.material)}</td><td className="num">{dinheiro(x.servico)}</td>
                <td className="num"><b>{dinheiro(x.material + x.servico)}</b></td>
                <td className="num">{x.feitas}{x.preventivas > 0 && <span className="small muted"> ({x.preventivas} prev.)</span>}</td>
                <td className="num">{x.problemas}</td>
                <td className="num">{x.media == null ? '—' : x.media.toFixed(1).replace('.', ',')}</td>
              </tr>
            ))}
            <tr className="total"><td><b>Total</b></td><td className="num">{dinheiro(tot.material)}</td><td className="num">{dinheiro(tot.servico)}</td><td className="num"><b>{dinheiro(tot.material + tot.servico)}</b></td><td className="num">{tot.feitas}</td><td className="num">{tot.problemas}</td><td /></tr>
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>Material entra pela data da compra; mão de obra, pela data do pagamento. "Problemas reportados" são demandas abertas por quem não é da Gestão. Os arquivos abrem direto no Excel.</p>
    </Layout>
  )
}
