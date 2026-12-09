import { Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import { useTempoReal } from './lib/dados'
import { useEnvioDaFila } from './components/FilaAviso'
import { Carregando } from './components/ui'
import { carregar } from './lib/carregar'
import Login from './pages/Login'

// Cada tela é baixada só quando a pessoa abre (o celular da equipe de campo não baixa a parte da Gestão)
const Onboarding = carregar(() => import('./components/Onboarding').then((m) => ({ default: m.Onboarding })))
const Profissional = carregar(() => import('./pages/Profissional'))
const Agenda = carregar(() => import('./pages/Agenda'))
const Preventivas = carregar(() => import('./pages/Preventivas'))
const Relatorios = carregar(() => import('./pages/Relatorios'))
const gestao = () => import('./pages/Gestao')
const Painel = carregar(() => gestao().then((m) => ({ default: m.Painel })))
const Tarefas = carregar(() => gestao().then((m) => ({ default: m.Tarefas })))
const TarefaRota = carregar(() => gestao().then((m) => ({ default: m.TarefaRota })))
const Projetos = carregar(() => gestao().then((m) => ({ default: m.Projetos })))
const ProjetoDetalhe = carregar(() => gestao().then((m) => ({ default: m.ProjetoDetalhe })))
const Espacos = carregar(() => gestao().then((m) => ({ default: m.Espacos })))
const material = () => import('./pages/Material')
const Compras = carregar(() => material().then((m) => ({ default: m.Compras })))
const Recebimentos = carregar(() => material().then((m) => ({ default: m.Recebimentos })))
const Conselho = carregar(() => material().then((m) => ({ default: m.Conselho })))
const Pauta = carregar(() => material().then((m) => ({ default: m.Pauta })))
const cadastros = () => import('./pages/Cadastros')
const Equipe = carregar(() => cadastros().then((m) => ({ default: m.Equipe })))
const Config = carregar(() => cadastros().then((m) => ({ default: m.Config })))
const Implantacao = carregar(() => import('./pages/Implantacao'))

export default function App() {
  const { sessao, eu, pronto, tem, adm, sair } = useAuth()
  useTempoReal(!!eu)
  useEnvioDaFila(!!eu)

  if (!pronto) return <Carregando />
  if (!sessao) return <Login />
  if (!eu) {
    return (
      <div className="carregando" style={{ minHeight: '100dvh', textAlign: 'center', padding: 24 }}>
        <div><h2>Acesso não encontrado</h2><p className="muted">Seu cadastro foi desativado ou removido. Fale com a Gestão.</p>
          <button className="btn" onClick={sair}>Sair</button></div>
      </div>
    )
  }

  // Primeiro acesso: passo a passo de configuração antes de entrar
  if (!eu.onboarding_em) return <Suspense fallback={<Carregando />}><Onboarding /></Suspense>

  const inicio = tem('gestao') ? '/painel' : tem('financeiro') ? '/compras' : tem('secretaria') ? '/recebimentos' : '/app'
  const so = (ok: boolean, el: React.ReactElement) => (ok ? el : <Navigate to={inicio} replace />)
  const g = tem('gestao'), f = tem('financeiro'), s = tem('secretaria')

  return (
    <Suspense fallback={<Carregando />}>
    <Routes>
      <Route path="/" element={<Navigate to={inicio} replace />} />
      <Route path="/app" element={so(tem('profissional') || adm, <Profissional />)} />
      <Route path="/painel" element={so(g, <Painel />)} />
      <Route path="/agenda" element={so(adm, <Agenda />)} />
      <Route path="/tarefas" element={so(g, <Tarefas />)} />
      <Route path="/tarefas/:id" element={<TarefaRota voltar={g ? '/tarefas' : adm ? inicio : '/app'} />} />
      <Route path="/projetos" element={so(g || f, <Projetos />)} />
      <Route path="/projetos/:id" element={so(g || f, <ProjetoDetalhe />)} />
      <Route path="/compras" element={so(adm, <Compras />)} />
      <Route path="/recebimentos" element={so(g || s, <Recebimentos />)} />
      <Route path="/conselho" element={so(g || s, <Conselho />)} />
      <Route path="/conselho/pauta" element={so(g || s, <Pauta />)} />
      <Route path="/preventivas" element={so(g, <Preventivas />)} />
      <Route path="/relatorios" element={so(g || f, <Relatorios />)} />
      <Route path="/equipe" element={so(g, <Equipe />)} />
      <Route path="/espacos" element={so(g, <Espacos />)} />
      <Route path="/config" element={so(g, <Config />)} />
      <Route path="/implantacao" element={so(g, <Implantacao />)} />
      <Route path="*" element={<Navigate to={inicio} replace />} />
    </Routes>
    </Suspense>
  )
}
