import { Component, type ReactNode } from 'react'
import { registrarErro } from '../lib/erros'

/** Se uma tela quebrar, mostra um aviso com botão de recarregar (e registra o erro) em vez de tela branca */
export default class Falha extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false }
  static getDerivedStateFromError() { return { erro: true } }
  componentDidCatch(e: Error, info: { componentStack?: string | null }) { registrarErro(e, info.componentStack ?? undefined) }
  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div className="falha" role="alert">
        <div className="card pad">
          <h2>Algo deu errado nesta tela</h2>
          <p className="muted">O problema já foi registrado para a Gestão. Recarregar costuma resolver.</p>
          <div className="row">
            <button className="btn pri" onClick={() => location.reload()}>Recarregar</button>
            <button className="btn" onClick={() => { location.href = import.meta.env.BASE_URL }}>Ir para o início</button>
          </div>
        </div>
      </div>
    )
  }
}
