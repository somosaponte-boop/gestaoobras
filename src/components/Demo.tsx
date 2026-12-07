// Modo demonstração: escolha de pessoa no login, faixa de aviso e roteiro por função.
// Só aparece com config.modo_demo ligado (dados fictícios para os decisores conhecerem o sistema).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Compass, KeyRound, RotateCcw, Users } from 'lucide-react'
import { useAuth } from '../auth'
import { useConfig } from '../lib/dados'
import { funcao, supabase } from '../lib/supabase'
import { iniciais } from '../lib/format'
import { Alerta, MH, useUI } from './ui'

export const useDemo = () => !!useConfig().data?.modo_demo

type PessoaDemo = { id: string; nome: string; papeis: string[]; especialidade: string | null; vinculo: string; perfil_demo: string }

const ESPEC: Record<string, string> = {
  eletrica: 'Elétrica', civil: 'Obras e manutenção', som: 'Som', luz: 'Som, luz, projeção e rede', pintura: 'Pintura',
  limpeza: 'Serviços gerais', ti: 'Rede', hidraulica: 'Hidráulica', refrig: 'Refrigeração',
}
const funcaoDe = (p: Pick<PessoaDemo, 'papeis' | 'especialidade' | 'vinculo'>) =>
  p.papeis.includes('gestao') ? 'Gestão' : p.papeis.includes('financeiro') ? 'Financeiro'
    : `${ESPEC[p.especialidade ?? ''] ?? 'Equipe'} · ${p.vinculo === 'prestador' ? 'prestador' : 'equipe da igreja'}`

/** Lista das pessoas da demonstração (null enquanto carrega; false se a demonstração está desligada) */
export function usePessoasDemo() {
  const [r, setR] = useState<PessoaDemo[] | false | null>(null)
  useEffect(() => {
    funcao<{ demo: boolean; pessoas?: PessoaDemo[] }>('entrar-demo', { acao: 'listar' })
      .then((x) => setR(x.demo ? x.pessoas ?? [] : false)).catch(() => setR(false))
  }, [])
  return r
}

/** Tela de entrada: escolher quem você quer ser */
export function EntradaDemo({ pessoas, usarCodigo }: { pessoas: PessoaDemo[]; usarCodigo: () => void }) {
  const [entrando, setEntrando] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  async function entrar(p: PessoaDemo) {
    setErro(''); setEntrando(p.id)
    try {
      const { token_hash } = await funcao<{ token_hash: string }>('entrar-demo', { acao: 'entrar', pessoa_id: p.id })
      const { error } = await supabase.auth.verifyOtp({ token_hash, type: 'email' })
      if (error) throw new Error('Não foi possível entrar agora. Tente de novo.')
    } catch (e) { setErro((e as Error).message); setEntrando(null) }
  }
  const grupos: [string, string, PessoaDemo[]][] = [
    ['Gestão e liderança', 'Painel, agenda, projetos, conselho e relatórios', pessoas.filter((p) => p.papeis.includes('gestao'))],
    ['Financeiro', 'Pedidos de material, compras e pagamentos', pessoas.filter((p) => !p.papeis.includes('gestao') && p.papeis.includes('financeiro'))],
    ['Equipe de campo', 'O app no celular: tarefas do dia, fotos e pedidos', pessoas.filter((p) => !p.papeis.includes('gestao') && !p.papeis.includes('financeiro'))],
  ]
  return (
    <div className="demo-entrada">
      <div>
        <span className="tag brand">Demonstração · dados fictícios</span>
        <h2 style={{ marginTop: 10 }}>Entre como…</h2>
        <p className="muted" style={{ margin: '4px 0 0' }}>Escolha uma pessoa para ver o sistema do jeito que ela vê no dia a dia. Pode trocar quando quiser.</p>
      </div>
      {erro && <Alerta tipo="red">{erro}</Alerta>}
      {grupos.map(([titulo, sub, lista]) => lista.length > 0 && (
        <section key={titulo}>
          <div className="demo-grupo"><b>{titulo}</b><span className="small muted">{sub}</span></div>
          <div className="demo-pessoas">
            {lista.map((p) => (
              <button key={p.id} disabled={!!entrando} onClick={() => entrar(p)} className={entrando === p.id ? 'sel' : ''}>
                <span className="avatar">{iniciais(p.nome)}</span>
                <span className="grow">
                  <b>{p.nome}</b>
                  <span className="small muted">{funcaoDe(p)}</span>
                </span>
                {entrando === p.id ? <span className="spin" /> : <ArrowRight size={16} className="faint" />}
              </button>
            ))}
          </div>
        </section>
      ))}
      <p className="small faint" style={{ margin: 0 }}>Fulano, Felipe e Junior são prestadores eventuais sem acesso: aparecem na agenda, mas quem registra o trabalho deles é a Gestão.</p>
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={usarCodigo}><KeyRound size={14} />Entrar com código (acesso real)</button>
    </div>
  )
}

/** Faixa no topo de todas as telas durante a demonstração */
export function FaixaDemo() {
  const { eu, sair } = useAuth()
  const { abrir } = useUI()
  if (!useDemo() || !eu) return null
  return (
    <div className="faixa-demo">
      <span className="pt" />
      <span className="grow">
        <b>Demonstração</b><span className="esc"> · dados fictícios</span> · você está como <b>{eu.nome}</b>
      </span>
      <button onClick={() => abrir(<RoteiroDemo />)}><Compass size={14} />Roteiro</button>
      <button onClick={() => sair()}><Users size={14} />Trocar pessoa</button>
    </div>
  )
}

type Passo = [string, string, string?]   // o que fazer, onde, rota

function passosDe(papeis: string[], especialidade: string | null): Passo[] {
  if (papeis.includes('gestao')) return [
    ['Veja o resumo do dia: o que está em execução, o que chegou de novo e os avisos de conflito.', 'Painel', '/painel'],
    ['Abra a agenda da semana. Arraste uma tarefa para outro dia ou pessoa e veja o alerta de conflito (o Emanuel está em dois campus amanhã).', 'Agenda da equipe', '/agenda'],
    ['Abra a demanda que a Miriam reportou (vazamento na pia) e agende para alguém.', 'Tarefas', '/tarefas'],
    ['Veja a tarefa que o Ronaldo devolveu ("não consegui") e remarque.', 'Tarefas', '/tarefas'],
    ['Confira o serviço de rede que o Luis concluiu e marque como conferido.', 'Tarefas', '/tarefas'],
    ['Abra a Reforma da sala Kids: etapas, pedidos de material, gasto e orçamento.', 'Projetos e obras', '/projetos'],
    ['Veja o pedido dos 4 aparelhos de ar (acima do limite) esperando o conselho e registre a decisão.', 'Decisões do conselho', '/conselho'],
    ['Veja as manutenções preventivas e as tarefas que elas geram sozinhas.', 'Preventivas', '/preventivas'],
    ['Veja os gastos e o serviço feito nos últimos meses, por espaço e por pessoa.', 'Relatórios', '/relatorios'],
  ]
  if (papeis.includes('financeiro')) return [
    ['Analise o pedido novo do Ronaldo (cabos e disjuntores): aprove, ajuste o valor ou recuse com uma observação.', 'Compras', '/compras'],
    ['Registre a compra da tinta da sala Kids, com fornecedor e previsão de entrega.', 'Compras', '/compras'],
    ['Veja a entrega atrasada do cabo de rede (a previsão já passou).', 'Compras', '/compras'],
    ['Pague a mão de obra da lavagem do estacionamento (R$ 250).', 'Compras', '/compras'],
    ['Veja o pedido da caixa de som que foi recusado e o motivo.', 'Compras', '/compras'],
    ['Veja os gastos por espaço, por projeto e por mês.', 'Relatórios', '/relatorios'],
  ]
  const asg = especialidade === 'limpeza'
  return [
    ['Veja suas tarefas de hoje, com o endereço do campus e o horário.', 'Hoje'],
    ['Abra uma tarefa e toque em Iniciar. Depois conclua com uma foto do serviço.', 'Hoje'],
    ['Veja a sua semana: o que vem nos próximos dias.', 'Minha semana'],
    ...(asg ? [] : [['Peça material para uma tarefa e acompanhe: aprovado, comprado, chegou.', 'Material'] as Passo]),
    ['Se não conseguir fazer, use "Não consegui" e explique: a Gestão é avisada para remarcar.', 'Hoje'],
    ['Encontrou um problema? Use "Reportar um problema" com foto: vira uma demanda para a Gestão.', 'Embaixo da lista'],
    ['Veja os avisos: o que foi agendado para você e o que mudou nos seus pedidos.', 'Avisos'],
  ]
}

export function RoteiroDemo() {
  const { eu, tem } = useAuth()
  const { fechar, confirmar, toast } = useUI()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [restaurando, setRestaurando] = useState(false)
  if (!eu) return null
  const passos = passosDe(eu.papeis, eu.especialidade)

  async function restaurar() {
    if (!(await confirmar({ titulo: 'Voltar os dados ao original?', texto: 'Tudo o que foi feito na demonstração é desfeito e os dados fictícios voltam ao começo, com as datas de hoje. Vale para todos que estão usando a demonstração.', ok: 'Voltar ao original' }))) return
    setRestaurando(true)
    const { error } = await supabase.rpc('demo_restaurar')
    setRestaurando(false)
    if (error) return toast('Não foi possível restaurar agora.', true)
    await qc.invalidateQueries()
    toast('Dados da demonstração restaurados'); fechar()
  }

  return (
    <>
      <MH titulo={<>Roteiro · {eu.nome}</>} sub={eu.perfil_demo ?? undefined} />
      <div className="mb">
        <ol className="roteiro">
          {passos.map(([o, onde, rota], i) => (
            <li key={i}>
              <span className="n">{i + 1}</span>
              <div className="grow">{o}<div className="small muted">{onde}</div></div>
              {rota && <button className="btn sm" onClick={() => { fechar(); nav(rota) }}>Abrir</button>}
            </li>
          ))}
        </ol>
        <Alerta tipo="brand" icone={<Users size={17} />}>Para ver o outro lado (quem pede, quem aprova, quem executa), use <b>Trocar pessoa</b> na faixa do topo.</Alerta>
      </div>
      {tem('gestao') && (
        <div className="mf">
          <button className="btn" disabled={restaurando} onClick={restaurar}><RotateCcw size={15} />{restaurando ? 'Restaurando…' : 'Voltar os dados ao original'}</button>
        </div>
      )}
    </>
  )
}
