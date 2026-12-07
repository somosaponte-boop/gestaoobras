// Tutorial por nível de acesso: abre sozinho no primeiro acesso de cada pessoa em cada aparelho
// e fica sempre à mão pelo botão pulsando no canto da tela.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle, ArrowLeft, ArrowRight, Bell, Box, CalendarClock, CalendarDays, Camera, Check, CheckCheck, FolderKanban,
  Gavel, GraduationCap, Home, LayoutList, MessageCircle, Package, Play, Plus, Search, ShoppingCart, Undo2, Users, Wallet, X,
} from 'lucide-react'
import { useAuth } from '../auth'
import { useDemo } from './Demo'
import { primeiroNome } from '../lib/format'

type Trilha = 'gestao' | 'financeiro' | 'secretaria' | 'profissional'
type Slide = { titulo: string; texto: ReactNode; dicas?: ReactNode[]; onde?: string; mock: ReactNode }

const ORDEM: Trilha[] = ['gestao', 'financeiro', 'secretaria', 'profissional']
const NOME: Record<Trilha, string> = { gestao: 'Gestão', financeiro: 'Financeiro', secretaria: 'Secretaria', profissional: 'Equipe de campo' }
const COR = { pbv: '#2f6fed', pat: '#8b5cf6', tbv: '#e0457b', pra: '#e08a1e', tra: '#0e9bb5', pcf: '#1f9d6b' }
const chave = (id: string) => 'obras-ponte-tutorial-' + id

/* ---------- miniaturas das telas ---------- */

const Tela = ({ children, cel }: { children: ReactNode; cel?: boolean }) =>
  cel ? <div className="tm"><div className="tm-cel"><div className="tm-notch" />{children}</div></div> : <div className="tm"><div className="tm-tela">{children}</div></div>
const Esp = ({ c }: { c: string }) => <i className="tm-esp" style={{ background: c }} />
const Linha = ({ w = 60 }: { w?: number }) => <span className="tm-l" style={{ width: `${w}%` }} />

function MockFluxo() {
  const etapas: [ReactNode, string][] = [[<Plus size={15} />, 'Demanda'], [<CalendarDays size={15} />, 'Agenda'], [<Play size={15} />, 'Execução'], [<CheckCheck size={15} />, 'Conferência'], [<Wallet size={15} />, 'Pagamento']]
  return (
    <Tela>
      <div className="tm-fluxo">
        {etapas.map(([ic, n], i) => <div key={n} className="tm-no" style={{ animationDelay: `${i * 0.5}s` }}><span>{ic}</span><small>{n}</small></div>)}
        <i className="tm-viaja" />
      </div>
      <div className="tm-sub">Material, quando precisa</div>
      <div className="tm-fluxo mat">
        {['Pedido', 'Aprovado', 'Comprado', 'Chegou'].map((n) => <div key={n} className="tm-no"><span><Package size={13} /></span><small>{n}</small></div>)}
      </div>
    </Tela>
  )
}

function MockPainel() {
  return (
    <Tela>
      <div className="tm-kpis">
        {[['Tarefas hoje', '4'], ['Em execução', '3'], ['Parados', '5'], ['Conflitos', '1']].map(([l, v], i) => (
          <div key={l} className={`tm-kpi ${i === 3 ? 'red' : ''}`}><small>{l}</small><b>{v}</b></div>
        ))}
      </div>
      <div className="tm-card">
        <div className="tm-h">Precisa da sua atenção</div>
        <div className="tm-row"><span className="tm-ic red"><AlertTriangle size={12} /></span><span className="grow"><b>Emanuel em dois endereços amanhã</b><small>Casa Forte × Ponte BV</small></span><span className="tm-btn red">Resolver</span></div>
        <div className="tm-row"><span className="tm-ic blue"><Plus size={12} /></span><span className="grow"><b>Vazamento na pia do banheiro</b><small>Nova · reportado pela Miriam</small></span><span className="tm-btn pri">Agendar</span></div>
        <div className="tm-row"><span className="tm-ic green"><CheckCheck size={12} /></span><span className="grow"><b>Configurar switch e Wi-Fi</b><small>Concluída pelo Luis</small></span><span className="tm-btn ok">Conferir</span></div>
      </div>
    </Tela>
  )
}

function MockNovaDemanda() {
  return (
    <Tela>
      <div className="tm-card tm-form">
        <div className="tm-h">Nova demanda</div>
        <small>Espaço</small>
        <div className="tm-chips">{Object.entries(COR).slice(0, 4).map(([k, c], i) => <span key={k} className={i === 1 ? 'on' : ''}><Esp c={c} />{['Ponte BV', 'Pátio', 'Portal BV', 'Ponte RA'][i]}</span>)}</div>
        <small>O que precisa ser feito</small>
        <div className="tm-input">Infiltração na parede do salão</div>
        <div className="tm-dois">
          <div><small>Especialidade</small><div className="tm-input">Obras</div></div>
          <div><small>Prioridade</small><div className="tm-input alta">Alta</div></div>
        </div>
        <div className="tm-foto"><Camera size={16} /> Foto</div>
        <span className="tm-btn pri big">Criar demanda</span>
      </div>
    </Tela>
  )
}

function MockAgenda() {
  const pessoas = ['Ronaldo', 'Emanuel', 'Lucas']
  return (
    <Tela>
      <div className="tm-agenda">
        <span />{['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map((d, i) => <b key={d} className={i === 0 ? 'hoje' : ''}>{d}</b>)}
        {pessoas.map((p, r) => (
          <div key={p} className="tm-ag-linha">
            <span className="tm-ag-nome">{p}</span>
            {[0, 1, 2, 3, 4].map((c) => (
              <span key={c} className="tm-ag-cel">
                {r === 0 && c === 0 && <i className="tm-bloco" style={{ background: COR.pat }}>Lâmpadas</i>}
                {r === 0 && c === 2 && <i className="tm-bloco" style={{ background: COR.pbv }}>Elétrica</i>}
                {r === 1 && c === 1 && <><i className="tm-bloco meia" style={{ background: COR.pcf }}>Fechadura</i><i className="tm-bloco meia conf" style={{ background: COR.pbv }}><AlertTriangle size={9} /></i></>}
                {r === 2 && c === 3 && <i className="tm-bloco arrasta" style={{ background: COR.pra }}>Pintura</i>}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="tm-aagendar"><b>A agendar</b><i style={{ background: COR.pbv }} /><i style={{ background: COR.pat }} /><i style={{ background: COR.tra }} /></div>
    </Tela>
  )
}

function MockAndamento() {
  const passos: [string, string, boolean][] = [['Demanda criada', 'Karla · seg 10:12', true], ['Agendada para qua (manhã)', 'Wanderley', true], ['Iniciada', 'Emanuel · qua 8:05', true], ['Concluída com foto', 'Emanuel · qua 11:40', true], ['Serviço conferido', 'falta você', false]]
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h">Infiltração na parede do salão <span className="tm-tag green">Concluída</span></div>
        <ol className="tm-hist">
          {passos.map(([t, s, ok]) => <li key={t} className={ok ? 'ok' : ''}><i>{ok ? <Check size={10} strokeWidth={3} /> : null}</i><div><b>{t}</b><small>{s}</small></div></li>)}
        </ol>
      </div>
    </Tela>
  )
}

function MockProjeto() {
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h"><FolderKanban size={14} />Reforma da sala Kids</div>
        <small className="tm-cap">Etapas · 3 de 5</small>
        <div className="tm-barra"><i style={{ width: '60%' }} /></div>
        <small className="tm-cap">Gasto · R$ 9.630 de R$ 18.000</small>
        <div className="tm-barra gasto"><i style={{ width: '53%' }} /></div>
        {[['Drywall', 'green', 'Concluída'], ['Elétrica', 'blue', 'Em execução'], ['Pintura', '', 'Agendada'], ['TV e projetor', 'amber', 'Aguardando material']].map(([n, c, s]) => (
          <div key={n} className="tm-row"><Esp c={COR.pbv} /><span className="grow">{n}</span><span className={`tm-tag ${c}`}>{s}</span></div>
        ))}
      </div>
    </Tela>
  )
}

function MockMaterial({ foco }: { foco?: number }) {
  const etapas = ['Pedido', 'Análise', 'Comprado', 'Chegou', 'Retirado']
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h"><ShoppingCart size={14} />Cabos 2,5 mm e 8 tomadas <span className="grow" /><b>R$ 980</b></div>
        <div className="tm-trilho">
          {etapas.map((e, i) => <div key={e} className={i <= (foco ?? 3) ? 'ok' : ''}><i>{i <= (foco ?? 3) ? <Check size={10} strokeWidth={3} /> : null}</i><small>{e}</small></div>)}
        </div>
      </div>
      <div className="tm-card tm-desvio">
        <Gavel size={15} /><div><b>Acima de R$ 5.000?</b><small>O pedido vai para a decisão do conselho antes da compra.</small></div>
      </div>
    </Tela>
  )
}

function MockPreventiva() {
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h"><CalendarClock size={14} />Limpeza dos filtros do ar <span className="tm-tag">todo mês</span></div>
        <div className="tm-cal">
          {Array.from({ length: 35 }, (_, i) => <i key={i} className={i === 5 || i === 30 ? 'gera' : i === 12 ? 'faz' : ''} />)}
        </div>
        <div className="tm-legenda"><span><i className="gera" />tarefa criada sozinha</span><span><i className="faz" />dia da manutenção</span></div>
      </div>
    </Tela>
  )
}

function MockRelatorio() {
  const v = [42, 58, 35, 70, 52, 88]
  return (
    <Tela>
      <div className="tm-kpis tres">
        {[['Serviços feitos', '48'], ['Gasto em material', 'R$ 14,2 mil'], ['Mão de obra', 'R$ 6,8 mil']].map(([l, x]) => <div key={l} className="tm-kpi"><small>{l}</small><b>{x}</b></div>)}
      </div>
      <div className="tm-card">
        <div className="tm-h">Gasto por mês</div>
        <div className="tm-barras">{v.map((h, i) => <div key={i}><i style={{ height: `${h}%`, animationDelay: `${i * 0.08}s` }} /><small>{['jul', 'ago', 'set', 'out', 'nov', 'dez'][i]}</small></div>)}</div>
      </div>
    </Tela>
  )
}

function MockEquipe() {
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h"><Users size={14} />Equipe</div>
        {[['Ronaldo', 'Elétrica · prestador', true], ['Miriam', 'Serviços gerais · Ponte BV', true], ['Felipe', 'Drywall · sem acesso', false]].map(([n, s, acesso]) => (
          <div key={n as string} className="tm-row">
            <span className="tm-av">{(n as string)[0]}</span>
            <span className="grow"><b>{n}</b><small>{s}</small></span>
            {acesso ? <span className="tm-btn zap"><MessageCircle size={11} />Enviar acesso</span> : <span className="tm-tag">Gestão registra</span>}
          </div>
        ))}
      </div>
    </Tela>
  )
}

function MockBusca() {
  return (
    <Tela>
      <div className="tm-busca"><Search size={14} /><span>bebedouro</span><kbd>Ctrl K</kbd></div>
      <div className="tm-card">
        {['Higienização dos bebedouros · Ponte BV', 'Troca do filtro do bebedouro · Pátio'].map((t) => <div key={t} className="tm-row"><LayoutList size={13} /><span className="grow">{t}</span></div>)}
      </div>
      <div className="tm-card tm-aviso"><span className="tm-sino"><Bell size={14} /><i>3</i></span><div><b>Miriam reportou um vazamento</b><small>há 2 horas · Ponte BV</small></div></div>
    </Tela>
  )
}

function MockAnalise() {
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h">Pedido de material <span className="tm-tag amber">Para analisar</span></div>
        <div className="tm-pedido"><b>Cabos 6 mm, disjuntores e eletrodutos</b><small>Ronaldo · Climatização do auditório</small><div className="tm-valor">R$ 2.300</div></div>
        <div className="tm-acoes"><span className="tm-btn ok big"><Check size={12} />Aprovar</span><span className="tm-btn big">Ajustar valor</span><span className="tm-btn red big">Recusar</span></div>
      </div>
    </Tela>
  )
}

function MockConselho() {
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h"><Gavel size={14} />Pauta do conselho</div>
        <div className="tm-pedido"><b>4 aparelhos split 36.000 BTUs</b><small>3 orçamentos anexados · acima de R$ 5.000</small><div className="tm-valor">R$ 27.600</div></div>
        <div className="tm-acoes"><span className="tm-btn ok big on">Aprovado</span><span className="tm-btn big">Recusado</span></div>
        <small className="tm-cap">Ata da reunião</small>
        <div className="tm-input tm-ata"><Linha w={90} /><Linha w={70} /></div>
      </div>
    </Tela>
  )
}

function MockCompra() {
  return (
    <Tela>
      <div className="tm-card tm-form">
        <div className="tm-h">Registrar compra</div>
        <div className="tm-dois">
          <div><small>Fornecedor</small><div className="tm-input">Tintas Recife</div></div>
          <div><small>Valor pago</small><div className="tm-input">R$ 760,00</div></div>
        </div>
        <small>Previsão de entrega</small>
        <div className="tm-input">sexta, 11/12</div>
      </div>
      <div className="tm-card tm-atraso"><AlertTriangle size={14} /><div><b>Cabo Cat6 · entrega atrasada</b><small>A previsão era há 2 dias</small></div></div>
    </Tela>
  )
}

function MockPagar() {
  return (
    <Tela>
      <div className="tm-card">
        <div className="tm-h"><Wallet size={14} />Mão de obra a pagar</div>
        {[['Lavagem do estacionamento', 'Junior · concluída', 'R$ 250', 'pagar'], ['Configurar switch e Wi-Fi', 'Luis · concluída', 'R$ 400', 'conferir'], ['Drywall da sala Kids', 'Felipe · conferida', 'R$ 2.400', 'pago']].map(([t, s, v, e]) => (
          <div key={t} className="tm-row">
            <span className="grow"><b>{t}</b><small>{s}</small></span><b>{v}</b>
            {e === 'pago' ? <span className="tm-tag green">Pago</span> : e === 'conferir' ? <span className="tm-tag amber">Aguarda conferência</span> : <span className="tm-btn pri">Pagar</span>}
          </div>
        ))}
      </div>
    </Tela>
  )
}

function MockRecebimento() {
  return (
    <Tela>
      <div className="tm-card tm-form">
        <div className="tm-h"><Box size={14} />Chegou: Tinta acrílica lavável</div>
        <small>Onde foi guardado?</small>
        <div className="tm-input">Almoxarifado · Portal BV ▾</div>
        <small>Quem recebeu</small>
        <div className="tm-input">Miriam</div>
        <span className="tm-btn pri big"><Check size={12} />Confirmar chegada</span>
      </div>
      <div className="tm-card tm-aviso"><span className="tm-sino"><Bell size={14} /></span><div><b>Lucas foi avisado</b><small>"Seu material chegou e está no Portal BV"</small></div></div>
    </Tela>
  )
}

function CelTopo({ nome = 'Ronaldo' }: { nome?: string }) {
  return <div className="tm-cel-topo"><small>Segunda, 7 de dezembro</small><b>Olá, {nome}</b></div>
}

function MockCelHoje() {
  return (
    <Tela cel>
      <CelTopo />
      <div className="tm-cel-corpo">
        <div className="tm-tarefa"><Esp c={COR.pat} /><div className="grow"><b>Trocar lâmpadas do estacionamento</b><small>O Pátio · tarde</small></div></div>
        <div className="tm-tarefa"><Esp c={COR.pbv} /><div className="grow"><b>Rede elétrica da sala Kids</b><small>Ponte BV · manhã · com Emanuel</small><span className="tm-tag blue tm-tag-l">Em execução</span></div></div>
      </div>
      <div className="tm-cel-abas"><Home size={13} className="on" /><CalendarDays size={13} /><Box size={13} /><Bell size={13} /></div>
    </Tela>
  )
}

function MockCelExecutar() {
  return (
    <Tela cel>
      <CelTopo />
      <div className="tm-cel-corpo">
        <div className="tm-tarefa tm-col"><div className="tm-linha"><Esp c={COR.pat} /><b>Trocar lâmpadas do estacionamento</b></div><small>O Pátio · tarde</small>
          <div className="tm-acoes"><span className="tm-btn pri big pulsa"><Play size={11} />Iniciar</span></div>
        </div>
        <div className="tm-tarefa tm-col"><div className="tm-linha"><Esp c={COR.pra} /><b>Rejunte do banheiro</b></div><small>Ponte RA · em execução</small>
          <div className="tm-acoes"><span className="tm-btn ok big"><Camera size={11} />Concluir com foto</span></div>
        </div>
      </div>
    </Tela>
  )
}

function MockCelNaoConsegui() {
  return (
    <Tela cel>
      <CelTopo />
      <div className="tm-cel-corpo">
        <div className="tm-tarefa tm-col"><b>Instalar tomadas na recepção</b><small>O Pátio · manhã</small>
          <small className="tm-cap">Por que não deu?</small>
          <div className="tm-input">Faltou energia no prédio. Precisa desligar o quadro com aviso.</div>
          <div className="tm-acoes"><span className="tm-btn big"><Undo2 size={11} />Devolver para a Gestão</span></div>
        </div>
      </div>
    </Tela>
  )
}

function MockCelMaterial() {
  return (
    <Tela cel>
      <CelTopo />
      <div className="tm-cel-corpo">
        <div className="tm-tarefa tm-col"><b>Cabos e 8 tomadas</b><small>Rede elétrica da sala Kids</small>
          <div className="tm-trilho mini">{['Pedido', 'Aprovado', 'Comprado', 'Chegou'].map((e, i) => <div key={e} className={i < 3 ? 'ok' : ''}><i>{i < 3 ? <Check size={9} strokeWidth={3} /> : null}</i><small>{e}</small></div>)}</div>
        </div>
        <span className="tm-btn pri big"><Plus size={11} />Pedir material</span>
      </div>
    </Tela>
  )
}

function MockCelSemana() {
  const dias: [string, string, string[]][] = [['Seg', '7', [COR.pat, COR.pbv]], ['Ter', '8', [COR.pbv]], ['Qua', '9', []], ['Qui', '10', [COR.pra]], ['Sex', '11', [COR.tbv, COR.pat]]]
  return (
    <Tela cel>
      <CelTopo />
      <div className="tm-cel-corpo">
        {dias.map(([d, n, cs]) => (
          <div key={d} className="tm-dia"><span><small>{d}</small><b>{n}</b></span><div className="grow">{cs.length ? cs.map((c, i) => <i key={i} style={{ background: c }} />) : <small>Livre</small>}</div></div>
        ))}
      </div>
    </Tela>
  )
}

function MockCelReportar() {
  return (
    <Tela cel>
      <CelTopo nome="Miriam" />
      <div className="tm-cel-corpo">
        <div className="tm-tarefa tm-col"><b><AlertTriangle size={12} /> Reportar um problema</b>
          <div className="tm-foto grande"><Camera size={18} /></div>
          <div className="tm-input">Vazamento na pia do banheiro feminino</div>
          <div className="tm-input">Ponte Boa Viagem ▾</div>
          <div className="tm-acoes"><span className="tm-btn pri big">Enviar para a Gestão</span></div>
        </div>
      </div>
    </Tela>
  )
}

function MockCelAvisos() {
  return (
    <Tela cel>
      <CelTopo />
      <div className="tm-cel-corpo">
        {[['Você foi escalado: Lâmpadas do estacionamento', 'há 2 horas'], ['Seu pedido chegou: cabos e tomadas', 'ontem'], ['Pedido aprovado pelo financeiro', 'sexta']].map(([t, s], i) => (
          <div key={t} className={`tm-notif ${i === 0 ? 'novo' : ''}`}><i /><div><b>{t}</b><small>{s}</small></div></div>
        ))}
      </div>
      <div className="tm-cel-abas"><Home size={13} /><CalendarDays size={13} /><Box size={13} /><Bell size={13} className="on" /></div>
    </Tela>
  )
}

/* ---------- conteúdo de cada trilha ---------- */

const FLUXO: Slide = {
  titulo: 'Como o trabalho anda',
  texto: 'Todo serviço segue o mesmo caminho: alguém pede, a Gestão agenda, a equipe executa, a Gestão confere e, se for o caso, o financeiro paga. Quando falta material, o pedido segue um caminho próprio até chegar.',
  dicas: ['Cada passo fica registrado com quem fez e quando.', 'Todos que precisam saber recebem um aviso na hora.'],
  mock: <MockFluxo />,
}

const TRILHAS: Record<Trilha, Slide[]> = {
  gestao: [
    FLUXO,
    { titulo: 'Comece o dia pelo Painel', onde: 'Menu · Painel', mock: <MockPainel />,
      texto: 'Os números do dia e uma lista do que precisa de você: conflitos de agenda, demandas novas, serviços para conferir e material parado.',
      dicas: ['Cada item tem o botão para resolver ali mesmo.', 'O número vermelho no menu mostra quantos conflitos existem.'] },
    { titulo: 'Abra uma demanda', onde: 'Botão "+ Nova demanda", em qualquer tela', mock: <MockNovaDemanda />,
      texto: 'Diga o espaço, o que precisa ser feito, a especialidade e a prioridade. Uma foto ajuda quem vai executar.',
      dicas: ['A equipe também pode reportar problemas pelo celular. As demandas chegam aqui para você agendar.'] },
    { titulo: 'Escale na Agenda da equipe', onde: 'Menu · Agenda da equipe', mock: <MockAgenda />,
      texto: 'Cada linha é uma pessoa e cada cor é um espaço. Arraste uma tarefa para outro dia ou outra pessoa para remarcar.',
      dicas: ['O sistema avisa em vermelho quando a pessoa já está em outro endereço ou quando há culto no espaço.', 'A faixa "A agendar" guarda o que ainda não tem data.', 'No celular, a agenda mostra um dia por vez.'] },
    { titulo: 'Acompanhe e confira', onde: 'Toque em qualquer tarefa', mock: <MockAndamento />,
      texto: 'A tarefa mostra o histórico completo: quem pediu, quem agendou, quando começou e a foto da conclusão.',
      dicas: ['Para serviços de prestador, confira antes de liberar o pagamento.', 'Se a pessoa não conseguir fazer, a tarefa volta para você com o motivo.'] },
    { titulo: 'Agrupe obras em projetos', onde: 'Menu · Projetos e obras', mock: <MockProjeto />,
      texto: 'Uma obra maior vira um projeto com várias etapas. Você vê o avanço e o gasto contra o orçamento.',
      dicas: ['O gasto soma o material comprado e a mão de obra paga.'] },
    { titulo: 'O caminho do material', onde: 'Menu · Compras', mock: <MockMaterial />,
      texto: 'O profissional pede, o financeiro analisa e compra, quem recebe confirma onde guardou e o profissional retira. A tarefa espera o material chegar.',
      dicas: ['Pedidos acima de R$ 5.000 passam pelo conselho.'] },
    { titulo: 'Manutenção preventiva', onde: 'Menu · Preventivas', mock: <MockPreventiva />,
      texto: 'Cadastre o que se repete, como filtros de ar, extintores ou a revisão do som. O sistema cria a tarefa sozinho com a antecedência que você escolher.',
      dicas: ['Nada de depender da memória de alguém.'] },
    { titulo: 'Relatórios', onde: 'Menu · Relatórios', mock: <MockRelatorio />,
      texto: 'Quanto foi gasto em cada espaço e em cada mês, separando material e mão de obra, com a lista de cada lançamento.' },
    { titulo: 'Equipe e acessos', onde: 'Menu · Equipe', mock: <MockEquipe />,
      texto: 'Cadastre as pessoas e envie o link de acesso pelo WhatsApp. Ninguém precisa de senha: o login é pelo nome e um código.',
      dicas: ['Quem não usa celular (prestador sem acesso) aparece na agenda. A Gestão registra o trabalho dele.', 'Os códigos de login pedidos pela equipe também aparecem aqui.'] },
    { titulo: 'Busca e avisos', onde: 'Lupa e sino, no topo', mock: <MockBusca />,
      texto: 'A lupa (ou Ctrl+K) encontra qualquer tarefa, inclusive as antigas. O sino mostra o que aconteceu desde a última vez.' },
  ],
  financeiro: [
    { ...FLUXO, titulo: 'Onde o financeiro entra', texto: 'O financeiro cuida de duas pontas: o material que a equipe pede e o pagamento da mão de obra dos prestadores depois que o serviço é feito.' },
    { titulo: 'Analise os pedidos', onde: 'Menu · Compras', mock: <MockAnalise />,
      texto: 'Cada pedido mostra o que é, quem pediu, para qual tarefa e o valor estimado. Aprove, ajuste o valor ou recuse explicando o motivo.',
      dicas: ['Quem pediu é avisado da decisão na hora.', 'O número no menu mostra quantos pedidos esperam você.'] },
    { titulo: 'Acima do limite, vai ao conselho', onde: 'Menu · Compras', mock: <MockMaterial foco={1} />,
      texto: 'Pedidos acima de R$ 5.000 não são aprovados direto: entram na pauta do conselho. Depois da decisão, a compra segue normalmente.' },
    { titulo: 'Registre a compra', onde: 'Menu · Compras', mock: <MockCompra />,
      texto: 'Informe o fornecedor, o valor pago e a previsão de entrega. Quem recebe o material já fica esperando.',
      dicas: ['Se a previsão passar sem o material chegar, o pedido aparece como atrasado.'] },
    { titulo: 'Pague a mão de obra', onde: 'Menu · Compras · Mão de obra', mock: <MockPagar />,
      texto: 'Serviços de prestador concluídos aparecem com o valor combinado. Os que exigem conferência só são liberados depois que a Gestão confere.' },
    { titulo: 'Acompanhe os gastos', onde: 'Menu · Relatórios e Projetos', mock: <MockRelatorio />,
      texto: 'Veja o gasto por espaço e por mês, e em cada projeto o gasto comparado ao orçamento da obra.' },
  ],
  secretaria: [
    { titulo: 'Recebimentos', onde: 'Menu · Recebimentos', mock: <MockRecebimento />,
      texto: 'Quando o material comprado chegar, confirme aqui e diga onde ficou guardado. O profissional é avisado na hora e sabe onde buscar.',
      dicas: ['O número no menu mostra o que está para chegar.'] },
    { titulo: 'Decisões do conselho', onde: 'Menu · Decisões do conselho', mock: <MockConselho />,
      texto: 'Compras acima do limite esperam o conselho. Monte a pauta da reunião e registre a decisão e a ata.',
      dicas: ['Aprovada, a compra volta para o financeiro. Recusada, quem pediu é avisado.'] },
    { titulo: 'Veja a agenda da equipe', onde: 'Menu · Agenda da equipe', mock: <MockAgenda />,
      texto: 'Saiba quem vai estar em cada espaço e quando, para receber a equipe e avisar quem precisa.' },
  ],
  profissional: [
    { titulo: 'Suas tarefas de hoje', onde: 'Aba Hoje', mock: <MockCelHoje />,
      texto: 'Ao abrir o app, você vê o que tem para fazer hoje, onde e em que horário. A cor mostra o espaço.' },
    { titulo: 'Inicie e conclua com foto', onde: 'Toque na tarefa', mock: <MockCelExecutar />,
      texto: 'Toque em Iniciar quando chegar ao local. Ao terminar, toque em Concluir e tire uma foto do serviço pronto.',
      dicas: ['A Gestão acompanha tudo em tempo real, sem precisar ligar para você.'] },
    { titulo: 'Não conseguiu fazer?', onde: 'Na tarefa · Não consegui', mock: <MockCelNaoConsegui />,
      texto: 'Explique o motivo em poucas palavras. A tarefa volta para a Gestão remarcar, sem ficar esquecida.' },
    { titulo: 'Peça material', onde: 'Na tarefa ou na aba Material', mock: <MockCelMaterial />,
      texto: 'Faltou alguma coisa? Peça pelo app e acompanhe: aprovado, comprado e chegou. Quando chegar, você é avisado de onde está guardado.' },
    { titulo: 'Sua semana', onde: 'Aba Minha semana', mock: <MockCelSemana />,
      texto: 'Veja onde você vai estar nos próximos dias para se programar.' },
    { titulo: 'Viu um problema? Reporte', onde: 'Botão "Reportar um problema"', mock: <MockCelReportar />,
      texto: 'Tire uma foto, escreva o que viu e escolha o espaço. Vira uma demanda para a Gestão na hora.' },
    { titulo: 'Fique de olho nos avisos', onde: 'Aba Avisos', mock: <MockCelAvisos />,
      texto: 'Tarefa nova, mudança de horário, material que chegou: tudo aparece aqui e, com o app instalado, também como notificação no celular.' },
  ],
}

/* ---------- tutorial ---------- */

function Tutorial({ trilhas, fechar }: { trilhas: Trilha[]; fechar: () => void }) {
  const { eu } = useAuth()
  const demo = useDemo()
  const [trilha, setTrilha] = useState<Trilha>(trilhas[0])
  const [i, setI] = useState(0)
  const slides = TRILHAS[trilha]
  const total = slides.length + 1   // + tela final
  const final = i === slides.length
  const s = slides[i]
  const proxima = trilhas[trilhas.indexOf(trilha) + 1]

  const ir = useCallback((d: number) => setI((n) => Math.max(0, Math.min(total - 1, n + d))), [total])
  const trocar = (t: Trilha) => { setTrilha(t); setI(0) }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar()
      if (e.key === 'ArrowRight') ir(1)
      if (e.key === 'ArrowLeft') ir(-1)
    }
    document.addEventListener('keydown', f)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', f); document.body.style.overflow = '' }
  }, [fechar, ir])

  // Deslizar o dedo para os lados troca de passo
  const toque = useRef<number | null>(null)
  const avancar = useRef<HTMLButtonElement>(null)
  useEffect(() => { avancar.current?.focus() }, [i, trilha])

  return (
    <div className="tut-ov" role="dialog" aria-modal="true" aria-label="Tutorial">
      <div className="tut"
        onTouchStart={(e) => { toque.current = e.touches[0].clientX }}
        onTouchEnd={(e) => {
          if (toque.current == null) return
          const dx = e.changedTouches[0].clientX - toque.current
          if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1)
          toque.current = null
        }}>
        <header className="tut-topo">
          <span className="tut-marca"><GraduationCap size={17} />Tutorial</span>
          {trilhas.length > 1 && (
            <div className="tut-trilhas" role="tablist">
              {trilhas.map((t) => <button key={t} role="tab" aria-selected={t === trilha} className={t === trilha ? 'on' : ''} onClick={() => trocar(t)}>{NOME[t]}</button>)}
            </div>
          )}
          <span className="spacer" />
          <button className="tut-fechar" onClick={fechar} aria-label="Fechar tutorial"><X size={18} /></button>
        </header>
        <div className="tut-barra"><i style={{ width: `${((i + 1) / total) * 100}%` }} /></div>

        {!final ? (
          <div className="tut-slide" key={trilha + i}>
            <div className="tut-mock">{s.mock}</div>
            <div className="tut-texto">
              <small className="tut-passo">{NOME[trilha]} · {i + 1} de {slides.length}</small>
              <h2>{i === 0 && trilha === trilhas[0] ? <>{primeiroNome(eu?.nome ?? '')}, {s.titulo.charAt(0).toLowerCase() + s.titulo.slice(1)}</> : s.titulo}</h2>
              <p>{s.texto}</p>
              {s.dicas && <ul>{s.dicas.map((d, k) => <li key={k}><Check size={14} strokeWidth={3} />{d}</li>)}</ul>}
              {s.onde && <div className="tut-onde"><ArrowRight size={13} />Onde fica: <b>{s.onde}</b></div>}
            </div>
          </div>
        ) : (
          <div className="tut-slide tut-fim" key={trilha + 'fim'}>
            <div className="tut-texto">
              <div className="tut-selo"><CheckCheck size={28} /></div>
              <h2>{proxima ? `Pronto: ${NOME[trilha]} visto` : 'Tudo pronto!'}</h2>
              <p>Sempre que quiser rever, toque no botão <span className="tut-mini"><GraduationCap size={13} /></span> pulsando no canto da tela.</p>
              {demo && <p className="tut-demo">Está na demonstração? Use o <b>Roteiro</b> na faixa amarela para praticar com os dados de exemplo, e <b>Trocar pessoa</b> para ver o sistema pelos olhos de outra função.</p>}
            </div>
          </div>
        )}

        <footer className="tut-rodape">
          <div className="tut-pontos" aria-hidden>
            {Array.from({ length: total }, (_, k) => <button key={k} tabIndex={-1} className={k === i ? 'on' : k < i ? 'feito' : ''} onClick={() => setI(k)} />)}
          </div>
          <span className="spacer" />
          {i > 0 && <button className="btn lg ghost" onClick={() => ir(-1)} aria-label="Voltar"><ArrowLeft size={17} /></button>}
          {!final && i === 0 && <button className="btn lg ghost" onClick={fechar}>Pular</button>}
          {!final && <button ref={avancar} className="btn lg pri" onClick={() => ir(1)}>{i === slides.length - 1 ? 'Concluir' : 'Próximo'}<ArrowRight size={17} /></button>}
          {final && proxima && <button className="btn lg" onClick={fechar}>Fechar</button>}
          {final && proxima && <button ref={avancar} className="btn lg pri" onClick={() => trocar(proxima)}>Ver {NOME[proxima]}<ArrowRight size={17} /></button>}
          {final && !proxima && <button ref={avancar} className="btn lg pri" onClick={fechar}>Começar a usar<ArrowRight size={17} /></button>}
        </footer>
      </div>
    </div>
  )
}

/** Botão pulsando que abre o tutorial; na primeira vez da pessoa neste aparelho, abre sozinho */
export function BotaoTutorial() {
  const { eu } = useAuth()
  const [aberto, setAberto] = useState(false)
  const trilhas = ORDEM.filter((t) => eu?.papeis.includes(t))
  useEffect(() => {
    if (!eu || localStorage.getItem(chave(eu.id))) return
    const t = setTimeout(() => setAberto(true), 500)
    return () => clearTimeout(t)
  }, [eu])
  const fechar = useCallback(() => {
    setAberto(false)
    if (eu) localStorage.setItem(chave(eu.id), new Date().toISOString())
  }, [eu])
  if (!eu || !trilhas.length) return null
  return (
    <>
      <button className="tut-fab" onClick={() => setAberto(true)} aria-label="Abrir o tutorial" title="Tutorial: como usar o sistema">
        <GraduationCap size={20} /><span>Tutorial</span>
      </button>
      {aberto && <Tutorial trilhas={trilhas} fechar={fechar} />}
    </>
  )
}
