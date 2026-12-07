// Entrada da demonstração: com config.modo_demo ligado, lista as pessoas da demonstração
// e deixa entrar "como" qualquer uma delas, sem código. Com o modo desligado, não faz nada.
import { admin, cors, ehUuid, erro, json, sessaoPara } from '../_shared/comum.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { acao, pessoa_id } = await req.json().catch(() => ({}))
  const db = admin()

  const { data: cfg } = await db.from('config').select('modo_demo').eq('id', 1).maybeSingle()
  if (!cfg?.modo_demo) return json({ demo: false })

  if (acao === 'listar') {
    const { data, error } = await db.from('pessoas')
      .select('id, nome, papeis, especialidade, vinculo, perfil_demo')
      .not('perfil_demo', 'is', null).eq('ativo', true).neq('vinculo', 'externo').order('nome')
    if (error) return erro('Não foi possível carregar agora.', 500)
    return json({ demo: true, pessoas: data })
  }

  if (acao === 'entrar') {
    if (!ehUuid(pessoa_id)) return erro('Escolha uma pessoa.')
    const { data: p } = await db.from('pessoas').select('perfil_demo').eq('id', pessoa_id).maybeSingle()
    if (!p?.perfil_demo) return erro('Pessoa fora da demonstração.', 403)
    const s = await sessaoPara(db, pessoa_id)
    if (s.erro) return erro(s.erro, s.status)
    return json({ token_hash: s.token_hash })
  }

  return erro('Ação desconhecida.')
})
