// Botão pulsando que abre o tutorial. Na primeira vez da pessoa em cada aparelho, abre sozinho.
// O conteúdo (Tutorial.tsx) só é baixado quando o tutorial abre.
import { Suspense, useCallback, useEffect, useState } from 'react'
import { GraduationCap } from 'lucide-react'
import { useAuth } from '../auth'
import { carregar } from '../lib/carregar'
import type { Trilha } from './Tutorial'

const Tutorial = carregar(() => import('./Tutorial'))
const ORDEM: Trilha[] = ['gestao', 'financeiro', 'secretaria', 'profissional']
const chave = (id: string) => 'obras-ponte-tutorial-' + id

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
      {aberto && <Suspense fallback={null}><Tutorial trilhas={trilhas} fechar={fechar} /></Suspense>}
    </>
  )
}
