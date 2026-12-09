import { useState } from 'react'
import { CalendarClock, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import Layout from '../components/Layout'
import { useBase, usePlanos } from '../lib/dados'
import { useAcoes } from '../lib/acoes'
import { useAuth } from '../auth'
import { dinheiro, hojeISO, iso, maisDias, parse, quando } from '../lib/format'
import { PERIODOS } from '../lib/regras'
import { Alerta, BotaoAcao, Carregando, EspTag, MH, Vazio, useUI } from '../components/ui'
import { TarefaDetalhe } from '../components/modais'
import type { Plano } from '../lib/supabase'

/** Sugestões comuns de manutenção preventiva */
const MODELOS = [
  { titulo: 'Limpeza dos filtros do ar-condicionado', especialidade: 'refrig', meses: 3 },
  { titulo: 'Manutenção completa do ar-condicionado', especialidade: 'refrig', meses: 6 },
  { titulo: 'Recarga e inspeção dos extintores', especialidade: 'outros', meses: 12 },
  { titulo: 'Limpeza da caixa d’água', especialidade: 'hidraulica', meses: 6 },
  { titulo: 'Revisão do quadro elétrico', especialidade: 'eletrica', meses: 12 },
  { titulo: 'Teste das luzes de emergência', especialidade: 'eletrica', meses: 3 },
  { titulo: 'Revisão do som e dos cabos', especialidade: 'som', meses: 6 },
  { titulo: 'Dedetização', especialidade: 'limpeza', meses: 6 },
]

const cada = (m: number) => (m === 1 ? 'Todo mês' : m === 12 ? 'Todo ano' : `A cada ${m} meses`)

export default function Preventivas() {
  const b = useBase()
  const { tem } = useAuth()
  const { abrir, toast } = useUI()
  const ac = useAcoes()
  const q = usePlanos()
  if (b.carregando || q.isLoading) return <Layout titulo="Manutenção preventiva"><Carregando /></Layout>
  const planos = q.data ?? []
  const gestao = tem('gestao')
  const hoje = hojeISO()
  const ultima = (p: Plano) => b.tarefas.filter((t) => t.plano_id === p.id).sort((a, c) => c.created_at.localeCompare(a.created_at))[0]

  return (
    <Layout titulo="Manutenção preventiva" acao={gestao && <button className="btn" onClick={() => abrir(<PlanoForm />)}><Plus size={16} />Novo plano</button>}>
      <Alerta tipo="brand" icone={<CalendarClock size={17} />}>
        Cada plano gera a tarefa sozinho, alguns dias antes da data (todo dia às 6h). Se o profissional do plano estiver ocupado, a tarefa entra sem profissional e aparece no Painel para escalar.
      </Alerta>
      <div className="toolbar" style={{ marginTop: 14 }}>
        <span className="small muted">{planos.filter((p) => p.ativo).length} planos ativos</span>
        <div className="spacer" />
        {gestao && <BotaoAcao className="btn sm" acao={async () => {
          const n = await ac.gerarPreventivas()
          toast(n ? `${n} ${n === 1 ? 'tarefa gerada' : 'tarefas geradas'}` : 'Nenhuma preventiva para gerar agora')
        }}><RefreshCw size={14} />Gerar agora</BotaoAcao>}
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {planos.length ? (
          <table className="tab-fixa" style={{ minWidth: 760 }}>
            <thead><tr><th>Plano</th><th>Espaço</th><th>Frequência</th><th>Próxima</th><th>Profissional</th><th>Última tarefa</th><th /></tr></thead>
            <tbody>
              {planos.map((p) => {
                const u = ultima(p)
                const perto = p.ativo && iso(maisDias(parse(p.proxima), -p.antecedencia_dias)) <= hoje
                return (
                  <tr key={p.id} style={{ opacity: p.ativo ? 1 : 0.5 }}>
                    <td><b>{p.titulo}</b><div className="small muted">{b.especialidade(p.especialidade)}{p.valor_servico != null && ' · ' + dinheiro(Number(p.valor_servico))}{!p.ativo && ' · pausado'}</div></td>
                    <td><EspTag e={b.esp(p.espaco_id)} /></td>
                    <td>{cada(p.intervalo_meses)}</td>
                    <td>{quando(p.proxima, false)}{p.proxima.slice(0, 4) !== hoje.slice(0, 4) && '/' + p.proxima.slice(2, 4)}{perto && <div className="small" style={{ color: 'var(--warn)' }}>gera no próximo ciclo</div>}</td>
                    <td>{b.pessoa(p.pessoa_id)?.nome ?? <span className="faint">a definir</span>}</td>
                    <td className="small">{u ? <a href="#" onClick={(e) => { e.preventDefault(); abrir(<TarefaDetalhe id={u.id} />) }}>{u.status === 'concluida' ? 'Concluída' : 'Aberta'} · {quando(u.created_at.slice(0, 10), false)}</a> : <span className="faint">—</span>}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{gestao && <button className="btn sm ghost" onClick={() => abrir(<PlanoForm p={p} />)}><Pencil size={14} /></button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : <Vazio>Nenhum plano ainda. {gestao && 'Comece por um modelo: ar-condicionado, extintores, caixa d’água.'}</Vazio>}
      </div>
    </Layout>
  )
}

function PlanoForm({ p }: { p?: Plano }) {
  const b = useBase()
  const ac = useAcoes()
  const { toast, confirmar } = useUI()
  const [f, setF] = useState({
    titulo: p?.titulo ?? '', descricao: p?.descricao ?? '', espaco_id: p?.espaco_id ?? '', especialidade: p?.especialidade ?? '',
    pessoa_id: p?.pessoa_id ?? '', periodo: p?.periodo ?? 'manha', intervalo_meses: p?.intervalo_meses ?? 6,
    proxima: p?.proxima ?? iso(maisDias(new Date(), 14)), antecedencia_dias: p?.antecedencia_dias ?? 7,
    valor_servico: p?.valor_servico != null ? String(p.valor_servico).replace('.', ',') : '', exige_conferencia: p?.exige_conferencia ?? false, ativo: p?.ativo ?? true,
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }))
  const pessoas = b.pessoas.filter((x) => x.ativo && x.papeis.includes('profissional') && (!f.especialidade || x.especialidade === f.especialidade))
  const valor = (() => { const v = Number(f.valor_servico.replace(/\./g, '').replace(',', '.')); return v > 0 ? v : null })()
  return (
    <>
      <MH titulo={p ? 'Editar plano' : 'Novo plano de manutenção'} sub="Gera uma tarefa a cada ciclo" />
      <div className="mb">
        {!p && (
          <div>
            <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>Modelos</div>
            <div className="pills">
              {MODELOS.map((m) => (
                <button type="button" key={m.titulo} className={`pill ${f.titulo === m.titulo ? 'on' : ''}`}
                  onClick={() => setF((o) => ({ ...o, titulo: m.titulo, especialidade: m.especialidade, intervalo_meses: m.meses, pessoa_id: '' }))}>
                  {m.titulo} · {m.meses}m
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="fg">
          <div className="fld full"><label>O que fazer</label><input value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="Ex.: Limpeza dos filtros do ar-condicionado" /></div>
          <div className="fld"><label>Espaço</label><select value={f.espaco_id} onChange={(e) => set('espaco_id', e.target.value)}><option value="">Escolha…</option>{b.espacos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld"><label>Especialidade</label><select value={f.especialidade} onChange={(e) => setF((o) => ({ ...o, especialidade: e.target.value, pessoa_id: '' }))}><option value="">Escolha…</option>{b.especialidades.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld"><label>Frequência</label>
            <select value={f.intervalo_meses} onChange={(e) => set('intervalo_meses', Number(e.target.value))}>{[1, 2, 3, 4, 6, 12, 24].map((m) => <option key={m} value={m}>{cada(m)}</option>)}</select></div>
          <div className="fld"><label>Próxima data</label><input type="date" value={f.proxima} onChange={(e) => set('proxima', e.target.value)} /></div>
          <div className="fld"><label>Profissional (opcional)</label>
            <select value={f.pessoa_id} onChange={(e) => set('pessoa_id', e.target.value)}><option value="">A Gestão escala na hora</option>{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>
          <div className="fld"><label>Período</label>
            <select value={f.periodo} onChange={(e) => set('periodo', e.target.value)}>{Object.entries(PERIODOS).filter(([k]) => k !== 'horario').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="fld"><label>Gerar com quantos dias de antecedência</label><input type="number" min={0} max={60} value={f.antecedencia_dias} onChange={(e) => set('antecedencia_dias', Number(e.target.value))} /></div>
          <div className="fld"><label>Valor da mão de obra (R$)</label><input inputMode="decimal" value={f.valor_servico} onChange={(e) => set('valor_servico', e.target.value)} placeholder="Opcional" /></div>
          <div className="fld full"><label>Detalhes</label><textarea value={f.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder="Quantos aparelhos, onde ficam, o que conferir…" /></div>
          <label className="check full"><input type="checkbox" checked={f.exige_conferencia} onChange={(e) => set('exige_conferencia', e.target.checked)} />Gestão confere o serviço ao final</label>
          {p && <label className="check full"><input type="checkbox" checked={f.ativo} onChange={(e) => set('ativo', e.target.checked)} />Plano ativo (desmarque para pausar)</label>}
        </div>
      </div>
      <div className="mf">
        {p && <BotaoAcao className="btn ghost" title="Remover plano" acao={async () => { if (await confirmar({ titulo: 'Remover este plano?', texto: 'As tarefas já geradas continuam.', ok: 'Remover', perigo: true })) await ac.removerPlano(p.id) }}><Trash2 size={14} /></BotaoAcao>}
        <div className="spacer" />
        <BotaoAcao acao={async () => {
          if (!f.titulo.trim() || !f.espaco_id || !f.especialidade || !f.proxima) return toast('Preencha o que fazer, o espaço, a especialidade e a data', true)
          await ac.salvarPlano({
            titulo: f.titulo.trim(), descricao: f.descricao.trim() || null, espaco_id: f.espaco_id, especialidade: f.especialidade,
            pessoa_id: f.pessoa_id || null, periodo: f.periodo, intervalo_meses: f.intervalo_meses, proxima: f.proxima,
            antecedencia_dias: Math.max(0, Math.min(60, f.antecedencia_dias || 0)), valor_servico: valor, exige_conferencia: f.exige_conferencia, ativo: f.ativo,
          }, p?.id)
        }}>Salvar plano</BotaoAcao>
      </div>
    </>
  )
}
