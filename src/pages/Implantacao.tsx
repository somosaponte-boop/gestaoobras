import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, ListChecks, Send } from 'lucide-react'
import Layout from '../components/Layout'
import { Convite } from '../components/Convite'
import { Alerta, Carregando, useUI } from '../components/ui'
import { useAuth } from '../auth'
import { useAcoes } from '../lib/acoes'
import { useBase, type Base } from '../lib/dados'
import { primeiroNome } from '../lib/format'
import { CHAVE_DEMO, calcular, lerMarcas, somaDias, type Marcas, type PassoAuto } from '../lib/implantacao'
import type { Pessoa } from '../lib/supabase'

type Passo = {
  id: string
  titulo: string
  texto?: ReactNode
  /** undefined = marcado à mão; true/false = o sistema confere sozinho */
  auto?: boolean
  detalhe?: ReactNode
  acao?: ReactNode
}
type Etapa = { id: string; quando: string; nome: string; sub: string; passos: Passo[] }

const linkSistema = () => `${location.origin}${import.meta.env.BASE_URL}`
const MSG = {
  convite: () => `Oi! Agora os serviços de obra e manutenção da Ponte ficam num aplicativo só: você vê o que tem para hoje, conclui com foto e pede material por lá. Entre neste link, digite seu nome e o código que chega aqui no WhatsApp: ${linkSistema()}\n\nDepois, toque em "Instalar" para virar um ícone no celular. Qualquer dúvida, fala comigo.`,
  regra: () => `Pessoal, a partir de hoje os pedidos de obra e manutenção entram só pelo sistema: ${linkSistema()}\n\nPedido que chegar por mensagem vai receber este link para ser registrado. Leva menos de 1 minuto e você é avisado quando for agendado.`,
  fora: () => `Anotado! Para entrar na agenda, o pedido precisa estar no sistema: ${linkSistema()}\n\nLeva menos de 1 minuto e você é avisado quando for agendado.`,
}

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

function montar(b: Base, copiar: (t: string) => void, convidar: (p: Pessoa) => void): Etapa[] {
  const c = calcular(b)
  const { demo, hoje, pessoas, gestao, campo, faltaGestao, faltaCampo, tarefas, semana, concluidas, compradas, recebidas } = c
  const ok = (id: PassoAuto) => c.auto[id]
  const quemFalta = (lista: Pessoa[]) => lista.length > 0 && (
    <div className="impl-faltam">
      {lista.slice(0, 8).map((p) => (
        <button key={p.id} className="btn sm" onClick={() => convidar(p)} title={`Gerar link de acesso para ${p.nome}`}><Send size={13} />{primeiroNome(p.nome)}</button>
      ))}
      {lista.length > 8 && <Link className="btn sm ghost" to="/equipe">+{lista.length - 8} em Equipe</Link>}
    </div>
  )
  const copia = (rotulo: string, t: () => string) => <button className="btn sm" onClick={() => copiar(t())}><Copy size={13} />{rotulo}</button>

  return [
    {
      id: 'preparar', quando: 'Dias 1 e 2', nome: 'Preparar', sub: '2 a 3 horas, uma vez só',
      passos: [
        { id: 'espacos', titulo: 'Conferir os espaços cadastrados', auto: ok('espacos'), detalhe: `${b.espacos.length} espaços no sistema`, acao: <Link className="btn sm" to="/espacos">Espaços</Link> },
        { id: 'equipe', titulo: 'Cadastrar a equipe com o WhatsApp de cada um', auto: ok('equipe'), detalhe: `${pessoas.length} pessoas, ${campo.length} na equipe de campo`, acao: <Link className="btn sm" to="/equipe">Equipe</Link> },
        { id: 'andamento', titulo: 'Lançar os serviços que já estão em andamento', auto: ok('andamento'), detalhe: `${tarefas.length} tarefas no sistema`, acao: <Link className="btn sm" to="/tarefas">Tarefas</Link> },
        { id: 'demo', titulo: 'Desligar o modo demonstração', auto: ok('demo'), detalhe: demo ? 'Ligado: os dados que aparecem são fictícios' : 'Desligado', acao: demo ? <Link className="btn sm" to="/config">Configurações</Link> : undefined },
        { id: 'regra', titulo: 'Combinar a regra de ouro com a liderança', texto: '5 minutos no fim de uma reunião que já existe: a partir da segunda semana, pedido fora do sistema não entra na agenda.' },
      ],
    },
    {
      id: 'gestao', quando: 'Dia 3', nome: 'A Gestão começa', sub: '1 reunião de 30 minutos',
      passos: [
        { id: 'reuniao', titulo: 'Reunião de 30 minutos com a Gestão', texto: 'Cada um entra no próprio celular e cria uma demanda real. O tutorial da função abre sozinho no primeiro acesso.' },
        { id: 'gestao-entrou', titulo: 'Toda a Gestão entrou no sistema', auto: ok('gestao-entrou'), detalhe: `${gestao.length - faltaGestao.length} de ${gestao.length} já entraram`, acao: quemFalta(faltaGestao) },
        { id: 'agenda', titulo: 'Montar a agenda dos próximos 7 dias', auto: ok('agenda'), detalhe: `${semana.length} serviços agendados até ${dataCurta(somaDias(hoje, 7) + 'T12:00:00')}`, acao: <Link className="btn sm" to="/agenda">Agenda</Link> },
      ],
    },
    {
      id: 'equipe', quando: 'Dias 4 a 7', nome: 'A equipe entra', sub: '10 minutos no celular de cada profissional',
      passos: [
        { id: 'convite', titulo: 'Enviar o convite pelo WhatsApp', texto: 'Mande a mensagem pronta no grupo da equipe ou para cada um. Quem travar, gere o link de acesso direto pelo nome abaixo.', acao: copia('Copiar convite', MSG.convite) },
        { id: 'campo-entrou', titulo: 'A equipe de campo entrou e instalou o ícone', texto: 'Quando a pessoa estiver na igreja, 10 minutos no celular dela: instalar, concluir um serviço com foto e pedir um material.', auto: ok('campo-entrou'), detalhe: `${campo.length - faltaCampo.length} de ${campo.length} já entraram`, acao: quemFalta(faltaCampo) },
        { id: 'concluiu', titulo: 'Primeiro serviço concluído pelo celular', auto: ok('concluiu'), detalhe: concluidas.length ? `${concluidas.length} concluídos` : 'Nenhum ainda' },
        { id: 'compra', titulo: 'Primeira compra registrada pelo Financeiro', auto: ok('compra'), detalhe: compradas.length ? `${compradas.length} compras registradas` : 'Nenhuma ainda' },
        { id: 'recebimento', titulo: 'Primeiro material recebido pela Secretaria', auto: ok('recebimento'), detalhe: recebidas.length ? `${recebidas.length} recebimentos` : 'Nenhum ainda' },
        { id: 'fora', titulo: 'Registrar os pedidos que chegarem por mensagem', texto: 'Nesta semana, a Gestão lança o pedido no sistema e responde com o link para a próxima vez.', acao: copia('Copiar resposta', MSG.fora) },
      ],
    },
    {
      id: 'regra', quando: 'Semana 2', nome: 'A regra de ouro vale', sub: 'pedido fora do sistema não entra na agenda',
      passos: [
        { id: 'aviso', titulo: 'Avisar no grupo da equipe que a regra começou', texto: 'Quem pedir por fora recebe o link, sem bronca.', acao: copia('Copiar aviso', MSG.regra) },
      ],
    },
  ]
}

export default function Implantacao() {
  const b = useBase()
  const { eu } = useAuth()
  const ac = useAcoes()
  const { abrir, toast } = useUI()
  const [local, setLocal] = useState(0)   // força a releitura das marcas da demonstração
  void local
  if (b.carregando || !b.config) return <Layout titulo="Implantação"><Carregando /></Layout>

  const demo = b.config.modo_demo
  const marcas = lerMarcas(b)
  const copiar = (t: string) => navigator.clipboard.writeText(t).then(() => toast('Mensagem copiada. Cole no WhatsApp.'), () => toast('Não foi possível copiar.', true))
  const etapas = montar(b, copiar, (p) => abrir(<Convite p={p} />))
  const feito = (p: Passo) => p.auto ?? !!marcas[p.id]
  const todos = etapas.flatMap((e) => e.passos)
  const n = todos.filter(feito).length
  const pct = Math.round((n / todos.length) * 100)

  const alternar = async (id: string) => {
    const novo: Marcas = { ...marcas }
    if (novo[id]) delete novo[id]
    else novo[id] = { em: new Date().toISOString(), por: primeiroNome(eu?.nome) }
    if (demo) { localStorage.setItem(CHAVE_DEMO, JSON.stringify(novo)); setLocal((x) => x + 1); return }
    await ac.salvar('config', { implantacao: novo }, 1, novo[id] ? 'Passo concluído' : 'Passo desmarcado')
  }

  return (
    <Layout titulo="Implantação">
      <div className="card pad impl-topo">
        <div className="grow">
          <h2 style={{ margin: 0 }}>{n === todos.length ? 'Implantação concluída' : 'Coloque o sistema em uso em 1 semana'}</h2>
          <p className="muted small" style={{ margin: '6px 0 12px' }}>
            {n === todos.length
              ? 'Agora é manter a rotina abaixo. Esta tela continua aqui para consulta.'
              : 'Siga os passos na ordem. Os marcados como automáticos se completam sozinhos quando acontecem no sistema; os outros você marca ao terminar.'}
          </p>
          <div className="prog"><i style={{ width: pct + '%' }} /></div>
        </div>
        <div className="impl-num"><b>{n}</b><span>de {todos.length}</span></div>
      </div>

      {demo && <Alerta tipo="amber">A demonstração está ligada, então os dados são fictícios e nada se marca sozinho. O que você marcar agora fica só neste aparelho. Desligue a demonstração em Configurações para começar de verdade.</Alerta>}

      {etapas.map((e, i) => {
        const fe = e.passos.filter(feito).length
        return (
          <section className="card pad impl-etapa" key={e.id}>
            <div className="impl-cab">
              <span className={`impl-n ${fe === e.passos.length ? 'ok' : ''}`}>{fe === e.passos.length ? <Check size={16} /> : i + 1}</span>
              <div className="grow"><div className="small muted">{e.quando}</div><h2>{e.nome}</h2><div className="small muted">{e.sub}</div></div>
              <span className="tag">{fe} de {e.passos.length}</span>
            </div>
            <div className="impl-lista">
              {e.passos.map((p) => {
                const f = feito(p)
                const m = marcas[p.id]
                const manual = p.auto === undefined
                return (
                  <div className={`impl-passo ${f ? 'feito' : ''}`} key={p.id}>
                    {manual
                      ? <button className="impl-caixa" role="checkbox" aria-checked={f} aria-label={p.titulo} onClick={() => alternar(p.id)}>{f && <Check size={14} />}</button>
                      : <span className="impl-caixa auto" role="img" aria-label={f ? 'Feito' : 'Ainda não'}>{f && <Check size={14} />}</span>}
                    <div className="grow">
                      <div className="impl-tit">{p.titulo}{!manual && <span className="tag brand">automático</span>}</div>
                      {p.texto && <div className="small muted">{p.texto}</div>}
                      {(p.detalhe || m) && <div className="small impl-det">{p.detalhe ?? `Marcado por ${m.por} em ${dataCurta(m.em)}`}</div>}
                      {p.acao && <div className="impl-acoes">{p.acao}</div>}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <section className="card pad impl-etapa">
        <div className="sec-h"><ListChecks size={18} color="var(--brand)" /><h2>Depois: o que mantém o uso</h2></div>
        <Rotina b={b} />
        <Alerta tipo="brand">Se a Gestão voltar a cobrar serviço por mensagem, o sistema começa a cair. Esse é o primeiro sinal a vigiar.</Alerta>
      </section>
    </Layout>
  )
}

function Rotina({ b }: { b: Base }) {
  const c = calcular(b)
  const semana = c.semana.length, parados = c.paradas.length
  const semEntrar = c.demo ? 0 : c.faltaCampo.length
  const linhas: { t: string; s: string; ok: boolean; to: string; b: string }[] = [
    { t: 'Segunda-feira: montar a semana no sistema (15 min)', s: `${semana} serviços agendados nos próximos 7 dias`, ok: semana > 0, to: '/agenda', b: 'Agenda' },
    { t: 'Conferir em até 2 dias o serviço concluído com foto', s: parados ? `${parados} esperando há mais de 2 dias` : 'Nada atrasado', ok: !parados, to: '/painel', b: 'Painel' },
    { t: 'Quem ainda não entrou recebe uma ligação, sem bronca', s: semEntrar ? `${semEntrar} da equipe de campo ainda não entraram` : 'Toda a equipe de campo já entrou', ok: !semEntrar, to: '/equipe', b: 'Equipe' },
    { t: 'No dia 30, mostrar o relatório de gastos na reunião de liderança', s: '5 minutos: é o que convence o conselho', ok: true, to: '/relatorios', b: 'Relatórios' },
  ]
  return (
    <div className="list">
      {linhas.map((l) => (
        <div className="item" key={l.t}>
          <div className={`ico ${l.ok ? 'green' : 'amber'}`}>{l.ok ? <Check size={17} /> : <ListChecks size={17} />}</div>
          <div className="grow"><div>{l.t}</div><div className="small muted">{l.s}</div></div>
          <Link className="btn sm" to={l.to}>{l.b}</Link>
        </div>
      ))}
    </div>
  )
}
