// A Gestão gera um link que faz a pessoa entrar sem digitar código (uso único, 24 h)
import { admin, cors, ehUuid, erro, json, sha256 } from '../_shared/comum.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const db = admin()
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: u } = await db.auth.getUser(jwt)
  if (!u.user) return erro('Entre no sistema para convidar.', 401)
  const { data: gestor } = await db.from('pessoas').select('id, papeis, ativo').eq('user_id', u.user.id).maybeSingle()
  if (!gestor?.ativo || !gestor.papeis.includes('gestao')) return erro('Só a Gestão pode convidar.', 403)

  const { pessoa_id } = await req.json().catch(() => ({}))
  if (!ehUuid(pessoa_id)) return erro('Pessoa inválida.')
  const { data: p } = await db.from('pessoas').select('id, ativo, vinculo').eq('id', pessoa_id).maybeSingle()
  if (!p?.ativo || p.vinculo === 'externo') return erro('Essa pessoa não tem acesso ao sistema.', 403)

  const bytes = crypto.getRandomValues(new Uint8Array(24))
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const { error } = await db.from('convites').upsert({
    pessoa_id, token_hash: await sha256(token), criado_por: gestor.id,
    expira_em: new Date(Date.now() + 24 * 3600_000).toISOString(), criado_em: new Date().toISOString(),
  })
  if (error) return erro('Não foi possível gerar o convite.', 500)
  return json({ token })
})
