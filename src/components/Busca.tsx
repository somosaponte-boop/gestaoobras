import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Box, Search, Wrench } from 'lucide-react'
import { JANELA_DIAS, useBase } from '../lib/dados'
import { supabase, type Tarefa } from '../lib/supabase'
import { datasTxt, pessoasDa } from '../lib/regras'
import { dinheiro } from '../lib/format'
import { valorCompra } from '../lib/regras'
import { CTag, EspTag, MH, StTag, clicavel, useUI } from './ui'
import { TarefaDetalhe } from './modais'

/** Sem acento e minúsculo, para comparar "eletrica" com "Elétrica" */
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Busca em tarefas e pedidos de material por qualquer palavra */
export function Busca() {
  const b = useBase()
  const { abrir } = useUI()
  const [q, setQ] = useState('')
  const termos = norm(q).split(/\s+/).filter((x) => x.length >= 2)

  // Concluídas antigas (fora dos 90 dias carregados): procura no banco pelo título e descrição
  const [qAtraso, setQAtraso] = useState('')
  useEffect(() => { const t = setTimeout(() => setQAtraso(q), 400); return () => clearTimeout(t) }, [q])
  const palavras = qAtraso.split(/\s+/).map((x) => x.replace(/[,()*%"\\.:]/g, '')).filter((x) => x.length >= 3)
  const antigas = useQuery({
    queryKey: ['tarefas', 'busca', palavras.join(' ')], enabled: palavras.length > 0, staleTime: 60_000,
    queryFn: async () => {
      let qr = supabase.from('tarefas').select('*').eq('status', 'concluida')
        .lt('concluida_em', new Date(Date.now() - JANELA_DIAS * 864e5).toISOString().slice(0, 10))
      for (const w of palavras) qr = qr.or(`titulo.ilike.*${w}*,descricao.ilike.*${w}*`)
      const { data, error } = await qr.order('concluida_em', { ascending: false }).limit(15)
      if (error) throw error
      return data as Tarefa[]
    },
  })

  const res = useMemo(() => {
    if (!termos.length) return { tarefas: [], compras: [] }
    const bate = (txt: string) => { const n = norm(txt); return termos.every((t) => n.includes(t)) }
    const tarefas = b.tarefas.filter((t) => bate([
      t.titulo, t.descricao ?? '', b.esp(t.espaco_id)?.nome ?? '', b.esp(t.espaco_id)?.curto ?? '', b.especialidade(t.especialidade),
      ...pessoasDa(t).map((x) => b.pessoa(x)?.nome ?? ''), b.projeto(t.projeto_id)?.nome ?? '', t.motivo_cancelamento ?? '',
    ].join(' ')))
      // abertas primeiro, depois as mais recentes
      .sort((a, c) => Number(a.status === 'concluida') - Number(c.status === 'concluida') || c.created_at.localeCompare(a.created_at))
    const compras = b.compras.filter((c) => bate([c.itens, c.fornecedor ?? '', c.obs_financeiro ?? '', b.tarefa(c.tarefa_id)?.titulo ?? '', b.pessoa(c.solicitante_id)?.nome ?? ''].join(' ')))
    const ja = new Set(tarefas.map((t) => t.id))
    const velhas = (antigas.data ?? []).filter((t) => !ja.has(t.id) && !b.tarefa(t.id))
    return { tarefas: [...tarefas.slice(0, 25), ...velhas], compras: compras.slice(0, 15) }
  }, [q, b.tarefas, b.compras, antigas.data]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <MH titulo="Buscar" sub="Tarefas e pedidos de material · por título, espaço, pessoa, fornecedor…" />
      <div className="mb">
        <div className="busca-campo">
          <Search size={18} />
          <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: ar-condicionado pátio, Carlos, disjuntor" aria-label="Buscar" />
        </div>
        {termos.length > 0 && !res.tarefas.length && !res.compras.length && <div className="empty">Nada encontrado para “{q}”.</div>}
        {res.tarefas.length > 0 && (
          <div>
            <div className="sec-h"><h2>Tarefas</h2><span className="sub">{res.tarefas.length}{res.tarefas.length === 25 ? '+' : ''}</span></div>
            <div className="list">
              {res.tarefas.map((t) => (
                <div className="item busca-item" key={t.id} {...clicavel(() => abrir(<TarefaDetalhe id={t.id} />))}>
                  <div className="ico blue"><Wrench size={16} /></div>
                  <div className="grow">
                    <b>{t.titulo}</b>
                    <div className="small muted row" style={{ gap: 6 }}><EspTag e={b.esp(t.espaco_id)} />{datasTxt(t)}{t.pessoa_id && ' · ' + b.pessoa(t.pessoa_id)?.nome}</div>
                  </div>
                  <StTag t={t} />
                </div>
              ))}
            </div>
          </div>
        )}
        {res.compras.length > 0 && (
          <div>
            <div className="sec-h"><h2>Material</h2><span className="sub">{res.compras.length}</span></div>
            <div className="list">
              {res.compras.map((c) => (
                <div className="item busca-item" key={c.id} {...clicavel(() => abrir(<TarefaDetalhe id={c.tarefa_id} />))}>
                  <div className="ico amber"><Box size={16} /></div>
                  <div className="grow">
                    <b>{c.itens}</b>
                    <div className="small muted">{dinheiro(valorCompra(c))}{c.fornecedor && ' · ' + c.fornecedor} · para "{b.tarefa(c.tarefa_id)?.titulo ?? '—'}"</div>
                  </div>
                  <CTag c={c} />
                </div>
              ))}
            </div>
          </div>
        )}
        {!termos.length && <div className="small muted">Dica: aperte <kbd>Ctrl</kbd> + <kbd>K</kbd> (ou <kbd>⌘</kbd> + <kbd>K</kbd>) em qualquer tela para abrir a busca.</div>}
      </div>
    </>
  )
}
