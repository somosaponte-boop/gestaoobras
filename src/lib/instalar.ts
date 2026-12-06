import { useEffect, useState } from 'react'

/** Pedido de instalação do navegador (Chrome/Android/desktop). Chega cedo, então é guardado aqui. */
type PedidoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let pedido: PedidoInstalar | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())

export function capturarInstalacao() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e as PedidoInstalar; avisar() })
  window.addEventListener('appinstalled', () => { pedido = null; avisar() })
}

export function useInstalar() {
  const [, forcar] = useState(0)
  useEffect(() => {
    const f = () => forcar((n) => n + 1)
    ouvintes.add(f)
    return () => { ouvintes.delete(f) }
  }, [])
  return {
    podeInstalar: !!pedido,
    instalar: async () => {
      if (!pedido) return false
      await pedido.prompt()
      const { outcome } = await pedido.userChoice
      pedido = null; avisar()
      return outcome === 'accepted'
    },
  }
}
