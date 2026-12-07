import { useEffect } from 'react'
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { PESSOA_COLS, comContatos, supabase, type Compra, type Culto, type Espaco, type Especialidade, type Evento, type Historico, type Local, type Notificacao, type Pessoa, type Projeto, type Tarefa, type Config, type Plano } from './supabase'

async function tudo<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await p
  if (error) throw error
  return data as T
}

const fixo = { staleTime: 5 * 60_000 }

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
  useQuery({ queryKey: ['tarefas'], queryFn: () => tudo<Tarefa[]>(supabase.from('tarefas').select('*').order('data', { nullsFirst: false }).limit(5000)) })
export const usePlanos = (ativo = true) =>
  useQuery({ queryKey: ['planos'], enabled: ativo, queryFn: () => tudo<Plano[]>(supabase.from('planos_manutencao').select('*').order('proxima')) })
export const useCompras = () =>
  useQuery({ queryKey: ['compras'], queryFn: () => tudo<Compra[]>(supabase.from('compras').select('*').order('created_at', { ascending: false }).limit(5000)) })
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

/** Atualiza a tela sozinha quando alguém mexe em tarefas, compras ou avisos */
export function useTempoReal(ativo: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!ativo) return
    const ch = supabase
      .channel('obras')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tarefas' }, () => recarregar(qc, ['tarefas', 'historico']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'compras' }, () => recarregar(qc, ['compras', 'tarefas', 'historico']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notificacoes' }, () => recarregar(qc, ['notificacoes', 'codigos']))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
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
  }
}
export type Base = ReturnType<typeof useBase>
