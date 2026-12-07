import { useQueryClient } from '@tanstack/react-query'
import { PESSOA_COLS, supabase, msgErro, type Compra, type CompraUpdate, type PlanoInsert, type Tarefa, type TarefaInsert } from './supabase'
import { recarregar } from './dados'
import { useUI } from '../components/ui'
import { useAuth } from '../auth'

/** Reduz a foto antes de enviar (celular tira fotos de 4–8 MB) */
async function reduzir(arq: File, max = 1600): Promise<Blob> {
  if (!arq.type.startsWith('image/')) return arq
  const img = await createImageBitmap(arq).catch(() => null)
  if (!img) return arq
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const cv = document.createElement('canvas')
  cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k)
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
  return await new Promise((ok) => cv.toBlob((b) => ok(b ?? arq), 'image/jpeg', 0.82))
}

export function useAcoes() {
  const qc = useQueryClient()
  const { toast, fechar } = useUI()
  const { eu } = useAuth()

  /** Roda a operação, mostra erro amigável e atualiza as listas */
  async function rodar<T>(fn: () => PromiseLike<{ data?: T | null; error: unknown }>, chaves: string[], ok?: string, manter = false) {
    const { data, error } = await fn()
    if (error) { toast(msgErro(error), true); throw error }
    recarregar(qc, chaves)
    if (!manter) fechar()
    if (ok) toast(ok)
    return data as T
  }

  async function enviarFotos(fotos: File[], ref: { tarefa_id: string; compra_id?: string }, tipo = 'foto') {
    for (const f of fotos) {
      if (f.size > 10 * 1024 * 1024 && !f.type.startsWith('image/')) { toast('Arquivo acima de 10 MB.', true); continue }
      const blob = await reduzir(f)
      // Foto reduzida vira JPEG; o resto (ex.: PDF) vai como está
      const tipoFinal = blob.type || f.type || 'application/octet-stream'
      const ext = tipoFinal === 'image/jpeg' ? 'jpg' : (f.name.split('.').pop() ?? 'bin').toLowerCase()
      const path = `${ref.tarefa_id}/${crypto.randomUUID()}.${ext}`
      const up = await supabase.storage.from('anexos').upload(path, blob, { contentType: tipoFinal })
      if (up.error) { toast('Não foi possível enviar a foto.', true); continue }
      await supabase.from('anexos').insert({ ...ref, path, tipo, autor_id: eu?.id })
    }
    recarregar(qc, ['anexos'])
  }

  const T = ['tarefas', 'historico', 'notificacoes']
  const C = ['compras', 'tarefas', 'historico', 'notificacoes']

  return {
    enviarFotos,
    salvarTarefa: (d: TarefaInsert, id?: string | null) =>
      rodar(() => (id ? supabase.from('tarefas').update(d).eq('id', id).select().single() : supabase.from('tarefas').insert(d).select().single()),
        T, id ? 'Tarefa atualizada' : 'Demanda criada') as Promise<Tarefa>,
    excluirTarefa: (id: string) => rodar(() => supabase.from('tarefas').delete().eq('id', id), T, 'Tarefa excluída'),
    cancelarTarefa: (t: Tarefa, motivo: string) =>
      rodar(() => supabase.from('tarefas').update({ status: 'concluida', motivo_cancelamento: motivo }).eq('id', t.id), [...T, 'compras'], 'Tarefa cancelada'),
    iniciar: (t: Tarefa) => rodar(() => supabase.from('tarefas').update({ status: 'em_execucao' }).eq('id', t.id), T, 'Tarefa iniciada', true),
    concluir: async (t: Tarefa, obs: string, fotos: File[]) => {
      if (fotos.length) await enviarFotos(fotos, { tarefa_id: t.id }, 'conclusao')
      if (obs.trim()) await supabase.from('historico').insert({ tarefa_id: t.id, texto: 'Observação: ' + obs.trim() })
      return rodar(() => supabase.from('tarefas').update({ status: 'concluida' }).eq('id', t.id), T, 'Tarefa concluída')
    },
    naoConsegui: (t: Tarefa, motivo: string) =>
      rodar(() => supabase.rpc('nao_consegui', { p_tarefa: t.id, p_motivo: motivo }), T, 'Devolvida para a Gestão remarcar'),
    conferir: (t: Tarefa, ok: boolean, obs: string) =>
      rodar(() => supabase.rpc('conferir_tarefa', { p_tarefa: t.id, p_ok: ok, p_obs: obs || undefined }), T, ok ? 'Serviço aprovado' : 'Ajuste pedido · tarefa reaberta'),
    pagarServico: (t: Tarefa) =>
      rodar(() => supabase.rpc('pagar_servico', { p_tarefa: t.id }), T, 'Pagamento registrado'),
    gerarPreventivas: () =>
      rodar<number>(() => supabase.rpc('gerar_preventivas'), [...T, 'planos'], undefined, true),
    salvarPlano: (d: PlanoInsert, id?: string | null) =>
      rodar(() => (id ? supabase.from('planos_manutencao').update(d).eq('id', id) : supabase.from('planos_manutencao').insert(d)), ['planos'], id ? 'Plano atualizado' : 'Plano criado'),
    removerPlano: (id: string) => rodar(() => supabase.from('planos_manutencao').delete().eq('id', id), ['planos'], 'Plano removido'),
    comentar: (tarefaId: string, texto: string) =>
      rodar(() => supabase.from('historico').insert({ tarefa_id: tarefaId, texto }), ['historico'], undefined, true),
    reportar: async (d: { titulo: string; espaco_id: string; especialidade: string; descricao: string }, fotos: File[]) => {
      const t = await rodar<Tarefa>(() => supabase.from('tarefas').insert(d).select().single(), T, 'Enviado para a Gestão')
      if (fotos.length && t) await enviarFotos(fotos, { tarefa_id: t.id })
    },
    pedirMaterial: async (d: { tarefa_id: string; itens: string; valor_estimado: number | null; urgente: boolean }, fotos: File[]) => {
      const c = await rodar<Compra>(() => supabase.from('compras').insert(d).select().single(), C, 'Pedido enviado ao Financeiro')
      if (fotos.length && c) await enviarFotos(fotos, { tarefa_id: d.tarefa_id, compra_id: c.id }, 'material')
    },
    atualizarCompra: (c: Compra, d: CompraUpdate, ok: string, manter = false) =>
      rodar(() => supabase.from('compras').update(d).eq('id', c.id).select().single(), C, ok, manter) as Promise<Compra>,
    salvar: (tabela: 'pessoas' | 'projetos' | 'locais_guarda' | 'config' | 'cultos', d: Record<string, unknown>, id?: string | number | null, ok = 'Salvo') =>
      rodar(() => {
        const q = supabase.from(tabela)
        const cols = tabela === 'pessoas' ? PESSOA_COLS : '*'   // WhatsApp não é legível direto
        // @ts-expect-error tabelas diferentes com o mesmo formato de chamada
        return id != null ? q.update(d).eq('id', id).select(cols) : q.insert(d).select(cols)
      }, [tabela === 'locais_guarda' ? 'locais' : tabela, 'eu'], ok),
    remover: (tabela: 'locais_guarda' | 'projetos', id: string | number, ok = 'Removido') =>
      rodar(() => supabase.from(tabela).delete().eq('id', id), [tabela === 'locais_guarda' ? 'locais' : tabela], ok, true),
    marcarLidas: async () => {
      if (!eu) return
      await supabase.from('notificacoes').update({ lida: true }).eq('pessoa_id', eu.id).eq('lida', false)
      recarregar(qc, ['notificacoes'])
    },
  }
}
export type Acoes = ReturnType<typeof useAcoes>
