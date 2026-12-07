import { useMemo, useState } from 'react'
import { Box, Search, Wrench } from 'lucide-react'
import { useBase } from '../lib/dados'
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
    return { tarefas: tarefas.slice(0, 25), compras: compras.slice(0, 15) }
  }, [q, b.tarefas, b.compras]) // eslint-disable-line react-hooks/exhaustive-deps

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
