import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import { useTempoReal } from './lib/dados'
import { useEnvioDaFila } from './components/FilaAviso'
import { Carregando } from './components/ui'
import Login from './pages/Login'
import { Onboarding } from './components/Onboarding'
import Agenda from './pages/Agenda'
import Profissional from './pages/Profissional'
import { Espacos, Painel, ProjetoDetalhe, Projetos, TarefaRota, Tarefas } from './pages/Gestao'
import { Compras, Conselho, Pauta, Recebimentos } from './pages/Material'
import Preventivas from './pages/Preventivas'
import Relatorios from './pages/Relatorios'
import { Config, Equipe } from './pages/Cadastros'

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
  if (!eu.onboarding_em) return <Onboarding />

  const inicio = tem('gestao') ? '/painel' : tem('financeiro') ? '/compras' : tem('secretaria') ? '/recebimentos' : '/app'
  const so = (ok: boolean, el: React.ReactElement) => (ok ? el : <Navigate to={inicio} replace />)
  const g = tem('gestao'), f = tem('financeiro'), s = tem('secretaria')

  return (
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
      <Route path="*" element={<Navigate to={inicio} replace />} />
    </Routes>
  )
}
