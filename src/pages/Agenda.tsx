import { useSearchParams } from 'react-router-dom'
import { addDays, startOfWeek } from 'date-fns'
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import Layout from '../components/Layout'
import { useBase } from '../lib/dados'
import { useAuth } from '../auth'
import { DOW, ddmm, hojeISO, iso, parse, primeiroNome } from '../lib/format'
import { VINCULOS, conflitos, cultosEm, naTarefa, noDia, periodoTxt } from '../lib/regras'
import { Carregando, Vazio, useUI } from '../components/ui'
import { TarefaDetalhe, TarefaForm, type Pre } from '../components/modais'
import type { Tarefa } from '../lib/supabase'

export default function Agenda() {
  const b = useBase()
  const { tem } = useAuth()
  const { abrir } = useUI()
  const [sp, setSp] = useSearchParams()
  const modo = sp.get('modo') === 'esp' ? 'esp' : 'prof'
  const semana = Number(sp.get('semana') ?? 0)
  const fEsp = sp.get('espaco') ?? ''
  const set = (k: string, v: string | number) => { const n = new URLSearchParams(sp); if (v === '' || v === 0 || v === 'prof') n.delete(k); else n.set(k, String(v)); setSp(n, { replace: true }) }

  if (b.carregando) return <Layout titulo="Agenda da equipe"><Carregando /></Layout>
  const hoje = hojeISO()
  const seg = addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), semana * 7)
  const dias = Array.from({ length: 7 }, (_, i) => addDays(seg, i))
  const confs = conflitos(b.tarefas, b.espacos, hoje)
  const confSet = new Set(confs.map((c) => c.pessoa_id + '|' + c.data))
  const podeEditar = tem('gestao')
  const novo = (pre: Pre) => podeEditar && abrir(<TarefaForm pre={pre} />, true)

  const cultosDoDia = (d: string) => [...new Set(b.espacos.filter((e) => cultosEm(b.cultos, b.eventos, e.id, d).length).map((e) => e.curto))]
  const chip = (t: Tarefa, pid?: string) => {
    const e = b.esp(t.espaco_id)
    const quem = primeiroNome(b.pessoa(t.pessoa_id)?.nome) + (t.equipe.length ? ` +${t.equipe.length}` : '')
    return (
      <button key={t.id} className={`chip ${t.status === 'concluida' ? 'done' : ''} ${t.status === 'aguardando_material' ? 'wait' : ''}`} style={{ '--c': e?.cor } as React.CSSProperties}
        onClick={(ev) => { ev.stopPropagation(); abrir(<TarefaDetalhe id={t.id} />) }}>
        {t.titulo}
        <small>{modo === 'prof' ? e?.curto + (pid && t.pessoa_id !== pid ? ' · ajudando' : '') : (t.pessoa_id ? quem : 'sem profissional')} · {periodoTxt(t)}{t.data_fim ? ' · até ' + ddmm(parse(t.data_fim)) : ''}{t.status === 'aguardando_material' ? ' · sem material' : ''}</small>
      </button>
    )
  }

  // Pessoas agrupadas por especialidade (só quem trabalha em campo)
  const grupos = new Map<string, typeof b.pessoas>()
  for (const p of b.pessoas.filter((p) => p.ativo && p.papeis.includes('profissional'))) {
    const k = p.especialidade ?? 'outros'
    grupos.set(k, [...(grupos.get(k) ?? []), p])
  }
  const ruaOk = (pid: string, d: string) => {
    const ts = b.tarefas.filter((t) => naTarefa(t, pid) && noDia(t, d) && t.status !== 'concluida')
    return new Set(ts.map((t) => t.espaco_id)).size > 1 && !confSet.has(pid + '|' + d)
  }

  return (
    <Layout titulo="Agenda da equipe">
      <div className="toolbar">
        <div className="seg">
          <button className={modo === 'prof' ? 'on' : ''} onClick={() => set('modo', 'prof')}>Por profissional</button>
          <button className={modo === 'esp' ? 'on' : ''} onClick={() => set('modo', 'esp')}>Por espaço</button>
        </div>
        <div className="row">
          <button className="btn sm" onClick={() => set('semana', semana - 1)} aria-label="Semana anterior"><ChevronLeft size={15} /></button>
          <button className="btn sm" onClick={() => set('semana', 0)}>Esta semana</button>
          <button className="btn sm" onClick={() => set('semana', semana + 1)} aria-label="Próxima semana"><ChevronRight size={15} /></button>
          <span className="small muted">{ddmm(dias[0])} a {ddmm(dias[6])}</span>
        </div>
        <select className="f" value={fEsp} onChange={(e) => set('espaco', e.target.value)}><option value="">Todos os espaços</option>{b.espacos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
        <div className="spacer" />
        <div className="legend">{b.espacos.map((e) => <span key={e.id} className="esp" style={{ '--c': e.cor } as React.CSSProperties}>{e.curto}</span>)}</div>
      </div>
      {confs.length > 0 && (
        <div className="alert red" style={{ marginBottom: 12 }}><AlertTriangle size={17} /><div><b>{confs.length} conflito(s):</b> alguém escalado em endereços diferentes no mesmo dia, ou em dois espaços no mesmo horário. A célula fica em vermelho.{podeEditar && ' Clique na tarefa para remarcar.'}</div></div>
      )}
      <div className="card ag-wrap">
        <div className="ag">
          <div className="h" />
          {dias.map((d) => {
            const di = iso(d), cu = cultosDoDia(di)
            return <div key={di} className={`h ${di === hoje ? 'today' : ''}`}>{DOW[d.getDay()].toUpperCase()} {ddmm(d)}<small>{cu.length ? (cu.length === b.espacos.length ? 'Culto em todos' : 'Culto: ' + cu.join(', ')) : di === hoje ? 'Hoje' : ' '}</small></div>
          })}

          {modo === 'prof' && [...grupos.entries()].map(([k, ps]) => (
            <Grupo key={k} nome={b.especialidade(k)}>
              {ps.map((p) => (
                <Linha key={p.id}>
                  <div className="who">{p.nome}<small>{p.espaco_fixo ? 'Fixa · ' + b.esp(p.espaco_fixo)?.curto : p.vinculo === 'interno' ? 'Volante' : VINCULOS[p.vinculo as keyof typeof VINCULOS]}</small></div>
                  {dias.map((d) => {
                    const di = iso(d)
                    const ts = b.tarefas.filter((t) => naTarefa(t, p.id) && noDia(t, di) && (!fEsp || t.espaco_id === fEsp))
                    const conf = confSet.has(p.id + '|' + di), rua = !conf && ruaOk(p.id, di)
                    return (
                      <div key={di} className={`cell ${podeEditar ? 'click' : ''} ${di === hoje ? 'today' : ''} ${conf ? 'conf' : ''} ${rua ? 'rua' : ''}`}
                        title={conf ? 'Conflito: endereços diferentes ou mesmo horário' : rua ? 'Dois espaços na mesma rua, em horários diferentes: permitido' : ''}
                        onClick={() => novo({ pessoa_id: p.id, data: di, especialidade: p.especialidade ?? undefined, espaco_id: p.espaco_fixo ?? (fEsp || undefined) })}>
                        {ts.map((t) => chip(t, p.id))}
                        {!ts.length && p.espaco_fixo && d.getDay() !== 0 && <div className="base">Rotina · {b.esp(p.espaco_fixo)?.curto}</div>}
                      </div>
                    )
                  })}
                </Linha>
              ))}
            </Grupo>
          ))}

          {modo === 'esp' && b.espacos.filter((e) => !fEsp || e.id === fEsp).map((e) => (
            <Linha key={e.id}>
              <div className="who"><span className="esp" style={{ '--c': e.cor, alignSelf: 'flex-start' } as React.CSSProperties}>{e.curto}</span><small>{e.bairro}</small></div>
              {dias.map((d) => {
                const di = iso(d)
                const ts = b.tarefas.filter((t) => t.espaco_id === e.id && noDia(t, di))
                const cu = cultosEm(b.cultos, b.eventos, e.id, di)
                return (
                  <div key={di} className={`cell ${podeEditar ? 'click' : ''} ${cu.length ? 'culto' : ''} ${di === hoje ? 'today' : ''}`} onClick={() => novo({ data: di, espaco_id: e.id })}>
                    {cu.map((c, i) => <div key={i} className="base culto">{c.nome} · {periodoTxt(c).toLowerCase()}</div>)}
                    {ts.map((t) => chip(t))}
                  </div>
                )
              })}
            </Linha>
          ))}
        </div>
        {modo === 'prof' && !grupos.size && <Vazio>Nenhum profissional cadastrado. Cadastre a equipe em Equipe.</Vazio>}
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>
        {podeEditar && 'Clique numa célula vazia para criar uma tarefa já com profissional e data. '}
        Borda tracejada = aguardando material. Contorno tracejado = dois espaços da mesma rua no mesmo dia, em horários diferentes (permitido). Em "Por espaço", a hachura marca horário de culto.
      </p>
    </Layout>
  )
}

const Grupo = ({ nome, children }: { nome: string; children: React.ReactNode }) => <><div className="grp">{nome}</div>{children}</>
const Linha = ({ children }: { children: React.ReactNode }) => <>{children}</>
