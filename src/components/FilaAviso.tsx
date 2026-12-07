import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CloudOff, RefreshCw } from 'lucide-react'
import { processarFila, useFila } from '../lib/fila'
import { recarregar } from '../lib/dados'
import { useUI } from './ui'

/** Envia a fila quando a internet volta (e a cada 20 s enquanto houver algo guardado). Montar uma vez, no App. */
export function useEnvioDaFila(ativo: boolean) {
  const qc = useQueryClient()
  const { toast } = useUI()
  const n = useFila()
  useEffect(() => {
    if (!ativo) return
    const enviar = async () => {
      const r = await processarFila()
      if (r.enviados) { recarregar(qc, ['tarefas', 'historico', 'anexos', 'notificacoes']); toast(r.enviados === 1 ? 'Enviado o que estava guardado sem sinal' : `${r.enviados} ações guardadas sem sinal foram enviadas`) }
      for (const m of r.recusados) toast('Não foi possível enviar: ' + m, true)
    }
    enviar()
    window.addEventListener('online', enviar)
    const t = n ? setInterval(enviar, 20_000) : undefined
    return () => { window.removeEventListener('online', enviar); if (t) clearInterval(t) }
  }, [ativo, n > 0]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Faixa "sem sinal" com o que está esperando envio */
export function FilaAviso() {
  const n = useFila()
  const [online, setOnline] = useState(navigator.onLine)
  const [enviando, setEnviando] = useState(false)
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  if (online && !n) return null
  return (
    <div className="fila-aviso" role="status">
      <CloudOff size={16} />
      <span className="grow">
        {!online ? <b>Sem internet. </b> : null}
        {n ? `${n} ${n === 1 ? 'ação guardada' : 'ações guardadas'} no aparelho, ${online ? 'esperando envio' : 'enviadas quando o sinal voltar'}.` : 'O que você fizer fica guardado e é enviado quando o sinal voltar.'}
      </span>
      {online && n > 0 && (
        <button className="btn sm" disabled={enviando} onClick={async () => { setEnviando(true); try { await processarFila() } finally { setEnviando(false) } }}>
          <RefreshCw size={13} />Enviar agora
        </button>
      )}
    </div>
  )
}
