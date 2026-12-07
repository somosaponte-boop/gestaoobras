// Gera um código de 6 dígitos. Envia pelo WhatsApp quando configurado;
// senão, fica visível para a Gestão repassar.
import { admin, cors, ehUuid, erro, hash, json } from '../_shared/comum.ts'

const VALIDADE_MIN = 10
const ESPERA_SEG = 60
const JANELA_MIN = 10      // freio geral: no máximo MAX_NA_JANELA pessoas pedindo código a cada 10 min
const MAX_NA_JANELA = 20

async function enviarWhatsApp(numero: string, codigo: string) {
  const token = Deno.env.get('WHATSAPP_TOKEN')
  const phoneId = Deno.env.get('WHATSAPP_PHONE_ID')
  const template = Deno.env.get('WHATSAPP_TEMPLATE') ?? 'codigo_acesso'
  if (!token || !phoneId) return false
  const para = '55' + numero.replace(/\D/g, '').replace(/^55/, '')
  const r = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: para,
      type: 'template',
      template: {
        name: template,
        language: { code: 'pt_BR' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: codigo }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] },
        ],
      },
    }),
  })
  return r.ok
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { pessoa_id } = await req.json().catch(() => ({}))
  if (!ehUuid(pessoa_id)) return erro('Escolha seu nome na lista.')

  const db = admin()
  const { data: pessoa } = await db
    .from('pessoas').select('id, nome, whatsapp, ativo, vinculo').eq('id', pessoa_id).maybeSingle()
  if (!pessoa || !pessoa.ativo || pessoa.vinculo === 'externo') return erro('Pessoa sem acesso ao sistema.', 403)

  const { data: config } = await db.from('config').select('whatsapp_ativo').eq('id', 1).single()
  const final = pessoa.whatsapp ? pessoa.whatsapp.replace(/\D/g, '').slice(-4) : null

  const { data: anterior } = await db
    .from('codigos_login').select('enviado_em, expira_em, codigo_visivel, tentativas').eq('pessoa_id', pessoa_id).maybeSingle()
  // Código com a Gestão e ainda válido: não gera outro (o que já foi passado continua valendo) nem avisa de novo
  if (anterior?.codigo_visivel && anterior.tentativas < 5 && new Date(anterior.expira_em) > new Date()) {
    const resta = Math.ceil((new Date(anterior.expira_em).getTime() - Date.now()) / 60_000)
    return json({ canal: 'gestao', final_whatsapp: final, validade_min: resta, repetido: true })
  }
  if (anterior) {
    const passou = (Date.now() - new Date(anterior.enviado_em).getTime()) / 1000
    if (passou < ESPERA_SEG) return erro(`Aguarde ${Math.ceil(ESPERA_SEG - passou)} s para pedir outro código.`, 429)
  }

  // Freio geral: muitos pedidos de pessoas diferentes em pouco tempo indica abuso
  const { count } = await db.from('codigos_login').select('pessoa_id', { count: 'exact', head: true })
    .gt('enviado_em', new Date(Date.now() - JANELA_MIN * 60_000).toISOString())
  if ((count ?? 0) >= MAX_NA_JANELA) return erro('Muitos pedidos de código agora. Tente de novo em alguns minutos.', 429)

  const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0')

  let canal: 'whatsapp' | 'gestao' = 'gestao'
  if (config?.whatsapp_ativo && pessoa.whatsapp) {
    try { if (await enviarWhatsApp(pessoa.whatsapp, codigo)) canal = 'whatsapp' } catch { /* cai no plano B */ }
  }

  const { error } = await db.from('codigos_login').upsert({
    pessoa_id,
    codigo_hash: await hash(pessoa_id, codigo),
    codigo_visivel: canal === 'gestao' ? codigo : null,
    expira_em: new Date(Date.now() + VALIDADE_MIN * 60_000).toISOString(),
    tentativas: 0,
    enviado_em: new Date().toISOString(),
  })
  if (error) return erro('Não foi possível gerar o código.', 500)

  if (canal === 'gestao') {
    const { data: gestores } = await db.from('pessoas').select('id').contains('papeis', ['gestao']).eq('ativo', true).neq('id', pessoa_id)
    // Quem já tem um aviso de código não lido recente não recebe outro: a lista em Equipe mostra todos
    const { data: avisados } = await db.from('notificacoes').select('pessoa_id')
      .in('pessoa_id', (gestores ?? []).map((g) => g.id)).eq('lida', false).like('texto', '%pediu um código de acesso%')
      .gt('created_at', new Date(Date.now() - VALIDADE_MIN * 60_000).toISOString())
    const ja = new Set((avisados ?? []).map((a) => a.pessoa_id))
    const avisar = (gestores ?? []).filter((g) => !ja.has(g.id))
    if (avisar.length) {
      await db.from('notificacoes').insert(
        avisar.map((g) => ({ pessoa_id: g.id, texto: `${pessoa.nome} pediu um código de acesso`, link: '/equipe?codigos=1' })),
      )
    }
  }

  return json({ canal, final_whatsapp: final, validade_min: VALIDADE_MIN })
})
