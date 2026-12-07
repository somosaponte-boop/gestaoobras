// Busca de nomes para a tela de login: só devolve quem bate com o que foi digitado (mín. 3 letras),
// para a lista completa da equipe não ficar exposta a qualquer visitante.
import { admin, cors, erro, json } from '../_shared/comum.ts'

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { q } = await req.json().catch(() => ({}))
  const termos = typeof q === 'string' ? norm(q).split(/\s+/).filter(Boolean) : []
  if (termos.join('').length < 3) return erro('Digite pelo menos 3 letras do seu nome.')

  const { data, error } = await admin()
    .from('pessoas').select('id, nome').eq('ativo', true).neq('vinculo', 'externo').order('nome')
  if (error) return erro('Não foi possível buscar agora.', 500)

  // Cada palavra digitada precisa ser o começo de alguma palavra do nome
  const achados = (data ?? []).filter((p) => {
    const palavras = norm(p.nome).split(/\s+/)
    return termos.every((t) => palavras.some((w) => w.startsWith(t)))
  })
  return json(achados.slice(0, 8))
})
