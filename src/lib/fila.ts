// Fila para obra sem sinal: o que o profissional faz sem internet fica guardado
// no aparelho (IndexedDB, que aceita fotos) e é enviado, na ordem, quando a conexão volta.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Base = { id: string; criado: number; tarefa_id: string; titulo: string }
export type Acao =
  | { tipo: 'status'; status: 'em_execucao' | 'concluida' }
  | { tipo: 'comentario'; texto: string }
  | { tipo: 'arquivo'; blob: Blob; mime: string; ext: string; tipoAnexo: string; compra_id?: string; autor_id: string | null }
export type ItemFila = Base & Acao
export type NovoItem = Omit<Base, 'id' | 'criado'> & Acao

const BANCO = 'obras-fila', LOJA = 'itens'

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA, { keyPath: 'id' })
    r.onsuccess = () => ok(r.result)
    r.onerror = () => erro(r.error)
  })
}
async function loja<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir()
  return new Promise((ok, erro) => {
    const req = fn(db.transaction(LOJA, modo).objectStore(LOJA))
    req.onsuccess = () => ok(req.result)
    req.onerror = () => erro(req.error)
  })
}

const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())

export async function enfileirar(itens: NovoItem[]) {
  let n = Date.now()
  for (const i of itens) await loja('readwrite', (s) => s.put({ ...i, id: crypto.randomUUID(), criado: n++ }))
  avisar()
}
export const listar = async () => (await loja<ItemFila[]>('readonly', (s) => s.getAll())).sort((a, b) => a.criado - b.criado)
const remover = (id: string) => loja('readwrite', (s) => s.delete(id))

/** O erro foi falta de internet (e não uma regra do sistema)? */
export const semRede = (e: unknown) =>
  !navigator.onLine || /Failed to fetch|NetworkError|Load failed|network|fetch failed|ERR_INTERNET/i.test(String((e as { message?: string })?.message ?? e))

async function executar(i: ItemFila) {
  if (i.tipo === 'status') {
    const { error } = await supabase.from('tarefas').update({ status: i.status }).eq('id', i.tarefa_id)
    if (error) throw error
  } else if (i.tipo === 'comentario') {
    const { error } = await supabase.from('historico').insert({ tarefa_id: i.tarefa_id, texto: i.texto })
    if (error) throw error
  } else {
    const path = `${i.tarefa_id}/${crypto.randomUUID()}.${i.ext}`
    const up = await supabase.storage.from('anexos').upload(path, i.blob, { contentType: i.mime })
    if (up.error) throw up.error
    const { error } = await supabase.from('anexos').insert({ tarefa_id: i.tarefa_id, compra_id: i.compra_id ?? null, path, tipo: i.tipoAnexo, autor_id: i.autor_id })
    if (error) throw error
  }
}

let rodando = false
/** Envia o que estiver guardado. Para no primeiro erro de rede; erro de regra descarta o item e é informado. */
export async function processarFila(): Promise<{ enviados: number; recusados: string[] }> {
  const r = { enviados: 0, recusados: [] as string[] }
  if (rodando || !navigator.onLine) return r
  rodando = true
  try {
    for (const i of await listar()) {
      try { await executar(i); await remover(i.id); r.enviados++ } catch (e) {
        if (semRede(e)) break
        await remover(i.id)
        r.recusados.push(`${i.titulo}: ${(e as { message?: string })?.message ?? e}`)
      }
    }
  } finally { rodando = false; avisar() }
  return r
}

/** Quantos itens esperam sinal (atualiza sozinho) */
export function useFila() {
  const [n, setN] = useState(0)
  useEffect(() => {
    const ler = () => { listar().then((l) => setN(l.length)).catch(() => setN(0)) }
    ler(); ouvintes.add(ler)
    return () => { ouvintes.delete(ler) }
  }, [])
  return n
}
