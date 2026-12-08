import { lazy, type ComponentType } from 'react'

const CHAVE = 'obras-ponte-recarregou'

/**
 * lazy() que sobrevive a deploy novo: se o pedaço do app que a tela precisa
 * não existe mais (versão antiga aberta), recarrega a página uma vez para pegar a versão atual.
 */
export function carregar<T extends ComponentType<any>>(importar: () => Promise<{ default: T }>) {
  return lazy(() =>
    importar().then(
      (m) => { sessionStorage.removeItem(CHAVE); return m },
      (erro) => {
        if (!sessionStorage.getItem(CHAVE)) {
          sessionStorage.setItem(CHAVE, '1')
          location.reload()
          return new Promise<never>(() => {})
        }
        throw erro
      },
    ),
  )
}
