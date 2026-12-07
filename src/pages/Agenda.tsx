import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { addDays, differenceInCalendarDays, startOfWeek } from 'date-fns'
import { AlertTriangle, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import Layout from '../components/Layout'
import { useBase } from '../lib/dados'
import { useAuth } from '../auth'
import { DIAS, DOW, ddmm, hojeISO, iso, maisDias, parse, primeiroNome } from '../lib/format'
import { VINCULOS, conflitos, cultosEm, naTarefa, noDia, pessoasDa, periodoTxt } from '../lib/regras'
import { Carregando, StTag, Vazio, useUI } from '../components/ui'
import { TarefaDetalhe, TarefaForm, type Pre } from '../components/modais'
import type { Tarefa, TarefaInsert } from '../lib/supabase'
import { useAcoes } from '../lib/acoes'

/** true quando a tela é estreita (celular) */
function useEstreita(q = '(max-width: 860px)') {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mm = window.matchMedia(q), f = () => setM(mm.matches)
    mm.addEventListener('change', f); return () => mm.removeEventListener('change', f)
  }, [q])
  return m
}

export default function Agenda() {
  const b = useBase()
  const { tem } = useAuth()
  const { abrir } = useUI()
  const [sp, setSp] = useSearchParams()
  const modo = sp.get('modo') === 'esp' ? 'esp' : 'prof'
  const semana = Number(sp.get('semana') ?? 0)
  const fEsp = sp.get('espaco') ?? ''
  const set = (k: string, v: string | number) => { const n = new URLSearchParams(sp); if (v === '' || v === 0 || v === 'prof') n.delete(k); else n.set(k, String(v)); setSp(n, { replace: true }) }
  const estreita = useEstreita()
  const { moverTarefa } = useAcoes()
  const [diaSel, setDiaSel] = useState('')
  const arrasto = useRef<{ id: string; de?: string } | null>(null)
  const [alvo, setAlvo] = useState('')

  if (b.carregando) return <Layout titulo="Agenda da equipe"><Carregando /></Layout>
  const hoje = hojeISO()
  const seg = addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), semana * 7)
  const dias = Array.from({ length: 7 }, (_, i) => addDays(seg, i))
  const confs = conflitos(b.tarefas, b.espacos, hoje)
  const confSet = new Set(confs.map((c) => c.pessoa_id + '|' + c.data))
  const podeEditar = tem('gestao')
  const novo = (pre: Pre) => podeEditar && abrir(<TarefaForm pre={pre} />, true)
  const arrastavel = (t: Tarefa) => podeEditar && !estreita && t.status !== 'concluida' && t.status !== 'em_execucao'
  const semData = b.tarefas.filter((t) => t.status !== 'concluida' && (!t.data || (modo === 'prof' && !t.pessoa_id)) && (!fEsp || t.espaco_id === fEsp))

  /** Solta a tarefa na célula: muda o dia (mantendo a duração) e a pessoa ou o espaço */
  function soltar(di: string, alvoP: { pessoa?: string; espaco?: string }) {
    const a = arrasto.current; arrasto.current = null; setAlvo('')
    const t = a && b.tarefas.find((x) => x.id === a.id)
    if (!t) return
    const d: Partial<TarefaInsert> = {}
    if (t.data !== di) {
      d.data = di
      d.data_fim = t.data && t.data_fim ? iso(maisDias(parse(di), differenceInCalendarDays(parse(t.data_fim), parse(t.data)))) : null
    }
    const p = alvoP.pessoa
    if (p && !pessoasDa(t).includes(p)) {
      if (a.de && a.de !== t.pessoa_id && t.equipe.includes(a.de)) d.equipe = t.equipe.map((x) => (x === a.de ? p : x))
      else d.pessoa_id = p
    } else if (p && a.de && a.de !== p && t.equipe.includes(p) && t.pessoa_id === a.de) {
      // arrastou o responsável para a linha de um ajudante: trocam de lugar
      d.pessoa_id = p; d.equipe = t.equipe.map((x) => (x === p ? a.de! : x))
    }
    if (alvoP.espaco && alvoP.espaco !== t.espaco_id) d.espaco_id = alvoP.espaco
    if (Object.keys(d).length) moverTarefa(t.id, d).catch(() => {})
  }
  const alvoDe = (k: string, di: string, alvoP: { pessoa?: string; espaco?: string }) => podeEditar && !estreita ? {
    onDragOver: (e: React.DragEvent) => { if (!arrasto.current) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (alvo !== k) setAlvo(k) },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); soltar(di, alvoP) },
  } : {}

  const cultosDoDia = (d: string) => [...new Set(b.espacos.filter((e) => cultosEm(b.cultos, b.eventos, e.id, d).length).map((e) => e.curto))]
  const chip = (t: Tarefa, pid?: string) => {
    const e = b.esp(t.espaco_id)
    const quem = primeiroNome(b.pessoa(t.pessoa_id)?.nome) + (t.equipe.length ? ` +${t.equipe.length}` : '')
    return (
      <button key={t.id} className={`chip ${t.status === 'concluida' ? 'done' : ''} ${t.status === 'aguardando_material' ? 'wait' : ''} ${arrastavel(t) ? 'drag' : ''}`} style={{ '--c': e?.cor } as React.CSSProperties}
        draggable={arrastavel(t)}
        onDragStart={(ev) => { arrasto.current = { id: t.id, de: pid }; ev.dataTransfer.setData('text/plain', t.id); ev.dataTransfer.effectAllowed = 'move' }}
        onDragEnd={() => { arrasto.current = null; setAlvo('') }}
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
        {!estreita && <div className="seg">
          <button className={modo === 'prof' ? 'on' : ''} onClick={() => set('modo', 'prof')}>Por profissional</button>
          <button className={modo === 'esp' ? 'on' : ''} onClick={() => set('modo', 'esp')}>Por espaço</button>
        </div>}
        <div className="row">
          <button className="btn sm" onClick={() => set('semana', semana - 1)} aria-label="Semana anterior"><ChevronLeft size={15} /></button>
          <button className="btn sm" onClick={() => set('semana', 0)}>Esta semana</button>
          <button className="btn sm" onClick={() => set('semana', semana + 1)} aria-label="Próxima semana"><ChevronRight size={15} /></button>
          <span className="small muted">{ddmm(dias[0])} a {ddmm(dias[6])}</span>
        </div>
        <select className="f" value={fEsp} onChange={(e) => set('espaco', e.target.value)}><option value="">Todos os espaços</option>{b.espacos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
        <div className="spacer" />
        {!estreita && <div className="legend">{b.espacos.map((e) => <span key={e.id} className="esp" style={{ '--c': e.cor } as React.CSSProperties}>{e.curto}</span>)}</div>}
      </div>
      {confs.length > 0 && (
        <div className="alert red" style={{ marginBottom: 12 }}><AlertTriangle size={17} /><div><b>{confs.length} conflito(s):</b> alguém escalado em endereços diferentes no mesmo dia, ou em dois espaços no mesmo horário. A célula fica em vermelho.{podeEditar && ' Clique na tarefa para remarcar.'}</div></div>
      )}
      {estreita ? <AgendaDia {...{ b, dias, hoje, fEsp, confSet, podeEditar, novo, cultosDoDia, semData }} sel={diaSel} setSel={setDiaSel} /> : <>
      {podeEditar && semData.length > 0 && (
        <div className="card a-agendar">
          <div className="a-agendar-t"><b>A agendar</b><span className="small muted">{semData.length} · arraste para um dia{modo === 'prof' ? ' e um profissional' : ''}</span></div>
          <div className="a-agendar-l">{semData.slice(0, 40).map((t) => chip(t))}</div>
        </div>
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
                    const conf = confSet.has(p.id + '|' + di), rua = !conf && ruaOk(p.id, di), k = p.id + '|' + di
                    return (
                      <div key={di} {...alvoDe(k, di, { pessoa: p.id })} className={`cell ${podeEditar ? 'click' : ''} ${di === hoje ? 'today' : ''} ${conf ? 'conf' : ''} ${rua ? 'rua' : ''} ${alvo === k ? 'over' : ''}`}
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
                  <div key={di} {...alvoDe(e.id + '|' + di, di, { espaco: e.id })} className={`cell ${podeEditar ? 'click' : ''} ${cu.length ? 'culto' : ''} ${di === hoje ? 'today' : ''} ${alvo === e.id + '|' + di ? 'over' : ''}`} onClick={() => novo({ data: di, espaco_id: e.id })}>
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
        {podeEditar && 'Clique numa célula vazia para criar uma tarefa já com profissional e data. Arraste uma tarefa para outro dia ou outra pessoa para remarcar. '}
        Borda tracejada = aguardando material. Contorno tracejado = dois espaços da mesma rua no mesmo dia, em horários diferentes (permitido). Em "Por espaço", a hachura marca horário de culto.
      </p>
      </>}
    </Layout>
  )
}

const Grupo = ({ nome, children }: { nome: string; children: React.ReactNode }) => <><div className="grp">{nome}</div>{children}</>
const Linha = ({ children }: { children: React.ReactNode }) => <>{children}</>

type Base = ReturnType<typeof useBase>
/** Celular: um dia por vez, tarefas agrupadas por espaço */
function AgendaDia({ b, dias, hoje, fEsp, confSet, podeEditar, novo, cultosDoDia, semData, sel, setSel }: {
  b: Base; dias: Date[]; hoje: string; fEsp: string; confSet: Set<string>; podeEditar: boolean
  novo: (p: Pre) => unknown; cultosDoDia: (d: string) => string[]; semData: Tarefa[]; sel: string; setSel: (d: string) => void
}) {
  const { abrir } = useUI()
  const isos = dias.map(iso)
  const dia = isos.includes(sel) ? sel : isos.includes(hoje) ? hoje : isos[0]
  const doDia = (d: string) => b.tarefas.filter((t) => noDia(t, d) && (!fEsp || t.espaco_id === fEsp))
  const ts = doDia(dia)
  const cu = cultosDoDia(dia)
  const esps = b.espacos.filter((e) => ts.some((t) => t.espaco_id === e.id))
  const conf = (t: Tarefa) => t.status !== 'concluida' && pessoasDa(t).some((p) => confSet.has(p + '|' + dia))
  const dt = parse(dia)
  return (
    <>
      <div className="dias" role="tablist" aria-label="Dia da semana">
        {dias.map((d, i) => {
          const di = isos[i], n = doDia(di).filter((t) => t.status !== 'concluida').length
          return (
            <button key={di} role="tab" aria-selected={di === dia} className={`dia ${di === dia ? 'on' : ''} ${di === hoje ? 'hoje' : ''}`} onClick={() => setSel(di)}>
              <small>{DOW[d.getDay()]}</small><b>{d.getDate()}</b><i aria-label={n + ' tarefa(s)'}>{n ? (n > 9 ? '9+' : n) : ''}</i>
            </button>
          )
        })}
      </div>
      <div className="dia-cab">
        <div><b>{DIAS[dt.getDay()]}, {ddmm(dt)}</b>{dia === hoje && <span className="small muted"> · hoje</span>}
          {cu.length > 0 && <div className="small muted">{cu.length === b.espacos.length ? 'Culto em todos os espaços' : 'Culto: ' + cu.join(', ')}</div>}</div>
        {podeEditar && <button className="btn sm pri" onClick={() => novo({ data: dia, espaco_id: fEsp || undefined })}><Plus size={14} />Tarefa</button>}
      </div>
      {!ts.length && <div className="card"><Vazio>Nada marcado neste dia.</Vazio></div>}
      {esps.map((e) => (
        <div key={e.id} className="card dia-esp">
          <div className="dia-esp-t"><span className="esp" style={{ '--c': e.cor } as React.CSSProperties}>{e.curto}</span><small className="muted">{e.bairro}</small></div>
          {ts.filter((t) => t.espaco_id === e.id).map((t) => {
            const ps = pessoasDa(t).map((p) => primeiroNome(b.pessoa(p)?.nome)).filter(Boolean)
            return (
              <button key={t.id} className={`dia-t ${t.status === 'concluida' ? 'done' : ''} ${conf(t) ? 'conf' : ''}`} onClick={() => abrir(<TarefaDetalhe id={t.id} />)}>
                <div className="grow"><b>{t.titulo}</b>
                  <small>{ps.length ? ps.join(', ') : 'sem profissional'} · {periodoTxt(t)}{t.data_fim ? ' · até ' + ddmm(parse(t.data_fim)) : ''}</small></div>
                {conf(t) && <AlertTriangle size={16} className="red-ic" aria-label="Conflito de agenda" />}
                <StTag t={t} />
              </button>
            )
          })}
        </div>
      ))}
      {podeEditar && semData.length > 0 && (
        <details className="card dia-esp">
          <summary><b>A agendar</b> <span className="small muted">({semData.length})</span></summary>
          {semData.slice(0, 40).map((t) => (
            <button key={t.id} className="dia-t" onClick={() => abrir(<TarefaDetalhe id={t.id} />)}>
              <div className="grow"><b>{t.titulo}</b><small>{b.esp(t.espaco_id)?.curto ?? 'sem espaço'}{t.pessoa_id ? ' · ' + primeiroNome(b.pessoa(t.pessoa_id)?.nome) : ''}</small></div>
              <StTag t={t} />
            </button>
          ))}
        </details>
      )}
    </>
  )
}
