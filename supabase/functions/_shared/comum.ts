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
