import { useState } from 'react'
import { BellRing, BellOff, Share, X } from 'lucide-react'
import { useAuth } from '../auth'
import { usePush } from '../lib/push'
import { msgErro } from '../lib/supabase'
import { BotaoAcao, useUI } from './ui'

const DISPENSADO = 'obras-ponte-push-dispensado'

/** Convite para ligar as notificações deste aparelho.
 *  compacto: some se já estiver ligado; dispensavel: mostra um "x" que esconde o convite */
export function AvisosCelular({ compacto, dispensavel }: { compacto?: boolean; dispensavel?: boolean }) {
  const { eu } = useAuth()
  const { toast } = useUI()
  const { estado, ligar, desligar } = usePush(eu?.id)
  const [fora, setFora] = useState(() => dispensavel && localStorage.getItem(DISPENSADO) === '1')
  if (fora || estado === 'carregando') return null

  if (estado === 'ligado') {
    if (compacto) return null
    return (
      <div className="row small muted" style={{ marginBottom: 8 }}>
        <BellRing size={14} color="var(--ok)" />Notificações ligadas neste aparelho
        <span className="spacer" />
        <BotaoAcao className="btn sm ghost" acao={desligar}>Desligar</BotaoAcao>
      </div>
    )
  }

  const fechar = dispensavel && (
    <button className="btn sm ghost" style={{ marginLeft: 'auto', alignSelf: 'flex-start', padding: 4 }} aria-label="Agora não"
      onClick={() => { localStorage.setItem(DISPENSADO, '1'); setFora(true) }}><X size={15} /></button>
  )

  if (estado === 'sem-suporte') return (
    <div className="alert amber" style={{ marginBottom: 8 }}>
      <BellOff size={17} />
      <div>Este navegador não recebe avisos. Abra o sistema no <b>Chrome</b> (Android) ou no <b>Safari</b> (iPhone), fora do WhatsApp, para ativar.</div>
      {fechar}
    </div>
  )

  if (estado === 'instalar') return (
    <div className="alert brand" style={{ marginBottom: 8 }}>
      <Share size={17} />
      <div>Para receber avisos no iPhone, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>. Abra o app pelo ícone novo e ative os avisos aqui.</div>
      {fechar}
    </div>
  )

  if (estado === 'bloqueado') return compacto ? null : (
    <div className="alert amber" style={{ marginBottom: 8 }}>
      <BellOff size={17} />
      <div>As notificações estão bloqueadas para este site. Libere nas configurações do navegador (cadeado ao lado do endereço) e recarregue a página.</div>
    </div>
  )

  return (
    <div className="alert brand" style={{ marginBottom: 8, alignItems: 'center' }}>
      <BellRing size={17} />
      <div className="grow"><b>Receber avisos no celular</b><br />Tarefas, material que chegou e pedidos de acesso, mesmo com o app fechado.</div>
      <BotaoAcao className="btn sm pri" acao={async () => { try { await ligar(); toast('Notificações ligadas') } catch (e) { toast(msgErro(e), true) } }}>Ativar</BotaoAcao>
      {fechar}
    </div>
  )
}
