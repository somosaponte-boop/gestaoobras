// Registro de erros do app: o que quebra no celular de alguém chega para a Gestão
// (Configurações → Erros do app). Fica no próprio Supabase, sem serviço externo.
import { supabase } from './supabase'

/** Versão publicada (commit), para saber se o erro é de uma versão antiga */
export const VERSAO = __VERSAO__

// Ruídos do navegador que não são defeito do app
const IGNORAR = [/ResizeObserver loop/i, /Failed to fetch/i, /NetworkError/i, /Load failed/i, /AbortError/i, /network connection was lost/i,
  /Importing a module script failed/i, /dynamically imported module/i]
const enviados = new Map<string, number>()

export function registrarErro(e: unknown, extra?: string) {
  try {
    const err = e instanceof Error ? e : new Error(typeof e === 'string' ? e : JSON.stringify(e))
    const msg = (err.name && err.name !== 'Error' ? err.name + ': ' : '') + err.message
    if (!navigator.onLine || IGNORAR.some((r) => r.test(msg))) return
    // o mesmo erro só uma vez por minuto neste aparelho
    const agora = Date.now()
    if ((enviados.get(msg) ?? 0) > agora - 60_000) return
    enviados.set(msg, agora)
    void supabase.rpc('registrar_erro', {
      p_mensagem: msg.slice(0, 500),
      p_pilha: ((err.stack ?? '') + (extra ? '\n\n' + extra : '')).slice(0, 4000) || undefined,
      p_rota: location.pathname.slice(0, 200),
      p_agente: navigator.userAgent.slice(0, 300),
      p_versao: VERSAO,
    }).then(() => {}, () => {})
  } catch { /* registrar o erro nunca pode quebrar o app */ }
}

/** Erros soltos (fora do React) e promessas rejeitadas sem tratamento */
export function capturarErrosGlobais() {
  window.addEventListener('error', (ev) => registrarErro(ev.error ?? ev.message))
  window.addEventListener('unhandledrejection', (ev) => registrarErro(ev.reason))
}
