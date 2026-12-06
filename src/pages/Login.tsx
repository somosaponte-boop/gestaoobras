import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, MessageCircle, Search, ShieldCheck } from 'lucide-react'
import { funcao, supabase } from '../lib/supabase'
import { iniciais } from '../lib/format'
import { Alerta } from '../components/ui'

type P = { id: string; nome: string }
type Envio = { canal: 'whatsapp' | 'gestao'; final_whatsapp: string | null; validade_min: number }

const ESPACOS = [
  ['Ponte Boa Viagem', '#2f6fed'], ['O Pátio', '#8b5cf6'], ['Portal BV', '#e0457b'],
  ['Ponte Recife Antigo', '#e08a1e'], ['Portal RA', '#0e9bb5'], ['Ponte Casa Forte', '#1f9d6b'],
]
const LEMBRAR = 'obras-ponte-ultimo'

export default function Login() {
  const [pessoas, setPessoas] = useState<P[] | null>(null)
  const [busca, setBusca] = useState('')
  const [quem, setQuem] = useState<P | null>(() => {
    try { return JSON.parse(localStorage.getItem(LEMBRAR) ?? 'null') } catch { return null }
  })
  const [envio, setEnvio] = useState<Envio | null>(null)
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const [convite, setConvite] = useState(() => new URLSearchParams(location.search).get('convite'))

  useEffect(() => { funcao<P[]>('listar-pessoas').then(setPessoas).catch((e) => setErro(e.message)) }, [])

  // Entrada pelo link de convite: troca o link por uma sessão e tira o token da barra de endereço
  useEffect(() => {
    if (!convite) return
    const url = new URL(location.href); url.searchParams.delete('convite'); history.replaceState(null, '', url)
    funcao<{ token_hash: string }>('usar-convite', { token: convite })
      .then(({ token_hash }) => supabase.auth.verifyOtp({ token_hash, type: 'email' }))
      .then((r) => { if (r.error) throw new Error('Não foi possível entrar. Peça um novo link à Gestão.') })
      .catch((e) => { setErro((e as Error).message); setConvite(null) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const lista = useMemo(() => {
    const n = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    return (pessoas ?? []).filter((p) => n(p.nome).includes(n(busca)))
  }, [pessoas, busca])

  async function pedir() {
    if (!quem) return
    setErro(''); setOcupado(true)
    try {
      setEnvio(await funcao<Envio>('solicitar-codigo', { pessoa_id: quem.id }))
      localStorage.setItem(LEMBRAR, JSON.stringify(quem))
    } catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  async function entrar(c = codigo) {
    if (!quem || c.length !== 6) return
    setErro(''); setOcupado(true)
    try {
      const { token_hash } = await funcao<{ token_hash: string }>('verificar-codigo', { pessoa_id: quem.id, codigo: c })
      const { error } = await supabase.auth.verifyOtp({ token_hash, type: 'email' })
      if (error) throw new Error('Não foi possível entrar. Peça um novo código.')
    } catch (e) { setErro((e as Error).message); setCodigo('') } finally { setOcupado(false) }
  }

  return (
    <div className="login">
      <div className="arte">
        <img src={import.meta.env.BASE_URL + 'ponte-h-white.svg'} alt="A Ponte" style={{ height: 30, width: 'auto', position: 'relative', zIndex: 1, alignSelf: 'flex-start', filter: 'brightness(0) invert(1)' }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h1>Obras e manutenção, num lugar só.</h1>
          <p>Agenda da equipe sem conflitos, pedidos de material do pedido até a chegada, e cada espaço em dia.</p>
        </div>
        <div className="espacos">{ESPACOS.map(([n, c]) => <span key={n}><i style={{ '--c': c } as React.CSSProperties} />{n}</span>)}</div>
      </div>

      <div className="form">
        {convite ? (
          <div style={{ alignItems: 'center', textAlign: 'center' }}>
            <div className="spin" style={{ width: 28, height: 28 }} />
            <h2>Entrando…</h2>
            <p className="muted" style={{ margin: 0 }}>Validando seu link de acesso.</p>
          </div>
        ) : !envio ? (
          <div>
            <div>
              <h2>Entrar</h2>
              <p className="muted" style={{ margin: '4px 0 0' }}>Sem senha: escolha seu nome e receba um código.</p>
            </div>
            {quem && !busca ? (
              <div className="card pad row" style={{ gap: 12 }}>
                <div className="avatar">{iniciais(quem.nome)}</div>
                <div className="grow"><b>{quem.nome}</b><div className="small muted">É você?</div></div>
                <button className="btn sm ghost" onClick={() => { setQuem(null); localStorage.removeItem(LEMBRAR) }}>Trocar</button>
              </div>
            ) : (
              <>
                <div className="fld">
                  <label>Quem é você?</label>
                  <div style={{ position: 'relative' }}>
                    <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--faint)' }} />
                    <input className="f" style={{ width: '100%', paddingLeft: 36, fontWeight: 500, padding: '10px 12px 10px 36px' }} autoFocus
                      placeholder="Digite seu nome" value={busca} onChange={(e) => setBusca(e.target.value)} />
                  </div>
                </div>
                <div className="busca-nomes">
                  {pessoas === null && <div className="empty">Carregando…</div>}
                  {pessoas?.length === 0 && <div className="empty">Ninguém cadastrado ainda.</div>}
                  {lista.map((p) => (
                    <button key={p.id} className={quem?.id === p.id ? 'sel' : ''} onClick={() => { setQuem(p); setBusca('') }}>
                      <span className="avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{iniciais(p.nome)}</span>{p.nome}
                    </button>
                  ))}
                </div>
              </>
            )}
            {erro && <Alerta tipo="red">{erro}</Alerta>}
            <button className="btn pri lg block" disabled={!quem || ocupado} onClick={pedir}>
              <MessageCircle size={18} />{ocupado ? 'Enviando…' : 'Receber código'}
            </button>
            <p className="small faint" style={{ margin: 0 }}>Seu nome não aparece? Peça à Gestão para cadastrar você.</p>
          </div>
        ) : (
          <div>
            <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { setEnvio(null); setCodigo(''); setErro('') }}><ArrowLeft size={15} />Voltar</button>
            <div>
              <h2>Digite o código</h2>
              <p className="muted" style={{ margin: '4px 0 0' }}>Olá, {quem?.nome.split(' ')[0]}.</p>
            </div>
            {envio.canal === 'whatsapp'
              ? <Alerta tipo="green" icone={<MessageCircle size={17} />}>Enviamos um código de 6 números para o seu WhatsApp{envio.final_whatsapp ? <>, terminado em <b>{envio.final_whatsapp}</b></> : ''}.</Alerta>
              : <Alerta tipo="brand" icone={<ShieldCheck size={17} />}>A Gestão recebeu seu pedido e vai te passar o código de 6 números. Ele vale por {envio.validade_min} minutos.</Alerta>}
            <div className="fld">
              <input className="codigo" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••"
                value={codigo} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setCodigo(v); if (v.length === 6) entrar(v) }} />
            </div>
            {erro && <Alerta tipo="red">{erro}</Alerta>}
            <button className="btn pri lg block" disabled={codigo.length !== 6 || ocupado} onClick={() => entrar()}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
            <button className="btn ghost" disabled={ocupado} onClick={pedir}>Pedir outro código</button>
            <p className="small faint" style={{ margin: 0 }}>Você fica conectado neste aparelho. O código só é pedido de novo se sair ou trocar de celular.</p>
          </div>
        )}
      </div>
    </div>
  )
}
