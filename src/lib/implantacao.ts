import { useBase, type Base } from './dados'
import { hojeISO } from './format'

/** Passos marcados à mão: { passo: { em, por } } em config.implantacao (na demonstração, só neste aparelho) */
export type Marcas = Record<string, { em: string; por: string }>
export const CHAVE_DEMO = 'obras-implantacao-demo'

/** Passos que a pessoa marca à mão, na ordem da tela */
export const MANUAIS = ['regra', 'reuniao', 'convite', 'fora', 'aviso'] as const
/** Passos que o sistema confere sozinho */
export const AUTOMATICOS = ['espacos', 'equipe', 'andamento', 'demo', 'gestao-entrou', 'agenda', 'campo-entrou', 'concluiu', 'compra', 'recebimento'] as const
export type PassoAuto = (typeof AUTOMATICOS)[number]

export const somaDias = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }

export function lerMarcas(b: Base): Marcas {
  if (b.config?.modo_demo) {
    try { return JSON.parse(localStorage.getItem(CHAVE_DEMO) ?? '{}') } catch { return {} }
  }
  const v = b.config?.implantacao
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as unknown as Marcas) : {}
}

/** Números que a tela mostra e o que cada passo automático conclui */
export function calcular(b: Base) {
  const demo = !!b.config?.modo_demo
  const hoje = hojeISO()
  const pessoas = b.pessoas.filter((p) => p.ativo && !p.demo)
  const gestao = pessoas.filter((p) => p.papeis.includes('gestao'))
  const campo = pessoas.filter((p) => p.papeis.includes('profissional'))
  const faltaGestao = gestao.filter((p) => !p.onboarding_em)
  const faltaCampo = campo.filter((p) => !p.onboarding_em)
  const tarefas = b.tarefas.filter((t) => !t.cancelada_em)
  const semana = tarefas.filter((t) => t.data && t.pessoa_id && t.data >= hoje && t.data <= somaDias(hoje, 7))
  const concluidas = tarefas.filter((t) => t.status === 'concluida')
  const compradas = b.compras.filter((c) => ['comprada', 'recebida', 'entregue'].includes(c.status))
  const recebidas = b.compras.filter((c) => ['recebida', 'entregue'].includes(c.status))
  const paradas = tarefas.filter((t) => t.status === 'concluida' && t.exige_conferencia && !t.conferida_em && t.concluida_em && t.concluida_em.slice(0, 10) < somaDias(hoje, -2))
  // Com a demonstração ligada os dados são fictícios: nada conta sozinho, exceto desligá-la
  const ok = (v: boolean) => !demo && v
  const auto: Record<PassoAuto, boolean> = {
    espacos: ok(b.espacos.length > 0),
    equipe: ok(campo.length > 0 && gestao.length > 0),
    andamento: ok(tarefas.length > 0),
    demo: !demo,
    'gestao-entrou': ok(gestao.length > 0 && !faltaGestao.length),
    agenda: ok(semana.length > 0),
    'campo-entrou': ok(campo.length > 0 && !faltaCampo.length),
    concluiu: ok(concluidas.length > 0),
    compra: ok(compradas.length > 0),
    recebimento: ok(recebidas.length > 0),
  }
  return { demo, hoje, pessoas, gestao, campo, faltaGestao, faltaCampo, tarefas, semana, concluidas, compradas, recebidas, paradas, auto }
}

/** Quantos passos já foram feitos, para o menu e o Painel */
export function useImplantacao() {
  const b = useBase()
  const marcas = lerMarcas(b)
  const { auto } = calcular(b)
  const total = MANUAIS.length + AUTOMATICOS.length
  const feitos = MANUAIS.filter((id) => marcas[id]).length + AUTOMATICOS.filter((id) => auto[id]).length
  return { total, feitos, carregando: b.carregando || !b.config }
}
