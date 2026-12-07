import { useEffect } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { PESSOA_COLS, comContatos, supabase, type Compra, type Culto, type Espaco, type Especialidade, type Evento, type Historico, type Local, type Notificacao, type Pessoa, type Projeto, type Tarefa, type Config, type Plano, type ResumoProjeto, type ErroApp } from './supabase'

async function tudo<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await p
  if (error) throw error
  return data as T
}

const fixo = { staleTime: 5 * 60_000 }

/** O banco devolve no máximo 1000 linhas por vez: busca página por página até acabar */
const PAGINA = 1000
export async function paginado<T>(q: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = []
  for (let de = 0; ; de += PAGINA) {
    const pg = await tudo(q(de, de + PAGINA - 1))
    out.push(...pg)
    if (pg.length < PAGINA || de > 200_000) return out
  }
}

/** Janela do que fica na memória: o que está em aberto e o que mexeu nos últimos 90 dias */
export const JANELA_DIAS = 90
const desde = (dias: number) => new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10)
export const filtroTarefas = () => [
  'status.neq.concluida',
  `concluida_em.gte.${desde(JANELA_DIAS)}`,
  'and(valor_servico.not.is.null,servico_pago_em.is.null,cancelada_em.is.null)',   // serviço a pagar
  'and(exige_conferencia.is.true,conferida_em.is.null,cancelada_em.is.null)',      // a conferir
  `and(plano_id.not.is.null,created_at.gte.${desde(400)})`,                        // última de cada preventiva
].join(',')
export const filtroCompras = () => `status.in.(solicitada,conselho,aprovada,comprada,recebida),updated_at.gte.${desde(JANELA_DIAS)}`
const vivo = { staleTime: 5 * 60_000 }  // tarefas e compras se atualizam pelo tempo real

export const useEspacos = () =>
  useQuery({ queryKey: ['espacos'], ...fixo, queryFn: () => tudo<Espaco[]>(supabase.from('espacos').select('*').order('ordem')) })
export const useEspecialidades = () =>
  useQuery({ queryKey: ['especialidades'], ...fixo, queryFn: () => tudo<Especialidade[]>(supabase.from('especialidades').select('*').order('ordem')) })
export const usePessoas = () =>
  useQuery({ queryKey: ['pessoas'], queryFn: async () => comContatos(await tudo(supabase.from('pessoas').select(PESSOA_COLS).order('nome'))) as Promise<Pessoa[]> })
export const useConfig = () =>
  useQuery({ queryKey: ['config'], queryFn: () => tudo<Config>(supabase.from('config').select('*').eq('id', 1).single()) })
export const useLocais = () =>
  useQuery({ queryKey: ['locais'], queryFn: () => tudo<Local[]>(supabase.from('locais_guarda').select('*').eq('ativo', true).order('ordem').order('id')) })
export const useCultos = () =>
  useQuery({ queryKey: ['cultos'], ...fixo, queryFn: () => tudo<Culto[]>(supabase.from('cultos').select('*').order('dia_semana')) })
export const useEventos = () =>
  useQuery({ queryKey: ['eventos'], queryFn: () => tudo<Evento[]>(supabase.from('eventos').select('*').gte('data', new Date(Date.now() - 864e5 * 7).toISOString().slice(0, 10))) })
export const useProjetos = () =>
  useQuery({ queryKey: ['projetos'], queryFn: () => tudo<Projeto[]>(supabase.from('projetos').select('*').order('created_at')) })
export const useTarefas = () =>
  useQuery({ queryKey: ['tarefas'], ...vivo, queryFn: () => paginado<Tarefa>((de, ate) => supabase.from('tarefas').select('*').or(filtroTarefas()).order('id').range(de, ate)) })
export const usePlanos = (ativo = true) =>
  useQuery({ queryKey: ['planos'], enabled: ativo, queryFn: () => tudo<Plano[]>(supabase.from('planos_manutencao').select('*').order('proxima')) })
export const useCompras = () =>
  useQuery({
    queryKey: ['compras'], ...vivo,
    queryFn: async () => (await paginado<Compra>((de, ate) => supabase.from('compras').select('*').or(filtroCompras()).order('id').range(de, ate)))
      .sort((a, c) => c.created_at.localeCompare(a.created_at)),
  })
/** Andamento e gasto de cada projeto, de todo o período (calculado no banco) */
export const useResumoProjetos = () =>
  useQuery({ queryKey: ['tarefas', 'resumo-projetos'], queryFn: () => tudo<ResumoProjeto[]>(supabase.from('resumo_projetos').select('*')) })
/** Todas as tarefas de um projeto (inclusive as antigas) e seus pedidos */
export const useProjetoCompleto = (pid?: string) =>
  useQuery({
    queryKey: ['tarefas', 'projeto', pid], enabled: !!pid,
    queryFn: async () => {
      const ts = await paginado<Tarefa>((de, ate) => supabase.from('tarefas').select('*').eq('projeto_id', pid!).order('id').range(de, ate))
      const cs = await paginado<Compra & { tarefas?: unknown }>((de, ate) => supabase.from('compras').select('*, tarefas!inner(projeto_id)').eq('tarefas.projeto_id', pid!).order('id').range(de, ate))
      return { tarefas: ts, compras: cs.map(({ tarefas: _, ...c }) => c as Compra) }
    },
  })
/** Uma tarefa que pode estar fora da janela (aberta por link, busca ou histórico) e todos os pedidos dela */
export function useTarefaCompleta(b: Base, id?: string) {
  const naJanela = b.tarefa(id)
  const t = useQuery({
    queryKey: ['tarefas', 'uma', id], enabled: !!id && !naJanela && !b.carregando,
    queryFn: () => tudo<Tarefa | null>(supabase.from('tarefas').select('*').eq('id', id!).maybeSingle()),
  })
  const cs = useQuery({
    queryKey: ['compras', 'da', id], enabled: !!id,
    queryFn: () => tudo<Compra[]>(supabase.from('compras').select('*').eq('tarefa_id', id!).order('created_at')),
  })
  return {
    t: naJanela ?? t.data ?? undefined,
    cs: cs.data ?? (id ? b.comprasDa(id) : []),
    carregando: !naJanela && (b.carregando || t.isLoading),
  }
}
/** Tudo que aconteceu num período (relatórios), sem depender da janela de 90 dias */
export const usePeriodo = (de: string, ate: string) =>
  useQuery({
    queryKey: ['tarefas', 'periodo', de, ate],
    queryFn: async () => {
      const fim = new Date(new Date(ate + 'T12:00:00').getTime() + 864e5).toISOString().slice(0, 10)  // até o fim do dia
      const entre = (c: string) => `and(${c}.gte.${de},${c}.lt.${fim})`
      const ts = await paginado<Tarefa>((a, z) => supabase.from('tarefas').select('*')
        .or([entre('concluida_em'), entre('servico_pago_em'), entre('created_at')].join(',')).order('id').range(a, z))
      const cs = await paginado<Compra>((a, z) => supabase.from('compras').select('*').in('status', ['comprada', 'recebida', 'entregue'])
        .or(`${entre('comprado_em')},and(comprado_em.is.null,updated_at.gte.${de},updated_at.lt.${fim})`).order('id').range(a, z))
      // tarefas dos pedidos que ficaram de fora (para saber o espaço)
      const tem = new Set(ts.map((t) => t.id))
      const faltam = [...new Set(cs.map((c) => c.tarefa_id).filter((x): x is string => !!x && !tem.has(x)))]
      for (let i = 0; i < faltam.length; i += 200)
        ts.push(...await tudo<Tarefa[]>(supabase.from('tarefas').select('*').in('id', faltam.slice(i, i + 200))))
      return { tarefas: ts, compras: cs }
    },
  })
/** Concluídas antigas, 100 por vez (a tela de Tarefas pede mais quando precisa) */
export const useConcluidasAntigas = (ativo: boolean) =>
  useInfiniteQuery({
    queryKey: ['tarefas', 'antigas'], enabled: ativo, initialPageParam: 0,
    queryFn: ({ pageParam }) => tudo<Tarefa[]>(supabase.from('tarefas').select('*').eq('status', 'concluida').lt('concluida_em', desde(JANELA_DIAS))
      .order('concluida_em', { ascending: false }).range(pageParam, pageParam + 99)),
    getNextPageParam: (ult, todas) => (ult.length < 100 ? undefined : todas.length * 100),
  })
/** Erros registrados pelo app (só a Gestão vê) */
export const useErros = (ativo: boolean) =>
  useQuery({ queryKey: ['erros'], enabled: ativo, queryFn: () => tudo<ErroApp[]>(supabase.from('erros_app').select('*').order('ultimo', { ascending: false }).limit(200)) })
export const useNotificacoes = (pessoaId?: string) =>
  useQuery({
    queryKey: ['notificacoes', pessoaId], enabled: !!pessoaId,
    queryFn: () => tudo<Notificacao[]>(supabase.from('notificacoes').select('*').eq('pessoa_id', pessoaId!).order('created_at', { ascending: false }).limit(60)),
  })
export const useHistorico = (tarefaId?: string) =>
  useQuery({
    queryKey: ['historico', tarefaId], enabled: !!tarefaId,
    queryFn: () => tudo<Historico[]>(supabase.from('historico').select('*').eq('tarefa_id', tarefaId!).order('created_at')),
  })
export const useCodigosPendentes = (ativo: boolean) =>
  useQuery({
    queryKey: ['codigos'], enabled: ativo, refetchInterval: 15_000,
    queryFn: () => tudo<{ pessoa_id: string; nome: string; whatsapp: string | null; codigo: string; expira_em: string }[]>(supabase.rpc('codigos_pendentes')),
  })

type Mudanca = { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new: Record<string, unknown>; old: Record<string, unknown> }

/** Aplica a mudança que chegou pelo tempo real direto na lista, sem baixar tudo de novo */
export function aplicarMudanca<T extends { id: string }>(l: T[] | undefined, m: Mudanca): T[] | undefined {
  if (!l) return l
  if (m.eventType === 'DELETE') return l.filter((x) => x.id !== m.old.id)
  const n = m.new as T
  const i = l.findIndex((x) => x.id === n.id)
  if (i < 0) return [n, ...l]
  const c = [...l]; c[i] = n
  return c
}

/** Atualiza a tela sozinha quando alguém mexe em tarefas, compras ou avisos.
 *  Só a linha que mudou é aplicada; os detalhes abertos e os resumos são recarregados aos poucos. */
export function useTempoReal(ativo: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!ativo) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const resumos = () => {  // várias mudanças seguidas viram uma recarga só
      clearTimeout(timer)
      timer = setTimeout(() => {
        for (const k of [['tarefas', 'resumo-projetos'], ['tarefas', 'projeto'], ['tarefas', 'periodo'], ['tarefas', 'uma'], ['compras', 'da']])
          qc.invalidateQueries({ queryKey: k })
      }, 1500)
    }
    let conectouAntes = false
    const tid = (m: Mudanca) => (m.new?.tarefa_id ?? m.old?.tarefa_id ?? m.new?.id ?? m.old?.id) as string | undefined
    const ch = supabase
      .channel('obras')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tarefas' }, (m) => {
        qc.setQueryData<Tarefa[]>(['tarefas'], (l) => aplicarMudanca(l, m as unknown as Mudanca))
        qc.invalidateQueries({ queryKey: ['historico', tid(m as unknown as Mudanca)] })
        resumos()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'compras' }, (m) => {
        qc.setQueryData<Compra[]>(['compras'], (l) => aplicarMudanca(l, m as unknown as Mudanca))
        qc.invalidateQueries({ queryKey: ['historico', tid(m as unknown as Mudanca)] })
        resumos()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notificacoes' }, () => recarregar(qc, ['notificacoes', 'codigos']))
      .subscribe((status) => {
        // voltou a conexão depois de cair: o que mudou nesse meio tempo não chegou, então busca de novo
        if (status === 'SUBSCRIBED' && conectouAntes) recarregar(qc, ['tarefas', 'compras', 'notificacoes'])
        if (status === 'SUBSCRIBED') conectouAntes = true
      })
    return () => { clearTimeout(timer); supabase.removeChannel(ch) }
  }, [ativo, qc])
}

export function recarregar(qc: QueryClient, chaves: string[]) {
  for (const k of chaves) qc.invalidateQueries({ queryKey: [k] })
}

/** Dados que quase toda tela usa */
export function useBase() {
  const espacos = useEspacos().data ?? []
  const especialidades = useEspecialidades().data ?? []
  const pessoas = usePessoas().data ?? []
  const projetos = useProjetos().data ?? []
  const t = useTarefas()
  const c = useCompras()
  const resumo = useResumoProjetos().data ?? []
  const cultos = useCultos().data ?? []
  const eventos = useEventos().data ?? []
  const config = useConfig().data
  const locais = useLocais().data ?? []
  const esp = (id?: string | null) => espacos.find((e) => e.id === id)
  const pessoa = (id?: string | null) => pessoas.find((p) => p.id === id)
  const projeto = (id?: string | null) => projetos.find((p) => p.id === id)
  const tarefas = t.data ?? []
  const compras = c.data ?? []
  const tarefa = (id?: string | null) => tarefas.find((x) => x.id === id)
  const especialidade = (id?: string | null) => especialidades.find((e) => e.id === id)?.nome ?? id ?? ''
  const comprasDa = (tid: string) => compras.filter((x) => x.tarefa_id === tid)
  return {
    espacos, especialidades, pessoas, projetos, tarefas, compras, cultos, eventos, config, locais,
    carregando: t.isLoading || c.isLoading || !espacos.length,
    esp, pessoa, projeto, tarefa, especialidade, comprasDa,
    resumo: (pid: string) => resumo.find((r) => r.projeto_id === pid),
  }
}
export type Base = ReturnType<typeof useBase>
