// Chamada pelo banco a cada aviso novo: manda a notificação para os celulares da pessoa
import webpush from 'npm:web-push@3.6.7'
import { admin, erro, json } from '../_shared/comum.ts'

webpush.setVapidDetails(Deno.env.get('VAPID_CONTATO')!, Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!)

Deno.serve(async (req) => {
  if (req.headers.get('x-segredo') !== Deno.env.get('PUSH_SEGREDO')) return erro('Proibido', 403)
  const { notificacao_id } = await req.json().catch(() => ({}))
  const db = admin()
  const { data: n } = await db.from('notificacoes').select('id, pessoa_id, texto, link').eq('id', notificacao_id).maybeSingle()
  if (!n) return json({ enviados: 0 })
  const { data: subs } = await db.from('push_inscricoes').select('*').eq('pessoa_id', n.pessoa_id)
  const payload = JSON.stringify({ titulo: 'Obras · A Ponte', texto: n.texto, link: n.link ?? '/', tag: 'n' + n.id })
  let enviados = 0
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })
      enviados++
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode
      if (st === 404 || st === 410) await db.from('push_inscricoes').delete().eq('id', s.id)   // aparelho desinstalou
    }
  }
  return json({ enviados })
})
