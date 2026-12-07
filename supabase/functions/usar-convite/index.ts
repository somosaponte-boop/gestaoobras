// Troca o link de convite por uma sessão (o link deixa de valer)
import { admin, cors, erro, json, sessaoPara, sha256 } from '../_shared/comum.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { token } = await req.json().catch(() => ({}))
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return erro('Link de convite inválido.')
  const db = admin()
  // Apaga e lê numa operação só: dois toques ao mesmo tempo no link não geram duas sessões
  const { data: c } = await db.from('convites').delete().eq('token_hash', await sha256(token)).select().maybeSingle()
  if (!c) return erro('Este link já foi usado ou não existe. Peça um novo à Gestão.')
  if (new Date(c.expira_em) < new Date()) return erro('Este link expirou. Peça um novo à Gestão.')
  const r = await sessaoPara(db, c.pessoa_id)
  if (r.erro) return erro(r.erro, r.status)
  return json({ token_hash: r.token_hash })
})
