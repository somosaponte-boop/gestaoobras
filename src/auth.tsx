import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { PESSOA_COLS, comContatos, supabase, type Pessoa } from './lib/supabase'
import { desligarAoSair } from './lib/push'

type Auth = {
  sessao: Session | null
  eu: Pessoa | null
  pronto: boolean
  tem: (papel: string) => boolean
  adm: boolean
  sair: () => Promise<void>
}
const Ctx = createContext<Auth>(null as unknown as Auth)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [lido, setLido] = useState(false)
  const qc = useQueryClient()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSessao(data.session); setLido(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = sessao?.user.id
  const q = useQuery({
    queryKey: ['eu', uid], enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from('pessoas').select(PESSOA_COLS).eq('user_id', uid!).maybeSingle()
      if (error) throw error
      return data ? (await comContatos([data]))[0] : null
    },
  })
  const eu = q.data ?? null
  const tem = (p: string) => !!eu?.papeis.includes(p)

  const valor: Auth = {
    sessao, eu,
    pronto: lido && (!uid || !q.isLoading),
    tem,
    adm: tem('gestao') || tem('financeiro') || tem('secretaria'),
    sair: async () => { await desligarAoSair(); await supabase.auth.signOut(); qc.clear() },
  }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
