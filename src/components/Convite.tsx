import { useEffect, useState } from 'react'
import { Copy, Link2, MessageCircle } from 'lucide-react'
import { supabase, msgErro, type Pessoa } from '../lib/supabase'
import { primeiroNome } from '../lib/format'
import { Alerta, MH, useUI } from './ui'

/** Gera o link de convite e oferece enviar pelo WhatsApp de quem está convidando */
export function Convite({ p }: { p: Pessoa }) {
  const { toast } = useUI()
  const [link, setLink] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    supabase.functions.invoke('gerar-convite', { body: { pessoa_id: p.id } }).then(({ data, error }) => {
      if (error || !data?.token) {
        const ctx = (error as { context?: Response } | null)?.context
        if (ctx?.json) ctx.json().then((j: { erro?: string }) => setErro(j.erro ?? 'Não foi possível gerar o convite.')).catch(() => setErro(msgErro(error)))
        else setErro(msgErro(error ?? 'Não foi possível gerar o convite.'))
        return
      }
      setLink(`${location.origin}${import.meta.env.BASE_URL}?convite=${data.token}`)
    })
  }, [p.id])

  const tel = (p.whatsapp ?? '').replace(/\D/g, '')
  const msg = link && `Olá, ${primeiroNome(p.nome)}! Este é o seu acesso ao sistema de obras da Ponte. Toque no link para entrar (vale uma vez, por 24 horas):\n${link}\n\nDepois, adicione à tela de início do celular para abrir como um app.`

  return (
    <>
      <MH titulo={`Convidar ${primeiroNome(p.nome)}`} sub="Link de acesso sem código" />
      <div className="mb">
        {erro && <Alerta tipo="red">{erro}</Alerta>}
        {!link && !erro && <div className="row muted"><span className="spin" />Gerando link…</div>}
        {link && <>
          <div className="row" style={{ background: 'var(--surface-2)', borderRadius: 10, padding: '10px 12px' }}>
            <Link2 size={16} color="var(--brand)" /><span className="grow ellipsis small">{link}</span>
          </div>
          <Alerta tipo="brand">A pessoa toca no link e já entra, sem digitar nada. O link <b>vale uma vez</b> e <b>expira em 24 horas</b>. Gerar um novo cancela o anterior.</Alerta>
          {!tel && <Alerta tipo="amber">{p.nome} não tem WhatsApp cadastrado. Copie o link e envie por onde preferir, ou cadastre o número em Equipe.</Alerta>}
        </>}
      </div>
      {link && (
        <div className="mf">
          <button className="btn" onClick={() => { navigator.clipboard.writeText(msg!); toast('Mensagem com o link copiada') }}><Copy size={14} />Copiar</button>
          {tel && <a className="btn ok" target="_blank" rel="noreferrer" href={`https://wa.me/55${tel}?text=${encodeURIComponent(msg!)}`}><MessageCircle size={15} />Enviar no WhatsApp</a>}
        </div>
      )}
    </>
  )
}
