// Espelho no navegador das regras do banco, para mostrar conflitos ao vivo.
// O banco continua sendo a palavra final (gatilho tarefas_antes).
import type { Compra, Culto, Espaco, Evento, Pessoa, Tarefa } from './supabase'
import { iso, maisDias, parse, quando } from './format'

export const ESTADOS = {
  a_agendar: 'A agendar',
  aguardando_material: 'Aguardando material',
  agendada: 'Agendada',
  em_execucao: 'Em execução',
  concluida: 'Concluída',
} as const
export const ORDEM_ESTADOS = Object.keys(ESTADOS) as (keyof typeof ESTADOS)[]

export const ESTADOS_COMPRA = {
  solicitada: 'Solicitada',
  conselho: 'Aguardando conselho',
  aprovada: 'Aprovada',
  comprada: 'Comprada · a caminho',
  recebida: 'Chegou',
  entregue: 'Entregue',
  recusada: 'Recusada',
} as const
export const ORDEM_COMPRA = ['solicitada', 'conselho', 'aprovada', 'comprada', 'recebida', 'entregue'] as const
export const COMPRA_ABERTA = ['solicitada', 'conselho', 'aprovada', 'comprada']

export const PERIODOS = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite', integral: 'Dia todo', horario: 'Especificar horário' } as const
export const PRIORIDADES = { alta: 'Urgente', media: 'Normal', baixa: 'Baixa' } as const
export const VINCULOS = { interno: 'Equipe da igreja', prestador: 'Prestador com acesso', externo: 'Prestador sem acesso' } as const
export const PAPEIS = { gestao: 'Gestão', financeiro: 'Financeiro', secretaria: 'Secretaria', profissional: 'Profissional' } as const
export const GRUPOS_RUA: Record<string, string> = { bv: 'Mesma rua · Boa Viagem', ra: 'Mesma rua · Recife Antigo', cf: 'Casa Forte' }

type ComHorario = { periodo: string; hora_inicio: string | null; hora_fim: string | null }

const min = (s: string | null) => {
  const [h, m] = (s ?? '0:0').split(':').map(Number)
  return h * 60 + m
}
const FAIXAS: Record<string, [number, number]> = { manha: [420, 720], tarde: [720, 1080], noite: [1080, 1380], integral: [420, 1380] }
export const faixa = (x: ComHorario): [number, number] =>
  x.periodo === 'horario' ? [min(x.hora_inicio), min(x.hora_fim)] : FAIXAS[x.periodo] ?? [0, 0]
export const sobrepoe = (a: ComHorario, b: ComHorario) => {
  const [a1, a2] = faixa(a), [b1, b2] = faixa(b)
  return a1 < b2 && b1 < a2
}
export const horarioValido = (x: ComHorario) => x.periodo !== 'horario' || (!!x.hora_inicio && !!x.hora_fim && min(x.hora_fim) > min(x.hora_inicio))

export function periodoTxt(x: ComHorario) {
  if (x.periodo === 'horario') return `${(x.hora_inicio ?? '').slice(0, 5)}–${(x.hora_fim ?? '').slice(0, 5)}`
  return PERIODOS[x.periodo as keyof typeof PERIODOS] ?? x.periodo
}

type ComDatas = { data: string | null; data_fim: string | null }
type ComEquipe = { pessoa_id: string | null; equipe: string[] }

/** Último dia da tarefa (igual ao primeiro quando é de um dia só) */
export const ultimoDia = (t: ComDatas) => t.data_fim ?? t.data
/** A tarefa acontece nesse dia? */
export const noDia = (t: ComDatas, d: string) => !!t.data && t.data <= d && ultimoDia(t)! >= d
/** A tarefa cruza o intervalo [ini, fim]? */
export const cruza = (t: ComDatas, ini: string, fim: string) => !!t.data && t.data <= fim && ultimoDia(t)! >= ini
/** A pessoa está na tarefa (responsável ou ajudante)? */
export const naTarefa = (t: ComEquipe, pid: string | null | undefined) => !!pid && (t.pessoa_id === pid || (t.equipe ?? []).includes(pid))
/** Responsável primeiro, depois ajudantes */
export const pessoasDa = (t: ComEquipe) => (t.pessoa_id ? [t.pessoa_id, ...(t.equipe ?? [])] : [...(t.equipe ?? [])])
/** Dias da tarefa, em ISO */
export function diasDa(t: ComDatas): string[] {
  if (!t.data) return []
  const out: string[] = []
  const fim = ultimoDia(t)!
  for (let d = parse(t.data), i = 0; iso(d) <= fim && i < 62; d = maisDias(d, 1), i++) out.push(iso(d))
  return out
}
/** "Hoje", "qua, 14/01" ou "14/01 a 17/01" */
export function datasTxt(t: ComDatas, relativo = true) {
  if (!t.data) return 'Sem data'
  if (!t.data_fim) return quando(t.data, relativo)
  return `${quando(t.data, false)} a ${quando(t.data_fim, false)}`
}

export type Situacao = { duro: Tarefa[]; rua: Tarefa[]; mesmo: Tarefa[]; base: string | null }

/** Situação de uma pessoa numa data, para um espaço e horário.
 *  duro: outra rua no mesmo dia, ou mesma rua com horário sobreposto (bloqueia)
 *  rua: mesma rua em horário diferente (permitido)
 *  mesmo: mesmo espaço e horário (só aviso)
 *  base: lotação fixa em outro espaço (bloqueia) */
export function situacao(
  tarefas: Tarefa[], espacos: Espaco[], pessoa: Pessoa | undefined,
  data: string | null, slot: ComHorario, espacoId: string | null, ignorar?: string | null, dataFim?: string | null,
): Situacao {
  const r: Situacao = { duro: [], rua: [], mesmo: [], base: null }
  if (!pessoa || !data || !espacoId) return r
  if (pessoa.espaco_fixo && pessoa.espaco_fixo !== espacoId) r.base = pessoa.espaco_fixo
  const grupo = (id: string) => espacos.find((e) => e.id === id)?.grupo_rua
  for (const t of tarefas) {
    if (t.id === ignorar || !naTarefa(t, pessoa.id) || !cruza(t, data, dataFim || data) || t.status === 'concluida') continue
    const ov = sobrepoe(t, slot)
    if (t.espaco_id === espacoId) { if (ov) r.mesmo.push(t) }
    else if (grupo(t.espaco_id) === grupo(espacoId) && !ov) r.rua.push(t)
    else r.duro.push(t)
  }
  return r
}

export type Conflito = { pessoa_id: string; data: string; tarefas: Tarefa[] }

/** Conflitos existentes (a partir de hoje) */
export function conflitos(tarefas: Tarefa[], espacos: Espaco[], hoje: string): Conflito[] {
  const grupo = (id: string) => espacos.find((e) => e.id === id)?.grupo_rua
  const m = new Map<string, Tarefa[]>()
  for (const t of tarefas) {
    if (!t.pessoa_id || !t.data || t.status === 'concluida' || ultimoDia(t)! < hoje) continue
    for (const d of diasDa(t)) {
      if (d < hoje) continue
      for (const pid of pessoasDa(t)) {
        const k = pid + '|' + d
        m.set(k, [...(m.get(k) ?? []), t])
      }
    }
  }
  const out: Conflito[] = []
  for (const [k, ts] of m) {
    const ruins = new Set<Tarefa>()
    for (let i = 0; i < ts.length; i++)
      for (let j = i + 1; j < ts.length; j++) {
        const a = ts[i], b = ts[j]
        if (a.espaco_id !== b.espaco_id && (grupo(a.espaco_id) !== grupo(b.espaco_id) || sobrepoe(a, b))) {
          ruins.add(a); ruins.add(b)
        }
      }
    if (ruins.size) {
      const [pessoa_id, data] = k.split('|')
      out.push({ pessoa_id, data, tarefas: [...ruins] })
    }
  }
  return out.sort((a, b) => a.data.localeCompare(b.data))
}

/** Cultos e eventos que acontecem no espaço nessa data */
export function cultosEm(cultos: Culto[], eventos: Evento[], espacoId: string, data: string) {
  const dow = parse(data).getDay()
  return [
    ...cultos.filter((c) => c.dia_semana === dow && c.espacos.includes(espacoId)).map((c) => ({ nome: c.nome, periodo: c.periodo, hora_inicio: c.hora_inicio, hora_fim: c.hora_fim })),
    ...eventos.filter((e) => e.data === data && e.espacos.includes(espacoId)).map((e) => ({ nome: e.nome, periodo: 'horario', hora_inicio: e.hora_inicio, hora_fim: e.hora_fim })),
  ]
}

export const compraAtrasada = (c: Compra, hoje: string) => c.status === 'comprada' && !!c.previsao && c.previsao < hoje
export const valorCompra = (c: Compra) => Number(c.valor ?? c.valor_estimado ?? 0)
