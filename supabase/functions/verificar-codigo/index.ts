// Confere o código e devolve um token de sessão de uso único.
import { admin, cors, ehUuid, emailDe, erro, hash, json } from '../_shared/comum.ts'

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

  const { data: pessoa } = await db.from('pessoas').select('id, nome, user_id, ativo, vinculo').eq('id', pessoa_id).single()
  if (!pessoa?.ativo || pessoa.vinculo === 'externo') return erro('Pessoa sem acesso ao sistema.', 403)

  const email = emailDe(pessoa_id)
  if (!pessoa.user_id) {
    let userId: string | undefined
    const criado = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { nome: pessoa.nome } })
    userId = criado.data.user?.id
    if (!userId) {
      // Já existe (login anterior interrompido): procura pelo e-mail
      const { data } = await db.auth.admin.listUsers({ perPage: 1000 })
      userId = data.users.find((u) => u.email === email)?.id
    }
    if (!userId) return erro('Não foi possível criar o acesso.', 500)
    await db.from('pessoas').update({ user_id: userId }).eq('id', pessoa_id)
  }

  const { data: link, error } = await db.auth.admin.generateLink({ type: 'magiclink', email })
  if (error || !link.properties?.hashed_token) return erro('Não foi possível entrar agora.', 500)
  return json({ token_hash: link.properties.hashed_token })
})
