import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const CHAVE = import.meta.env.VITE_VAPID_PUBLIC as string

const paraBytes = (b64: string) => {
  const p = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
export const instalado = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true

export type EstadoPush = 'carregando' | 'sem-suporte' | 'instalar' | 'bloqueado' | 'desligado' | 'ligado'

/** Liga/desliga as notificações deste aparelho */
export function usePush(pessoaId?: string) {
  const [estado, setEstado] = useState<EstadoPush>('carregando')

  useEffect(() => {
    let vivo = true
    ;(async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        // No iPhone, só funciona com o app adicionado à tela de início
        return vivo && setEstado(ehIOS() && !instalado() ? 'instalar' : 'sem-suporte')
      }
      if (Notification.permission === 'denied') return vivo && setEstado('bloqueado')
      const reg = await navigator.serviceWorker.getRegistration()
      const sub = await reg?.pushManager.getSubscription()
      if (vivo) setEstado(sub && Notification.permission === 'granted' ? 'ligado' : 'desligado')
    })()
    return () => { vivo = false }
  }, [pessoaId])

  async function ligar() {
    if (!pessoaId) return
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') { setEstado(perm === 'denied' ? 'bloqueado' : 'desligado'); return }
    const reg = await navigator.serviceWorker.ready
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(CHAVE) }))
    const j = sub.toJSON()
    const { error } = await supabase.rpc('registrar_push', { p_endpoint: sub.endpoint, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth })
    if (error) throw error
    setEstado('ligado')
  }

  async function desligar() {
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (sub) { await supabase.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
    setEstado('desligado')
  }

  return { estado, ligar, desligar }
}

/** Ao sair, este aparelho para de receber os avisos da pessoa */
export async function desligarAoSair() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (sub) { await supabase.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
  } catch { /* sem suporte */ }
}
