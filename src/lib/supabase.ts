import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient<Database>(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'obras-ponte-auth' },
})

type Tab = Database['public']['Tables']
export type Espaco = Tab['espacos']['Row']
export type Especialidade = Tab['especialidades']['Row']
export type Pessoa = Tab['pessoas']['Row']
export type Config = Tab['config']['Row']
export type Local = Tab['locais_guarda']['Row']
export type Culto = Tab['cultos']['Row']
export type Evento = Tab['eventos']['Row']
export type Projeto = Tab['projetos']['Row']
export type Tarefa = Tab['tarefas']['Row']
export type Compra = Tab['compras']['Row']
export type Historico = Tab['historico']['Row']
export type Anexo = Tab['anexos']['Row']
export type Notificacao = Tab['notificacoes']['Row']
export type TarefaInsert = Tab['tarefas']['Insert']
export type CompraUpdate = Tab['compras']['Update']

/** Chama uma Edge Function pública (login) e devolve o JSON ou lança a mensagem de erro em português */
export async function funcao<T>(nome: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`${url}/functions/v1/${nome}`, {
    method: corpo ? 'POST' : 'GET',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.erro ?? 'Falha de conexão. Tente de novo.')
  return j as T
}

/** Traduz erros do banco para mensagens de tela */
export function msgErro(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e)
  if (m.startsWith('CONFLITO_AGENDA:')) return 'Conflito de agenda: ' + m.slice(16).trim()
  if (/row-level security/i.test(m)) return 'Você não tem permissão para isso.'
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão. Tente de novo.'
  return m
}
