import { createClient } from 'npm:@supabase/supabase-js@2'

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

export const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

export const erro = (mensagem: string, status = 400) => json({ erro: mensagem }, status)

export async function hash(pessoaId: string, codigo: string) {
  const dados = new TextEncoder().encode(`${pessoaId}:${codigo}`)
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', dados))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export const emailDe = (pessoaId: string) => `${pessoaId}@login.gestaoobras.app`

export const ehUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v)

type Db = ReturnType<typeof admin>

/** Cria (se preciso) o usuário de login da pessoa e devolve um token de sessão de uso único */
export async function sessaoPara(db: Db, pessoaId: string): Promise<{ token_hash?: string; erro?: string; status?: number }> {
  const { data: pessoa } = await db.from('pessoas').select('id, nome, user_id, ativo, vinculo').eq('id', pessoaId).maybeSingle()
  if (!pessoa?.ativo || pessoa.vinculo === 'externo') return { erro: 'Pessoa sem acesso ao sistema.', status: 403 }
  const email = emailDe(pessoaId)
  if (!pessoa.user_id) {
    const criado = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { nome: pessoa.nome } })
    let userId = criado.data.user?.id
    if (!userId) {
      const { data } = await db.auth.admin.listUsers({ perPage: 1000 })
      userId = data.users.find((u) => u.email === email)?.id
    }
    if (!userId) return { erro: 'Não foi possível criar o acesso.', status: 500 }
    await db.from('pessoas').update({ user_id: userId }).eq('id', pessoaId)
  }
  const { data: link, error } = await db.auth.admin.generateLink({ type: 'magiclink', email })
  if (error || !link.properties?.hashed_token) return { erro: 'Não foi possível entrar agora.', status: 500 }
  return { token_hash: link.properties.hashed_token }
}

export async function sha256(texto: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
