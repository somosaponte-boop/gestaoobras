// Lista pública de nomes para a tela de login (só quem tem acesso ao sistema)
import { admin, cors, erro, json } from '../_shared/comum.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { data, error } = await admin()
    .from('pessoas')
    .select('id, nome')
    .eq('ativo', true)
    .neq('vinculo', 'externo')
    .order('nome')
  if (error) return erro('Não foi possível carregar a lista.', 500)
  return json(data)
})
