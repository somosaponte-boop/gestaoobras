// Confere o código e devolve um token de sessão de uso único.
import { admin, cors, ehUuid, erro, hash, json, sessaoPara } from '../_shared/comum.ts'

const MAX_TENTATIVAS = 5

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { pessoa_id, codigo } = await req.json().catch(() => ({}))
  if (!ehUuid(pessoa_id) || typeof codigo !== 'string' || !/^\d{6}$/.test(codigo)) {
    return erro('Digite os 6 números do código.')
  }

  const db = admin()
  const { data: reg } = await db.from('codigos_login').select('*').eq('pessoa_id', pessoa_id).maybeSingle()
  if (!reg) return erro('Peça um novo código.')
  if (new Date(reg.expira_em) < new Date()) return erro('Código expirado. Peça um novo.')
  if (reg.tentativas >= MAX_TENTATIVAS) return erro('Muitas tentativas. Peça um novo código.', 429)

  if (reg.codigo_hash !== (await hash(pessoa_id, codigo))) {
    await db.from('codigos_login').update({ tentativas: reg.tentativas + 1 }).eq('pessoa_id', pessoa_id)
    const restam = MAX_TENTATIVAS - reg.tentativas - 1
    return erro(restam > 0 ? `Código incorreto. Restam ${restam} tentativas.` : 'Muitas tentativas. Peça um novo código.')
  }

  await db.from('codigos_login').delete().eq('pessoa_id', pessoa_id)

  const r = await sessaoPara(db, pessoa_id)
  if (r.erro) return erro(r.erro, r.status)
  return json({ token_hash: r.token_hash })
})
