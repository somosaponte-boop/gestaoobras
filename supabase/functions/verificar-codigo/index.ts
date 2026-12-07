// Confere o código e devolve um token de sessão de uso único.
// A tentativa é contada no banco antes da comparação (conferir_codigo), então pedidos em paralelo não furam o limite.
import { admin, cors, ehUuid, erro, hash, json, sessaoPara } from '../_shared/comum.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { pessoa_id, codigo } = await req.json().catch(() => ({}))
  if (!ehUuid(pessoa_id) || typeof codigo !== 'string' || !/^\d{6}$/.test(codigo)) {
    return erro('Digite os 6 números do código.')
  }

  const db = admin()
  const { data: r, error } = await db.rpc('conferir_codigo', { p_pessoa: pessoa_id, p_hash: await hash(pessoa_id, codigo) })
  if (error) return erro('Não foi possível conferir agora. Tente de novo.', 500)
  if (r === 'sem_codigo') return erro('Peça um novo código.')
  if (r === 'expirado') return erro('Código expirado. Peça um novo.')
  if (r === 'bloqueado') return erro('Muitas tentativas. Peça um novo código.', 429)
  if (typeof r === 'string' && r.startsWith('errado:')) {
    const restam = Number(r.slice(7))
    return erro(restam > 0 ? `Código incorreto. Restam ${restam} tentativas.` : 'Muitas tentativas. Peça um novo código.')
  }
  if (r !== 'ok') return erro('Não foi possível conferir agora. Tente de novo.', 500)

  const s = await sessaoPara(db, pessoa_id)
  if (s.erro) return erro(s.erro, s.status)
  return json({ token_hash: s.token_hash })
})
