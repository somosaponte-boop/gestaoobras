import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export const hojeISO = () => format(new Date(), 'yyyy-MM-dd')
export const iso = (d: Date) => format(d, 'yyyy-MM-dd')
export const parse = (s: string) => parseISO(s)
export const maisDias = (d: Date, n: number) => addDays(d, n)
export const DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export const ddmm = (d: Date) => format(d, 'dd/MM')

/** "Hoje", "Amanhã", "Ontem" ou "qua, 14/01" */
export function quando(s: string | null | undefined, relativo = true) {
  if (!s) return 'Sem data'
  const d = parseISO(s)
  const diff = differenceInCalendarDays(d, startOfDay(new Date()))
  if (relativo) {
    if (diff === 0) return 'Hoje'
    if (diff === 1) return 'Amanhã'
    if (diff === -1) return 'Ontem'
  }
  return `${DOW[d.getDay()]}, ${ddmm(d)}`
}

export const hojeExtenso = () => format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR })

/** "há 5 min", "ontem, 14:20" */
export function haQuanto(ts: string) {
  const d = new Date(ts)
  const min = Math.round((Date.now() - d.getTime()) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const dias = differenceInCalendarDays(new Date(), d)
  if (dias === 0) return `hoje, ${format(d, 'HH:mm')}`
  if (dias === 1) return `ontem, ${format(d, 'HH:mm')}`
  return format(d, "dd/MM, HH:mm")
}

export const dinheiro = (n: number | null | undefined, centavos = false) =>
  (n ?? 0).toLocaleString('pt-BR', {
    style: 'currency', currency: 'BRL',
    minimumFractionDigits: centavos ? 2 : 0, maximumFractionDigits: centavos ? 2 : 0,
  })

export const primeiroNome = (nome?: string | null) => (nome ?? '').split(' ')[0]
export const iniciais = (nome?: string | null) =>
  (nome ?? '?').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export function telefone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`
}
