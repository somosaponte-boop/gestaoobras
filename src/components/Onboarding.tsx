import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, ArrowRight, Bell, BellOff, BellRing, Box, CalendarDays, Check, CheckCircle2, Circle, Download, FolderKanban,
  Gavel, Hand, Home, LayoutList, MessageCircle, MoreVertical, Package, Play, PlusSquare, Share, ShoppingCart, Smartphone,
  TriangleAlert, UserRound, Users,
} from 'lucide-react'
import { useAuth } from '../auth'
import { supabase, msgErro } from '../lib/supabase'
import { useEspecialidades } from '../lib/dados'
import { PAPEIS } from '../lib/regras'
import { primeiroNome, telefone } from '../lib/format'
import { ehIOS, instalado, usePush } from '../lib/push'
import { useInstalar } from '../lib/instalar'
import { BotaoAcao, useUI } from './ui'

type Passo = 'oi' | 'dados' | 'instalar' | 'avisos' | 'tour' | 'pronto'
const ROTULO: Record<Passo, string> = {
  oi: 'Boas-vindas', dados: 'Seus dados', instalar: 'Instalar o app', avisos: 'Avisos no celular', tour: 'Como funciona', pronto: 'Tudo pronto',
}

type Recurso = { icone: ReactNode; titulo: string; texto: string }
const TOUR: Record<string, { titulo: string; itens: Recurso[] }> = {
  profissional: {
    titulo: 'No seu dia a dia',
    itens: [
      { icone: <Home size={18} />, titulo: 'Hoje', texto: 'Suas tarefas do dia, com local e horário. Toque em Iniciar ao chegar e em Concluir ao terminar, com foto do serviço.' },
      { icone: <CalendarDays size={18} />, titulo: 'Minha semana', texto: 'Onde você vai estar em cada dia, para se programar.' },
      { icone: <Package size={18} />, titulo: 'Material', texto: 'Faltou algo? Peça por aqui e acompanhe até chegar. A tarefa fica parada até o material chegar.' },
      { icone: <TriangleAlert size={18} />, titulo: 'Reportar um problema', texto: 'Viu algo quebrado em algum espaço? Mande com foto e a Gestão recebe na hora.' },
    ],
  },
  gestao: {
    titulo: 'Gestão',
    itens: [
      { icone: <Home size={18} />, titulo: 'Painel', texto: 'O dia em um olhar: quem está em cada espaço, o que está parado e o que precisa de você.' },
      { icone: <CalendarDays size={18} />, titulo: 'Agenda da equipe', texto: 'Escale sem conflito. O sistema avisa se a pessoa já está em outro lugar ou se há culto no espaço.' },
      { icone: <LayoutList size={18} />, titulo: 'Tarefas e projetos', texto: 'Crie demandas avulsas ou agrupe em projetos de obra e acompanhe o andamento.' },
      { icone: <Users size={18} />, titulo: 'Equipe', texto: 'Cadastre pessoas e envie o link de acesso pelo WhatsApp. Os códigos de login também aparecem aqui.' },
    ],
  },
  financeiro: {
    titulo: 'Financeiro',
    itens: [
      { icone: <ShoppingCart size={18} />, titulo: 'Compras', texto: 'Analise os pedidos de material, registre a compra e acompanhe até a entrega.' },
      { icone: <FolderKanban size={18} />, titulo: 'Projetos e obras', texto: 'Acompanhe o gasto de material de cada obra contra o orçamento.' },
    ],
  },
  secretaria: {
    titulo: 'Secretaria',
    itens: [
      { icone: <Box size={18} />, titulo: 'Recebimentos', texto: 'Confirme o material que chegou e onde foi guardado. O profissional é avisado na hora.' },
      { icone: <Gavel size={18} />, titulo: 'Decisões do conselho', texto: 'Compras acima do limite esperam a decisão do conselho. Registre aqui o que foi decidido.' },
    ],
  },
}
const ORDEM = ['gestao', 'financeiro', 'secretaria', 'profissional']

export function Onboarding() {
  const { eu, sair } = useAuth()
  const qc = useQueryClient()
  const chave = 'obras-ponte-onboarding-' + eu!.id

  const passos = useMemo<Passo[]>(() => {
    const p: Passo[] = ['oi', 'dados']
    if (!instalado()) p.push('instalar')
    p.push('avisos', 'tour', 'pronto')
    return p
  }, [])
  // Retoma de onde parou, se a pessoa saiu no meio
  const [i, setI] = useState(() => Math.min(Number(localStorage.getItem(chave) ?? 0) || 0, passos.length - 1))
  useEffect(() => { localStorage.setItem(chave, String(i)) }, [chave, i])

  const passo = passos[i]
  const ir = (d: number) => { setI((n) => Math.max(0, Math.min(passos.length - 1, n + d))); window.scrollTo(0, 0) }

  async function concluir() {
    const { error } = await supabase.rpc('concluir_onboarding')
    if (error) throw error
    localStorage.removeItem(chave)
    await qc.invalidateQueries({ queryKey: ['eu'] })
  }

  const papeis = ORDEM.filter((p) => eu!.papeis.includes(p))

  return (
    <div className="onb">
      <aside className="onb-arte">
        <div className="row" style={{ gap: 10 }}>
          <img src={import.meta.env.BASE_URL + 'ponte-icon.svg'} alt="" width={30} />
          <b className="onb-marca">Obras · A Ponte</b>
          <span className="spacer" />
          <button className="onb-sair" onClick={sair}>Sair</button>
        </div>
        <ol className="onb-passos">
          {passos.map((p, n) => (
            <li key={p} className={n < i ? 'feito' : n === i ? 'agora' : ''}>
              <span>{n < i ? <Check size={13} strokeWidth={3} /> : n + 1}</span>{ROTULO[p]}
            </li>
          ))}
        </ol>
        <div className="onb-barra" aria-hidden><i style={{ width: `${((i + 1) / passos.length) * 100}%` }} /></div>
        <p className="onb-conta">Passo {i + 1} de {passos.length} · {ROTULO[passo]}</p>
      </aside>

      <main className="onb-corpo">
        <div className="onb-cartao" key={passo}>
          {passo === 'oi' && <Oi papeis={papeis} onNext={() => ir(1)} />}
          {passo === 'dados' && <Dados onNext={() => ir(1)} onBack={() => ir(-1)} />}
          {passo === 'instalar' && <Instalar onNext={() => ir(1)} onBack={() => ir(-1)} />}
          {passo === 'avisos' && <Avisos onNext={() => ir(1)} onBack={() => ir(-1)} />}
          {passo === 'tour' && <Tour papeis={papeis} onNext={() => ir(1)} onBack={() => ir(-1)} />}
          {passo === 'pronto' && <Pronto concluir={concluir} onBack={() => ir(-1)} />}
        </div>
      </main>
    </div>
  )
}

/* ---------- peças ---------- */

function Topo({ icone, titulo, children }: { icone: ReactNode; titulo: ReactNode; children?: ReactNode }) {
  return (
    <header className="onb-topo">
      <div className="onb-ico">{icone}</div>
      <h1>{titulo}</h1>
      {children && <p>{children}</p>}
    </header>
  )
}

function Rodape({ onBack, children }: { onBack?: () => void; children: ReactNode }) {
  return (
    <footer className="onb-rodape">
      {onBack && <button className="btn lg ghost" onClick={onBack} aria-label="Voltar"><ArrowLeft size={17} /></button>}
      <div className="onb-rodape-acoes">{children}</div>
    </footer>
  )
}

function Oi({ papeis, onNext }: { papeis: string[]; onNext: () => void }) {
  const { eu } = useAuth()
  return (
    <>
      <Topo icone={<Hand size={26} />} titulo={<>Olá, {primeiroNome(eu!.nome)}!</>}>
        Este é o sistema de obras e manutenção da Ponte. Aqui a equipe se organiza nos 6 espaços, sem conflito de agenda e sem material perdido.
      </Topo>
      <div className="onb-bloco">
        <div className="lbl">Você entra como</div>
        <div className="row" style={{ marginTop: 6 }}>
          {papeis.map((p) => <span key={p} className="tag brand" style={{ fontSize: 13, padding: '4px 10px' }}>{PAPEIS[p as keyof typeof PAPEIS]}</span>)}
        </div>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Em 1 minuto deixamos tudo pronto: confirmar seus dados, colocar o app no celular e ligar os avisos.</p>
      <Rodape><button className="btn lg pri block" onClick={onNext}>Começar<ArrowRight size={17} /></button></Rodape>
    </>
  )
}

function Dados({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const { eu } = useAuth()
  const { toast } = useUI()
  const qc = useQueryClient()
  const esps = useEspecialidades().data ?? []
  const [zap, setZap] = useState(telefone(eu!.whatsapp ?? ''))
  const digitos = zap.replace(/\D/g, '')
  const valido = digitos.length === 10 || digitos.length === 11
  const mudou = digitos !== (eu!.whatsapp ?? '').replace(/\D/g, '')
  const esp = esps.find((e) => e.id === eu!.especialidade)?.nome

  async function salvar() {
    if (mudou) {
      const { error } = await supabase.rpc('atualizar_meu_whatsapp', { p_whatsapp: zap })
      if (error) { toast(msgErro(error), true); return }
      await qc.invalidateQueries({ queryKey: ['eu'] })
    }
    onNext()
  }

  return (
    <>
      <Topo icone={<UserRound size={26} />} titulo="Seus dados">Confira se está tudo certo. É assim que a equipe vai te encontrar.</Topo>
      <div className="onb-bloco onb-dados">
        <div><span className="lbl">Nome</span><b>{eu!.nome}</b></div>
        {esp && <div><span className="lbl">Especialidade</span><b>{esp}</b></div>}
        <p className="small faint" style={{ margin: 0 }}>Nome ou especialidade errados? Avise a Gestão para corrigir.</p>
      </div>
      <div className="fld">
        <label htmlFor="onb-zap">Seu WhatsApp</label>
        <div className="onb-campo">
          <MessageCircle size={17} />
          <input id="onb-zap" inputMode="tel" autoComplete="tel" placeholder="(81) 9 0000-0000" value={zap}
            onChange={(e) => setZap(telefone(e.target.value))} />
        </div>
        <span className="small muted">Usado para seu código de acesso e para a equipe falar com você.</span>
      </div>
      <Rodape onBack={onBack}>
        <BotaoAcao className="btn lg pri block" disabled={!valido} acao={salvar}>{mudou ? 'Salvar e continuar' : 'Está certo'}<ArrowRight size={17} /></BotaoAcao>
      </Rodape>
    </>
  )
}

function Instalar({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const { podeInstalar, instalar } = useInstalar()
  const { toast } = useUI()
  const ios = ehIOS()
  return (
    <>
      <Topo icone={<Smartphone size={26} />} titulo="Coloque o app no celular">
        Fica com ícone na tela de início, abre em tela cheia e é o que permite receber avisos{ios ? ' no iPhone' : ''}.
      </Topo>

      {ios ? (
        <>
          <ol className="onb-lista">
            <li><span>1</span><div>No Safari, toque em <b>Compartilhar</b> <Share size={15} className="onb-inline" /> na barra de baixo.</div></li>
            <li><span>2</span><div>Role e toque em <b>Adicionar à Tela de Início</b> <PlusSquare size={15} className="onb-inline" />.</div></li>
            <li><span>3</span><div>Abra pelo ícone novo e entre de novo com seu nome. O código chega para a Gestão.</div></li>
          </ol>
          <p className="small muted" style={{ margin: 0 }}>Está em outro navegador (Chrome, WhatsApp)? Abra este endereço no <b>Safari</b>: só ele instala no iPhone.</p>
          <Rodape onBack={onBack}>
            <button className="btn lg block" onClick={onNext}>Faço depois</button>
            <button className="btn lg pri block" onClick={onNext}><Check size={17} />Já adicionei</button>
          </Rodape>
        </>
      ) : podeInstalar ? (
        <Rodape onBack={onBack}>
          <button className="btn lg block" onClick={onNext}>Agora não</button>
          <BotaoAcao className="btn lg pri block" acao={async () => {
            if (await instalar()) { toast('App instalado'); onNext() }
          }}><Download size={17} />Instalar</BotaoAcao>
        </Rodape>
      ) : (
        <>
          <ol className="onb-lista">
            <li><span>1</span><div>Abra o menu do navegador <MoreVertical size={15} className="onb-inline" /> (no canto de cima).</div></li>
            <li><span>2</span><div>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</div></li>
          </ol>
          <p className="small muted" style={{ margin: 0 }}>Se abriu pelo WhatsApp, toque nos três pontinhos e escolha <b>Abrir no Chrome</b> primeiro.</p>
          <Rodape onBack={onBack}>
            <button className="btn lg block" onClick={onNext}>Faço depois</button>
            <button className="btn lg pri block" onClick={onNext}><Check size={17} />Pronto</button>
          </Rodape>
        </>
      )}
    </>
  )
}

function Avisos({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const { eu, tem } = useAuth()
  const { toast } = useUI()
  const { estado, ligar } = usePush(eu!.id)
  const exemplos = [
    tem('profissional') && 'Tarefa nova ou alterada na sua agenda',
    tem('profissional') && 'Material que você pediu foi comprado ou chegou',
    tem('gestao') && 'Pedidos de código de acesso da equipe',
    tem('gestao') && 'Tarefas iniciadas e concluídas pela equipe',
    tem('financeiro') && 'Pedido de material para analisar',
    tem('secretaria') && 'Compras para levar ao conselho',
  ].filter(Boolean) as string[]

  return (
    <>
      <Topo icone={<BellRing size={26} />} titulo="Ligue os avisos">Receba no celular, mesmo com o app fechado:</Topo>
      <ul className="onb-exemplos">{exemplos.slice(0, 4).map((x) => <li key={x}><Bell size={14} />{x}</li>)}</ul>

      {estado === 'ligado' && <div className="alert green"><CheckCircle2 size={17} /><div><b>Avisos ligados neste aparelho.</b></div></div>}
      {estado === 'bloqueado' && <div className="alert amber"><BellOff size={17} /><div>As notificações estão bloqueadas. Libere nas configurações do navegador (cadeado ao lado do endereço) e recarregue a página.</div></div>}
      {estado === 'instalar' && <div className="alert brand"><Smartphone size={17} /><div>No iPhone, os avisos só funcionam no app instalado. Abra pelo ícone da tela de início e ligue em <b>Avisos</b>.</div></div>}
      {estado === 'sem-suporte' && <div className="alert amber"><BellOff size={17} /><div>Este navegador não recebe avisos. Abra no <b>Chrome</b> (Android) ou no <b>Safari</b> (iPhone), fora do WhatsApp.</div></div>}

      <Rodape onBack={onBack}>
        {estado === 'desligado' ? (
          <>
            <button className="btn lg block" onClick={onNext}>Agora não</button>
            <BotaoAcao className="btn lg pri block" acao={async () => {
              try { await ligar(); toast('Avisos ligados') } catch (e) { toast(msgErro(e), true) }
            }}><BellRing size={17} />Ligar avisos</BotaoAcao>
          </>
        ) : (
          <button className="btn lg pri block" onClick={onNext} disabled={estado === 'carregando'}>Continuar<ArrowRight size={17} /></button>
        )}
      </Rodape>
    </>
  )
}

function Tour({ papeis, onNext, onBack }: { papeis: string[]; onNext: () => void; onBack: () => void }) {
  return (
    <>
      <Topo icone={<Play size={24} />} titulo="Como funciona">O essencial para você, em poucas linhas.</Topo>
      {papeis.map((p) => TOUR[p] && (
        <section key={p} className="onb-tour">
          {papeis.length > 1 && <div className="lbl">{TOUR[p].titulo}</div>}
          {TOUR[p].itens.map((r) => (
            <div className="onb-recurso" key={r.titulo}>
              <div className="ico brand">{r.icone}</div>
              <div><b>{r.titulo}</b><p>{r.texto}</p></div>
            </div>
          ))}
        </section>
      ))}
      <Rodape onBack={onBack}><button className="btn lg pri block" onClick={onNext}>Entendi<ArrowRight size={17} /></button></Rodape>
    </>
  )
}

function Pronto({ concluir, onBack }: { concluir: () => Promise<void>; onBack: () => void }) {
  const { eu } = useAuth()
  const { toast } = useUI()
  const { estado } = usePush(eu!.id)
  const app = instalado()
  const itens: [boolean, string, string?][] = [
    [true, 'Dados confirmados'],
    [app, app ? 'App instalado' : 'App na tela de início', app ? undefined : 'Dá para fazer depois, pelo navegador'],
    [estado === 'ligado', estado === 'ligado' ? 'Avisos ligados' : 'Avisos no celular', estado === 'ligado' ? undefined : 'Dá para ligar depois, em Avisos'],
  ]
  return (
    <>
      <Topo icone={<CheckCircle2 size={26} />} titulo="Tudo pronto!">Você já pode usar o sistema.</Topo>
      <ul className="onb-check">
        {itens.map(([ok, t, dica]) => (
          <li key={t} className={ok ? 'ok' : ''}>
            {ok ? <CheckCircle2 size={19} /> : <Circle size={19} />}
            <div><b>{t}</b>{dica && <small>{dica}</small>}</div>
          </li>
        ))}
      </ul>
      <Rodape onBack={onBack}>
        <BotaoAcao className="btn lg pri block" acao={async () => { try { await concluir() } catch (e) { toast(msgErro(e), true) } }}>
          Entrar no sistema<ArrowRight size={17} />
        </BotaoAcao>
      </Rodape>
    </>
  )
}
