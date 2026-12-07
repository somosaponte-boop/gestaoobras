import { useEffect, useMemo, useState } from 'react'
import { Ban, Box, CalendarDays, Camera, Check, ClipboardCheck, FileText, Play, Route, Trash2, Undo2, Users, AlertTriangle, MessageSquarePlus, Wallet } from 'lucide-react'
import { differenceInCalendarDays } from 'date-fns'
import { useBase, useHistorico, useTarefaCompleta } from '../lib/dados'
import { useAcoes } from '../lib/acoes'
import { useAuth } from '../auth'
import { supabase, type Compra, type Pessoa, type Projeto, type Tarefa } from '../lib/supabase'
import { DOW, ddmm, dinheiro, haQuanto, hojeISO, iso, maisDias, parse, primeiroNome, quando, telefone } from '../lib/format'
import { COMPRA_ABERTA, PAPEIS, PERIODOS, PRIORIDADES, VINCULOS, cultosEm, datasTxt, horarioValido, naTarefa, periodoTxt, pessoasDa, situacao, sobrepoe, valorCompra } from '../lib/regras'
import { Alerta, BotaoAcao, CTag, EspTag, MH, Passos, StTag, Urgente, useUI } from './ui'
import { useQuery } from '@tanstack/react-query'
import { Convite } from './Convite'

/* ======================================================================
   Fotos
   ====================================================================== */
const ehPdf = (nome: string) => /\.pdf$/i.test(nome)

function CampoFotos({ fotos, setFotos, texto = 'Anexar foto (opcional)', pdf = false }: { fotos: File[]; setFotos: (f: File[]) => void; texto?: string; pdf?: boolean }) {
  const urls = useMemo(() => fotos.map((f) => (f.type.startsWith('image/') ? URL.createObjectURL(f) : '')), [fotos])
  useEffect(() => () => urls.forEach((u) => u && URL.revokeObjectURL(u)), [urls])
  const tirar = (i: number) => setFotos(fotos.filter((_, k) => k !== i))
  return (
    <div className="full" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label className="photo">
        {pdf ? <FileText size={20} /> : <Camera size={20} />}<br />{texto}
        {pdf
          ? <input type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => setFotos([...fotos, ...Array.from(e.target.files ?? [])])} />
          : <input type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => setFotos([...fotos, ...Array.from(e.target.files ?? [])])} />}
      </label>
      {!!fotos.length && (
        <div className="thumbs">
          {fotos.map((f, i) => urls[i]
            ? <img key={i} src={urls[i]} alt="" onClick={() => tirar(i)} title="Tocar para remover" />
            : <button type="button" key={i} className="arq" onClick={() => tirar(i)} title="Tocar para remover"><FileText size={16} />{f.name}</button>)}
        </div>
      )}
    </div>
  )
}

const TIPOS_ANEXO: Record<string, string> = {
  foto: 'Problema', antes: 'Antes', conclusao: 'Depois', material: 'Material', orcamento: 'Orçamento', nota: 'Nota fiscal', recebimento: 'Recebimento',
}

type ArquivoLink = { url: string; tipo: string; pdf: boolean; compra_id: string | null }
async function linksDe(filtro: { tarefa_id?: string; compra_id?: string }): Promise<ArquivoLink[]> {
  let q = supabase.from('anexos').select('*').order('created_at')
  if (filtro.tarefa_id) q = q.eq('tarefa_id', filtro.tarefa_id)
  if (filtro.compra_id) q = q.eq('compra_id', filtro.compra_id)
  const { data } = await q
  if (!data?.length) return []
  const { data: links } = await supabase.storage.from('anexos').createSignedUrls(data.map((a) => a.path), 3600)
  return (links ?? []).map((l, i) => ({ url: l.signedUrl ?? '', tipo: data[i].tipo, pdf: ehPdf(data[i].path), compra_id: data[i].compra_id }))
}

function Miniaturas({ itens }: { itens: ArquivoLink[] }) {
  return (
    <div className="thumbs">
      {itens.map((f, i) => (
        <a key={i} href={f.url} target="_blank" rel="noreferrer" className="thumb">
          {f.pdf ? <span className="arq"><FileText size={18} />PDF</span> : <img src={f.url} alt={TIPOS_ANEXO[f.tipo] ?? f.tipo} />}
          <small>{TIPOS_ANEXO[f.tipo] ?? f.tipo}</small>
        </a>
      ))}
    </div>
  )
}

function Fotos({ tarefaId }: { tarefaId: string }) {
  const q = useQuery({ queryKey: ['anexos', tarefaId], queryFn: () => linksDe({ tarefa_id: tarefaId }) })
  if (!q.data?.length) return null
  // Antes e depois primeiro, para comparar
  const ordem = ['antes', 'conclusao', 'foto']
  const itens = [...q.data].sort((a, b) => (ordem.indexOf(a.tipo) + 1 || 9) - (ordem.indexOf(b.tipo) + 1 || 9))
  return (
    <div>
      <div className="sec-h"><h2>Fotos e arquivos</h2></div>
      <Miniaturas itens={itens} />
    </div>
  )
}

/** Orçamentos e notas de um pedido (Financeiro, conselho, pauta) */
export function AnexosCompra({ compraId, titulo = 'Orçamentos e arquivos' }: { compraId: string; titulo?: string }) {
  const q = useQuery({ queryKey: ['anexos', 'compra', compraId], queryFn: () => linksDe({ compra_id: compraId }) })
  if (!q.data?.length) return null
  return (
    <div>
      {titulo && <div className="small muted" style={{ fontWeight: 600, margin: '4px 0 6px' }}>{titulo}</div>}
      <Miniaturas itens={q.data} />
    </div>
  )
}

/* ======================================================================
   Detalhe da tarefa
   ====================================================================== */
export function TarefaDetalhe({ id }: { id: string }) {
  const b = useBase()
  const { tem, eu } = useAuth()
  const { abrir, confirmar } = useUI()
  const ac = useAcoes()
  const hist = useHistorico(id).data ?? []
  const [nota, setNota] = useState('')
  // pode ser uma tarefa antiga, fora do que fica carregado: busca à parte
  const { t, cs, carregando } = useTarefaCompleta(b, id)
  if (carregando) return <><MH titulo="Tarefa" /><div className="mb"><div className="empty">Carregando…</div></div></>
  if (!t) return <><MH titulo="Tarefa" /><div className="mb"><div className="empty">Tarefa não encontrada ou sem permissão.</div></div></>
  const e = b.esp(t.espaco_id)
  const p = b.pessoa(t.pessoa_id)
  const gestao = tem('gestao')
  const minha = naTarefa(t, eu?.id)
  const fin = tem('financeiro') || gestao
  const s = t.pessoa_id && t.data ? situacao(b.tarefas, b.espacos, p, t.data, t, t.espaco_id, t.id, t.data_fim) : null
  const ajudantes = t.equipe.map((x) => b.pessoa(x)).filter(Boolean) as Pessoa[]
  const concluidaDeFato = t.status === 'concluida' && !t.cancelada_em
  const aConferir = concluidaDeFato && t.exige_conferencia && !t.conferida_em
  const aPagar = concluidaDeFato && t.valor_servico != null && !t.servico_pago_em && (!t.exige_conferencia || !!t.conferida_em)
  const cu = t.data ? cultosEm(b.cultos, b.eventos, t.espaco_id, t.data).filter((c) => sobrepoe(c, t)) : []
  const ativa = t.status !== 'concluida'
  // Com compra aprovada ou paga, a tarefa não pode ser apagada (só cancelada)
  const temGasto = cs.some((c) => c.via_conselho || c.valor_aprovado != null || ['aprovada', 'comprada', 'recebida', 'entregue'].includes(c.status))

  return (
    <>
      <MH titulo={t.titulo} sub={t.projeto_id ? b.projeto(t.projeto_id)?.nome : 'Tarefa avulsa'} />
      <div className="mb">
        <div className="row"><EspTag e={e} /><StTag t={t} /><Urgente t={t} />{s?.duro.length ? <span className="tag red">Conflito de agenda</span> : null}</div>
        {s && s.duro.length > 0 && (
          <Alerta tipo="red" icone={<Route size={17} />}>
            <b>{p?.nome}</b> também está escalado {datasTxt(t).toLowerCase()} em: {s.duro.map((x) => `"${x.titulo}" (${b.esp(x.espaco_id)?.curto}, ${periodoTxt(x).toLowerCase()})`).join(', ')}.
            {t.excecao_justificativa && <> Exceção autorizada: <i>{t.excecao_justificativa}</i></>}
          </Alerta>
        )}
        {p?.vinculo === 'externo' && (
          <Alerta tipo="amber"><b>Prestador sem acesso ao sistema.</b> A Gestão registra início e conclusão e avisa por WhatsApp{p.whatsapp ? ` (${p.whatsapp})` : ''}.</Alerta>
        )}
        {aConferir && <Alerta tipo="amber" icone={<ClipboardCheck size={17} />}><b>Falta a Gestão conferir o serviço.</b>{t.valor_servico != null && ' O pagamento fica liberado depois disso.'}</Alerta>}
        {t.cancelada_em && <Alerta tipo="red" icone={<Ban size={17} />}><b>Tarefa cancelada</b> em {quando(t.cancelada_em.slice(0, 10), false)}. Motivo: {t.motivo_cancelamento}</Alerta>}
        {cu.length > 0 && <Alerta tipo="amber" icone={<CalendarDays size={17} />}>Coincide com <b>{cu.map((c) => c.nome).join(', ')}</b> neste espaço.</Alerta>}
        <dl className="dl">
          <dt>Espaço</dt><dd>{e?.nome}</dd>
          <dt>Especialidade</dt><dd>{b.especialidade(t.especialidade)}</dd>
          <dt>Profissional</dt><dd>{p ? <>{p.nome}{p.empresa && <span className="muted"> · {p.empresa}</span>}</> : <span style={{ color: 'var(--warn)' }}>Ainda não definido</span>}</dd>
          {ajudantes.length > 0 && <><dt>Ajudantes</dt><dd>{ajudantes.map((x) => x.nome).join(', ')}</dd></>}
          <dt>Quando</dt><dd>{t.data ? `${datasTxt(t, false)} · ${periodoTxt(t)}` : 'Sem data'}</dd>
          {t.valor_servico != null && (fin || minha) && <><dt>Mão de obra</dt><dd>{dinheiro(Number(t.valor_servico), true)}{' · '}
            {t.servico_pago_em ? <span style={{ color: 'var(--ok)' }}>pago em {quando(t.servico_pago_em.slice(0, 10), false)}</span>
              : concluidaDeFato ? (aPagar ? 'a pagar' : 'aguarda conferência') : 'paga na conclusão'}</dd></>}
          {t.exige_conferencia && t.conferida_em && <><dt>Conferência</dt><dd>Conferido por {b.pessoa(t.conferida_por)?.nome ?? 'Gestão'} em {quando(t.conferida_em.slice(0, 10), false)}</dd></>}
          {t.descricao && <><dt>Detalhes</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{t.descricao}</dd></>}
        </dl>
        {cs.length > 0 && (
          <div>
            <div className="sec-h"><h2>Material</h2></div>
            {cs.map((c) => (
              <div key={c.id} style={{ padding: '9px 0', borderTop: '1px solid var(--line)' }}>
                <div className="row"><b className="grow">{c.itens}</b><CTag c={c} /></div>
                <div className="small muted">
                  {dinheiro(valorCompra(c))}{c.fornecedor && ` · ${c.fornecedor}`}{c.previsao && ` · previsão ${quando(c.previsao, false)}`}
                  {c.local_guarda && ` · ${c.local_guarda}`}{c.recebido_por && ` · recebido por ${c.recebido_por}`}
                </div>
                <Passos c={c} />
              </div>
            ))}
          </div>
        )}
        <Fotos tarefaId={t.id} />
        <div>
          <div className="sec-h"><h2>Histórico</h2></div>
          <div className="hist">
            {hist.map((h) => <div key={h.id}><span className="muted">{haQuanto(h.created_at)} · {h.autor}</span><br />{h.texto}</div>)}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <input className="f grow" style={{ fontWeight: 500 }} placeholder="Escrever uma observação…" value={nota} onChange={(e) => setNota(e.target.value)} />
            <BotaoAcao className="btn sm" disabled={!nota.trim()} acao={async () => { await ac.comentar(t.id, nota.trim()); setNota('') }}><MessageSquarePlus size={14} />Anotar</BotaoAcao>
          </div>
        </div>
      </div>
      <div className="mf">
        {gestao && !temGasto && <BotaoAcao className="btn ghost" title="Excluir tarefa" acao={async () => { if (await confirmar({ titulo: 'Excluir esta tarefa?', texto: 'O histórico, as fotos e os pedidos ainda não aprovados também são apagados. Para manter o registro, use "Cancelar tarefa".', ok: 'Excluir', perigo: true })) await ac.excluirTarefa(t.id) }}><Trash2 size={14} /></BotaoAcao>}
        {gestao && ativa && <button className="btn ghost" onClick={() => abrir(<CancelarTarefa t={t} />)}><Ban size={14} />Cancelar tarefa</button>}
        <div className="spacer" />
        {ativa && (gestao || minha) && <button className="btn" onClick={() => abrir(<PedirMaterial tarefaId={t.id} />)}><Box size={14} />Pedir material</button>}
        {ativa && minha && !!t.data && ['agendada', 'em_execucao', 'aguardando_material'].includes(t.status) && <button className="btn ghost" onClick={() => abrir(<NaoConsegui t={t} />)}><Undo2 size={14} />Não consegui fazer</button>}
        {ativa && (gestao || minha) && t.status === 'agendada' && <button className="btn" onClick={() => abrir(<Iniciar t={t} />)}><Play size={14} />Iniciar</button>}
        {aConferir && gestao && <button className="btn pri" onClick={() => abrir(<Conferir t={t} />)}><ClipboardCheck size={14} />Conferir serviço</button>}
        {aPagar && fin && <button className="btn pri" onClick={() => abrir(<PagarServico t={t} />)}><Wallet size={14} />Registrar pagamento</button>}
        {ativa && (gestao || (minha && t.status === 'em_execucao')) && <button className="btn" onClick={() => abrir(<Concluir id={t.id} />)}><Check size={14} />Concluir</button>}
        {ativa && gestao && <button className="btn pri" onClick={() => abrir(<TarefaForm id={t.id} />, true)}>{t.data ? 'Editar / remarcar' : 'Agendar'}</button>}
      </div>
    </>
  )
}

export function CancelarTarefa({ t }: { t: Tarefa }) {
  const b = useBase()
  const ac = useAcoes()
  const [motivo, setMotivo] = useState('')
  const cs = b.comprasDa(t.id)
  const abertos = cs.filter((c) => ['solicitada', 'conselho', 'aprovada'].includes(c.status))
  const caminho = cs.filter((c) => c.status === 'comprada')
  return (
    <>
      <MH titulo="Cancelar tarefa" sub={t.titulo} />
      <div className="mb">
        <div className="fld"><label>Motivo</label>
          <textarea autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: o conselho decidiu adiar a reforma" /></div>
        <Alerta tipo="brand">A tarefa sai das listas, mas o histórico, as fotos e os gastos ficam registrados.
          {abertos.length > 0 && <> {abertos.length === 1 ? 'O pedido ainda não comprado é cancelado' : `Os ${abertos.length} pedidos ainda não comprados são cancelados`}.</>}
          {caminho.length > 0 && <> O material já comprado continua a caminho e deve ser recebido normalmente.</>}
          {t.pessoa_id && <> {pessoasDa(t).map((x) => primeiroNome(b.pessoa(x)?.nome)).join(', ')} {pessoasDa(t).length > 1 ? 'são avisados' : 'é avisado'}.</>}
        </Alerta>
      </div>
      <div className="mf">
        <BotaoAcao className="btn dan" disabled={!motivo.trim()} acao={() => ac.cancelarTarefa(t, motivo.trim())}><Ban size={14} />Cancelar tarefa</BotaoAcao>
      </div>
    </>
  )
}

/* ======================================================================
   Criar / agendar / remarcar, com checagem de conflito ao vivo
   ====================================================================== */
export type Pre = Partial<Pick<Tarefa, 'pessoa_id' | 'data' | 'especialidade' | 'espaco_id' | 'projeto_id'>>

export function TarefaForm({ id, pre = {} }: { id?: string | null; pre?: Pre }) {
  const b = useBase()
  const ac = useAcoes()
  const { toast, abrir, fechar } = useUI()
  const t = id ? b.tarefa(id) : undefined
  const [f, setF] = useState(() => {
    const base = {
      titulo: t?.titulo ?? '', descricao: t?.descricao ?? '', espaco_id: t?.espaco_id ?? pre.espaco_id ?? '',
      especialidade: t?.especialidade ?? pre.especialidade ?? '', projeto_id: t?.projeto_id ?? pre.projeto_id ?? '',
      prioridade: t?.prioridade ?? 'media', pessoa_id: t?.pessoa_id ?? pre.pessoa_id ?? '', data: t?.data ?? pre.data ?? '',
      periodo: t?.periodo ?? 'manha', hora_inicio: t?.hora_inicio?.slice(0, 5) ?? '08:00', hora_fim: t?.hora_fim?.slice(0, 5) ?? '10:00',
      data_fim: t?.data_fim ?? '', equipe: t?.equipe ?? ([] as string[]),
      valor_servico: t?.valor_servico != null ? String(t.valor_servico).replace('.', ',') : '', exige_conferencia: t?.exige_conferencia ?? false,
      forcar: false, just: '',
    }
    const p = b.pessoa(base.pessoa_id)
    if (p && !base.especialidade) base.especialidade = p.especialidade ?? ''
    if (p?.espaco_fixo && !base.espaco_id) base.espaco_id = p.espaco_fixo
    if (base.projeto_id && !base.espaco_id) base.espaco_id = b.projeto(base.projeto_id)?.espaco_id ?? ''
    return base
  })
  type F = typeof f
  const set = <K extends keyof F>(k: K, v: F[K]) => setF((o) => {
    const n = { ...o, [k]: v }
    if (k === 'pessoa_id' && v) {
      const p = b.pessoa(v as string); if (!n.especialidade) n.especialidade = p?.especialidade ?? ''; if (!n.espaco_id && p?.espaco_fixo) n.espaco_id = p.espaco_fixo
      n.equipe = n.equipe.filter((x) => x !== v)
      if (!t && p && p.vinculo !== 'interno') n.exige_conferencia = true   // prestador: Gestão confere antes de pagar
    }
    // Mudou o início: o fim anda junto, mantendo a duração
    if (k === 'data' && o.data && o.data_fim && v) n.data_fim = iso(maisDias(parse(v as string), differenceInCalendarDays(parse(o.data_fim), parse(o.data))))
    if (k === 'data' && !v) n.data_fim = ''
    if (k === 'especialidade' && n.pessoa_id && b.pessoa(n.pessoa_id)?.especialidade !== v) n.pessoa_id = ''
    if (k === 'projeto_id' && v) n.espaco_id = b.projeto(v as string)?.espaco_id ?? n.espaco_id
    if (k !== 'forcar' && k !== 'just') n.forcar = false
    return n
  })

  const slot = { periodo: f.periodo, hora_inicio: f.hora_inicio, hora_fim: f.hora_fim }
  const pessoa = b.pessoa(f.pessoa_id)
  const fim = f.data && f.data_fim > f.data ? f.data_fim : ''
  const duracao = fim ? differenceInCalendarDays(parse(fim), parse(f.data)) : 0
  const sit = (p: Pessoa | undefined, data: string, ate = '') => situacao(b.tarefas, b.espacos, p, data || null, slot, f.espaco_id || null, id, ate || null)
  const r = sit(pessoa, f.data, fim)
  const conflAjud = f.equipe.map((x) => ({ p: b.pessoa(x), s: sit(b.pessoa(x), f.data, fim) })).filter((x) => x.p && (x.s.duro.length || x.s.base))
  const cultoNo = (data: string) => (data && f.espaco_id ? cultosEm(b.cultos, b.eventos, f.espaco_id, data).filter((c) => sobrepoe(c, slot)) : [])
  const cu = cultoNo(f.data)
  const pend = t ? b.comprasDa(t.id).filter((c) => COMPRA_ABERTA.includes(c.status)) : []
  const candidatos = b.pessoas.filter((p) => p.ativo && p.papeis.includes('profissional') && (!f.especialidade || p.especialidade === f.especialidade))
  const temConflito = r.duro.length > 0 || !!r.base || conflAjud.length > 0
  const fimInvalido = !!f.data_fim && !!f.data && f.data_fim < f.data
  const bloqueado = (temConflito && !f.forcar) || !horarioValido(slot) || fimInvalido
  const outros = b.pessoas.filter((p) => p.ativo && p.papeis.includes('profissional') && p.id !== f.pessoa_id)
  const pago = !!t?.servico_pago_em
  const hoje = new Date()
  const dias = Array.from({ length: 14 }, (_, i) => maisDias(hoje, i))

  function sugerir() {
    for (let i = 0; i < 45; i++) {
      const d = iso(maisDias(hoje, i))
      const ate = duracao ? iso(maisDias(parse(d), duracao)) : ''
      const x = sit(pessoa, d, ate)
      const livresAjud = f.equipe.every((h) => { const y = sit(b.pessoa(h), d, ate); return !y.duro.length && !y.base })
      if (!x.duro.length && !x.mesmo.length && !x.base && livresAjud && !cultoNo(d).length) { set('data', d); toast('Próximo dia livre: ' + quando(d, false)); return }
    }
    toast('Nenhum dia livre nos próximos 45 dias', true)
  }

  async function salvar() {
    if (!f.titulo.trim() || !f.espaco_id || !f.especialidade) return toast('Preencha o que fazer, o espaço e a especialidade', true)
    if (f.forcar && !f.just.trim()) return toast('Escreva a justificativa da exceção', true)
    const d = {
      titulo: f.titulo.trim(), descricao: f.descricao.trim() || null, espaco_id: f.espaco_id, especialidade: f.especialidade,
      projeto_id: f.projeto_id || null, prioridade: f.prioridade, pessoa_id: f.pessoa_id || null, data: f.data || null,
      periodo: f.periodo, hora_inicio: f.periodo === 'horario' ? f.hora_inicio : null, hora_fim: f.periodo === 'horario' ? f.hora_fim : null,
      data_fim: fim || null, equipe: f.pessoa_id ? f.equipe : [],
      exige_conferencia: f.exige_conferencia,
      ...(pago ? {} : { valor_servico: num(f.valor_servico) }),
      ...(f.forcar ? { excecao_justificativa: f.just.trim() } : {}),
    }
    const salva = await ac.salvarTarefa(d, id)
    if (salva?.id && !id) abrir(<TarefaDetalhe id={salva.id} />)
  }

  return (
    <>
      <MH titulo={t ? (t.data ? 'Editar / remarcar tarefa' : 'Agendar tarefa') : 'Nova demanda'} sub={t ? t.titulo : 'Tarefa avulsa ou etapa de um projeto'} />
      <div className="mb">
        {pend.length > 0 && (
          <Alerta tipo="amber" icone={<Box size={17} />}>
            Esta tarefa ainda espera material: <b>{pend.map((c) => c.itens).join(', ')}</b>. Dá para reservar a data, mas ela continua como "aguardando material" até a chegada.
          </Alerta>
        )}
        <div className="fg">
          <div className="fld full"><label>O que precisa ser feito</label><input autoFocus={!t} value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="Ex.: Trocar reator da sala 2" /></div>
          <div className="fld"><label>Espaço</label>
            <select value={f.espaco_id} onChange={(e) => set('espaco_id', e.target.value)}><option value="">Escolha…</option>{b.espacos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld"><label>Especialidade</label>
            <select value={f.especialidade} onChange={(e) => set('especialidade', e.target.value)}><option value="">Escolha…</option>{b.especialidades.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld"><label>Projeto (opcional)</label>
            <select value={f.projeto_id ?? ''} onChange={(e) => set('projeto_id', e.target.value)}><option value="">Avulsa</option>{b.projetos.filter((p) => p.status !== 'concluido' || p.id === f.projeto_id).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></div>
          <div className="fld"><label>Prioridade</label>
            <select value={f.prioridade} onChange={(e) => set('prioridade', e.target.value)}>{Object.entries(PRIORIDADES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="fld full"><label>Detalhes</label><textarea value={f.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder="Onde fica, o que observar, horário em que o espaço está livre…" /></div>
          <div className="fld"><label>Data</label><input type="date" value={f.data ?? ''} onChange={(e) => set('data', e.target.value)} /></div>
          <div className="fld"><label>Até (se durar mais de um dia)</label><input type="date" value={f.data_fim} min={f.data || undefined} disabled={!f.data} onChange={(e) => set('data_fim', e.target.value)} /></div>
          <div className="fld"><label>Período</label>
            <select value={f.periodo} onChange={(e) => set('periodo', e.target.value)}>{Object.entries(PERIODOS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          {f.periodo === 'horario' && <>
            <div className="fld"><label>Início</label><input type="time" value={f.hora_inicio} onChange={(e) => set('hora_inicio', e.target.value)} /></div>
            <div className="fld"><label>Fim</label><input type="time" value={f.hora_fim} onChange={(e) => set('hora_fim', e.target.value)} /></div>
          </>}
        </div>

        <div>
          <div className="sec-h"><h2>Quem vai fazer</h2><span className="sub">{f.data ? 'disponibilidade ' + (fim ? `de ${quando(f.data, false)} a ${quando(fim, false)}` : 'em ' + quando(f.data, false)) : 'escolha uma data para ver a disponibilidade'}</span></div>
          <div className="avail">
            {candidatos.map((p) => {
              const x = sit(p, f.data, fim)
              let st = <span className="tag green">Livre</span>
              if (!f.data || !f.espaco_id) st = <span className="tag">—</span>
              else if (x.duro.length) st = <span className="tag red">Ocupado em {[...new Set(x.duro.map((h) => b.esp(h.espaco_id)?.curto))].join(', ')}</span>
              else if (x.base) st = <span className="tag red">Fixa em {b.esp(x.base)?.curto}</span>
              else if (x.mesmo.length) st = <span className="tag amber">Já tem {x.mesmo.length} tarefa(s) aqui nesse horário</span>
              else if (x.rua.length) st = <span className="tag blue">Mesma rua: {x.rua.map((h) => `${b.esp(h.espaco_id)?.curto} · ${periodoTxt(h).toLowerCase()}`).join(', ')}</span>
              return (
                <button type="button" key={p.id} className={`av ${f.pessoa_id === p.id ? 'sel' : ''}`} onClick={() => set('pessoa_id', p.id)}>
                  <span className="nm">{p.nome}{p.vinculo !== 'interno' && <span className="small muted"> · {VINCULOS[p.vinculo as keyof typeof VINCULOS].toLowerCase()}</span>}</span>
                  <span className="small muted">{b.especialidade(p.especialidade)}</span>{st}
                </button>
              )
            })}
            {!candidatos.length && <div className="empty">{f.especialidade ? 'Ninguém cadastrado com essa especialidade. Cadastre em Equipe.' : 'Escolha a especialidade.'}</div>}
          </div>
          {f.pessoa_id && <button className="btn sm ghost" style={{ marginTop: 6 }} onClick={() => set('pessoa_id', '')}>Deixar sem profissional por enquanto</button>}
        </div>

        {f.pessoa_id && (
          <div>
            <div className="sec-h"><h2>Ajudantes</h2><span className="sub">opcional · cada um recebe o aviso e vê a tarefa</span></div>
            <div className="pills">
              {outros.map((p) => {
                const on = f.equipe.includes(p.id)
                const x = sit(p, f.data, fim)
                const ocupado = !!f.data && !!f.espaco_id && (x.duro.length > 0 || !!x.base)
                return (
                  <button type="button" key={p.id} className={`pill ${on ? 'on' : ''} ${ocupado ? 'busy' : ''}`}
                    title={ocupado ? 'Ocupado nesse dia' : b.especialidade(p.especialidade)}
                    onClick={() => set('equipe', on ? f.equipe.filter((y) => y !== p.id) : [...f.equipe, p.id])}>
                    {on && <Check size={13} />}{p.nome}{ocupado && <span className="small"> · ocupado</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="fg">
          <div className="fld"><label>Valor da mão de obra (R$)</label>
            <input inputMode="decimal" value={f.valor_servico} disabled={pago} onChange={(e) => set('valor_servico', e.target.value)} placeholder="Opcional · pago pelo Financeiro" /></div>
          <label className="check" style={{ alignSelf: 'end', paddingBottom: 12 }}>
            <input type="checkbox" checked={f.exige_conferencia} onChange={(e) => set('exige_conferencia', e.target.checked)} />Gestão confere o serviço ao final
          </label>
          {pago && <div className="small muted full">Serviço já pago: o valor não muda mais.</div>}
        </div>

        {pessoa && f.espaco_id && (
          <div>
            <div className="sec-h"><h2>Próximos 14 dias de {primeiroNome(pessoa.nome)}</h2><div className="spacer" /><button className="btn sm" onClick={sugerir}>Sugerir próximo dia livre</button></div>
            <div className="strip">
              {dias.map((d) => {
                const di = iso(d), x = sit(pessoa, di)
                const cls = x.duro.length || x.base ? 'busy' : x.mesmo.length || cultoNo(di).length ? 'same' : ''
                return <button type="button" key={di} className={`${cls} ${di === f.data ? 'sel' : ''}`} onClick={() => set('data', di)} title={x.duro.map((h) => b.esp(h.espaco_id)?.curto).join(', ')}>{DOW[d.getDay()]}<br />{ddmm(d)}</button>
              })}
            </div>
            <div className="small muted" style={{ marginTop: 6 }}>Vermelho = ocupado em outro endereço · Amarelo = já tem tarefa aqui, ou horário de culto</div>
          </div>
        )}

        {pessoa && f.data && f.espaco_id && (temConflito ? (
          <Alerta tipo="red" icone={<Route size={17} />}>
            {(r.duro.length > 0 || r.base) && <><b>Conflito:</b> {pessoa.nome} {r.base ? `tem lotação fixa em ${b.esp(r.base)?.nome}` : <>já está escalado {fim ? 'nesse período' : quando(f.data).toLowerCase()} em {r.duro.map((h) => `${b.esp(h.espaco_id)?.curto} ("${h.titulo}", ${datasTxt(h, false).toLowerCase()}, ${periodoTxt(h).toLowerCase()})`).join(' e ')}</>}.{' '}
            {!r.base && (r.duro.some((h) => b.esp(h.espaco_id)?.grupo_rua === b.esp(f.espaco_id)?.grupo_rua) ? 'É na mesma rua, mas o horário se sobrepõe.' : 'São endereços diferentes: a regra é um endereço por dia.')}</>}
            {conflAjud.map(({ p: a, s: y }) => <div key={a!.id}><b>Ajudante {a!.nome}:</b> {y.base ? `lotação fixa em ${b.esp(y.base)?.nome}` : `já está em ${y.duro.map((h) => `${b.esp(h.espaco_id)?.curto} ("${h.titulo}")`).join(' e ')}`}.</div>)}
            <label className="check" style={{ marginTop: 8, color: 'var(--ink)' }}><input type="checkbox" checked={f.forcar} onChange={(e) => set('forcar', e.target.checked)} />Autorizar exceção (Gestão)</label>
            {f.forcar && <input className="f" style={{ marginTop: 6, width: '100%', fontWeight: 500 }} placeholder="Justificativa obrigatória" value={f.just} onChange={(e) => set('just', e.target.value)} />}
          </Alerta>
        ) : r.rua.length ? (
          <Alerta tipo="blue" icone={<Route size={17} />}><b>Mesma rua:</b> {primeiroNome(pessoa.nome)} estará em {r.rua.map((h) => `${b.esp(h.espaco_id)?.curto} (${periodoTxt(h).toLowerCase()})`).join(', ')} no mesmo dia. Como os horários não se sobrepõem, é permitido.</Alerta>
        ) : r.mesmo.length ? (
          <Alerta tipo="amber">{primeiroNome(pessoa.nome)} já tem "{r.mesmo[0].titulo}" neste espaço e período. Mesmo espaço, então é permitido. Confira se dá tempo.</Alerta>
        ) : (
          <Alerta tipo="green" icone={<Check size={17} />}>Sem conflitos para {[pessoa, ...f.equipe.map((x) => b.pessoa(x))].map((x) => primeiroNome(x?.nome)).join(', ')} {fim ? 'nesse período' : 'nesse dia'}.</Alerta>
        ))}
        {cu.length > 0 && <Alerta tipo="amber" icone={<CalendarDays size={17} />}><b>Horário de culto:</b> {cu.map((c) => `${c.nome} (${periodoTxt(c).toLowerCase()})`).join(', ')} em {b.esp(f.espaco_id)?.curto}. Evite serviço barulhento ou que interrompa o uso do espaço.</Alerta>}
        {f.data && new Date(f.data + 'T12:00').getDay() === 6 && <Alerta tipo="blue">Sábado: a agenda ainda não conhece os eventos de sábado. Confira com a Secretaria antes de marcar.</Alerta>}
        {fimInvalido && <Alerta tipo="red" icone={<AlertTriangle size={17} />}>A data final precisa ser depois da inicial.</Alerta>}
        {!horarioValido(slot) && <Alerta tipo="red" icone={<AlertTriangle size={17} />}>O horário de fim precisa ser depois do início.</Alerta>}
      </div>
      <div className="mf">
        <button className="btn" onClick={() => (id ? abrir(<TarefaDetalhe id={id} />) : fechar())}>Cancelar</button>
        <BotaoAcao disabled={bloqueado} acao={salvar}>{f.pessoa_id && f.data ? (f.equipe.length ? 'Salvar e avisar a equipe' : 'Salvar e avisar profissional') : 'Salvar'}</BotaoAcao>
      </div>
    </>
  )
}

/* ======================================================================
   Material
   ====================================================================== */
export function PedirMaterial({ tarefaId }: { tarefaId?: string }) {
  const b = useBase()
  const { eu, tem } = useAuth()
  const ac = useAcoes()
  const { toast } = useUI()
  const opcoes = b.tarefas.filter((t) => t.status !== 'concluida' && (tem('gestao') || naTarefa(t, eu?.id)))
  const [tid, setTid] = useState(tarefaId ?? opcoes[0]?.id ?? '')
  const [itens, setItens] = useState('')
  const [valor, setValor] = useState('')
  const [urgente, setUrgente] = useState(false)
  const [fotos, setFotos] = useState<File[]>([])
  return (
    <>
      <MH titulo="Pedir material" sub="Vai direto para a fila do Financeiro" />
      <div className="mb">
        <div className="fg">
          <div className="fld full"><label>Para qual tarefa?</label>
            <select value={tid} onChange={(e) => setTid(e.target.value)}>{opcoes.map((t) => <option key={t.id} value={t.id}>{t.titulo} · {b.esp(t.espaco_id)?.curto}</option>)}</select></div>
          <div className="fld full"><label>O que precisa (item e quantidade)</label><textarea autoFocus value={itens} onChange={(e) => setItens(e.target.value)} placeholder="Ex.: 10 m de cabo PP 3x2,5 mm e 4 tomadas 20 A" /></div>
          <div className="fld"><label>Valor estimado (R$)</label><input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Opcional" /></div>
          <div className="fld"><label>Urgência</label>
            <select value={urgente ? '1' : ''} onChange={(e) => setUrgente(!!e.target.value)}><option value="">Normal</option><option value="1">Urgente: tarefa parada</option></select></div>
          <CampoFotos fotos={fotos} setFotos={setFotos} texto="Foto do item ou do local (opcional)" />
        </div>
        <Alerta tipo="brand">Enquanto o material não chega, a tarefa fica como <b>aguardando material</b> e não aparece como pronta.</Alerta>
      </div>
      <div className="mf">
        <BotaoAcao acao={async () => {
          if (!tid) return toast('Escolha a tarefa', true)
          if (!itens.trim()) return toast('Descreva o material', true)
          const v = Number(valor.replace(/\./g, '').replace(',', '.'))
          await ac.pedirMaterial({ tarefa_id: tid, itens: itens.trim(), valor_estimado: v > 0 ? v : null, urgente }, fotos)
        }}>Enviar pedido</BotaoAcao>
      </div>
    </>
  )
}

const num = (s: string) => { const v = Number(s.replace(/\./g, '').replace(',', '.')); return v > 0 ? v : null }

export function Analisar({ c }: { c: Compra }) {
  const b = useBase()
  const ac = useAcoes()
  const [valor, setValor] = useState(c.valor_estimado ? String(c.valor_estimado).replace('.', ',') : '')
  const [obs, setObs] = useState(c.obs_financeiro ?? '')
  const [arqs, setArqs] = useState<File[]>([])
  const limite = Number(b.config?.limite_conselho ?? 5000)
  const v = num(valor) ?? 0
  const conselho = v >= limite
  const enviar = async () => { if (arqs.length) { await ac.enviarFotos(arqs, { tarefa_id: c.tarefa_id, compra_id: c.id }, 'orcamento'); setArqs([]) } }
  return (
    <>
      <MH titulo="Analisar pedido" sub={c.itens} />
      <div className="mb">
        <div className="fg">
          <div className="fld"><label>Valor cotado (R$)</label><input autoFocus inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
          <div className="fld"><label>Pedido por</label><input disabled value={b.pessoa(c.solicitante_id)?.nome ?? '—'} /></div>
          <div className="fld full"><label>Observação (vai para o conselho, se precisar)</label><textarea value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: 3 cotações, escolhida a mais barata" /></div>
          <CampoFotos pdf fotos={arqs} setFotos={setArqs} texto={conselho ? 'Orçamentos para o conselho (foto ou PDF)' : 'Orçamentos (foto ou PDF, opcional)'} />
        </div>
        <AnexosCompra compraId={c.id} titulo="Já anexados" />
        {conselho
          ? <Alerta tipo="amber" icone={<Users size={17} />}>A partir do limite de <b>{dinheiro(limite)}</b>: vai para <b>aprovação do conselho</b>. A Secretaria é avisada para levar à próxima reunião.</Alerta>
          : <Alerta tipo="green" icone={<Check size={17} />}>Abaixo de {dinheiro(limite)}: o Financeiro pode aprovar direto.</Alerta>}
      </div>
      <div className="mf">
        <BotaoAcao className="btn" acao={async () => { await enviar(); await ac.atualizarCompra(c, { status: 'recusada', valor: num(valor), obs_financeiro: obs || null }, 'Pedido recusado') }}>Recusar</BotaoAcao>
        <BotaoAcao disabled={!v} acao={async () => { await enviar(); await ac.atualizarCompra(c, { status: 'aprovada', valor: v, obs_financeiro: obs || null }, conselho ? 'Enviado ao conselho' : 'Pedido aprovado') }}>
          {conselho ? 'Enviar ao conselho' : 'Aprovar'}
        </BotaoAcao>
      </div>
    </>
  )
}

export function RegistrarCompra({ c }: { c: Compra }) {
  const b = useBase()
  const ac = useAcoes()
  const [forn, setForn] = useState('')
  const aprovado = Number(c.valor_aprovado ?? valorCompra(c))
  const [valor, setValor] = useState(String(aprovado || '').replace('.', ','))
  const [prev, setPrev] = useState(iso(maisDias(new Date(), 3)))
  const [motivo, setMotivo] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  const limite = Number(b.config?.limite_conselho ?? 5000)
  const pago = num(valor) ?? aprovado
  const folga = Math.round(aprovado * 1.1 * 100) / 100
  // Mesma regra do banco: sem conselho não passa do limite; com conselho não passa 10% do aprovado
  const conselho = (!c.via_conselho && pago >= limite) || (c.via_conselho && pago > folga)
  const justificar = !conselho && pago > folga
  return (
    <>
      <MH titulo="Registrar compra" sub={`${c.itens} · aprovado: ${dinheiro(aprovado, true)}`} />
      <div className="mb">
        <div className="fg">
          <div className="fld full"><label>Fornecedor</label><input autoFocus value={forn} onChange={(e) => setForn(e.target.value)} placeholder="Nome da loja" /></div>
          <div className="fld"><label>Valor pago (R$)</label><input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
          <div className="fld"><label>Previsão de chegada</label><input type="date" value={prev} onChange={(e) => setPrev(e.target.value)} /></div>
          {(conselho || justificar) && (
            <div className="fld full"><label>Por que o valor subiu?{justificar && ' (obrigatório)'}</label>
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: o fornecedor reajustou o preço; incluído frete" /></div>
          )}
          {!conselho && <CampoFotos fotos={fotos} setFotos={setFotos} texto="Nota fiscal ou comprovante (opcional)" />}
        </div>
        {conselho
          ? <Alerta tipo="amber" icone={<Users size={17} />}>{c.via_conselho
              ? <>O conselho aprovou <b>{dinheiro(aprovado, true)}</b>. Acima de 10% disso, a compra precisa voltar ao conselho.</>
              : <>A partir de <b>{dinheiro(limite)}</b> a compra precisa do conselho. A Secretaria é avisada para levar à próxima reunião.</>}</Alerta>
          : justificar
            ? <Alerta tipo="amber">O valor pago está mais de 10% acima do aprovado ({dinheiro(aprovado, true)}). O motivo fica registrado no histórico.</Alerta>
            : <Alerta tipo="brand"><b>{b.pessoa(c.solicitante_id)?.nome ?? 'Quem pediu'}</b> e a Gestão passam a ver a previsão. Se a data passar sem chegada, a compra aparece como atrasada no painel.</Alerta>}
      </div>
      <div className="mf">
        {conselho ? (
          <BotaoAcao className="btn pri" acao={() => ac.atualizarCompra(c, { status: 'conselho', valor: pago, justificativa_valor: motivo.trim() || null }, 'Reenviado ao conselho')}>
            <Users size={14} />Reenviar ao conselho
          </BotaoAcao>
        ) : (
          <BotaoAcao disabled={!prev || (justificar && !motivo.trim())} acao={async () => {
            await ac.atualizarCompra(c, { status: 'comprada', fornecedor: forn.trim() || null, valor: pago, previsao: prev, justificativa_valor: justificar ? motivo.trim() : null }, 'Compra registrada')
            if (fotos.length) await ac.enviarFotos(fotos, { tarefa_id: c.tarefa_id, compra_id: c.id }, 'nota')
          }}>Confirmar compra</BotaoAcao>
        )}
      </div>
    </>
  )
}

export function Chegou({ c }: { c: Compra }) {
  const b = useBase()
  const { eu } = useAuth()
  const ac = useAcoes()
  const t = b.tarefa(c.tarefa_id)
  const fds = [0, 6].includes(new Date().getDay())
  const padrao = b.locais.find((l) => (fds ? /portal/i.test(l.nome) : /ponte/i.test(l.nome)))?.nome ?? b.locais[0]?.nome ?? ''
  const [local, setLocal] = useState(padrao)
  const [quem, setQuem] = useState(eu?.nome ?? '')
  const [fotos, setFotos] = useState<File[]>([])
  const p = b.pessoa(t?.pessoa_id)
  return (
    <>
      <MH titulo="Material chegou" sub={c.itens} />
      <div className="mb">
        {fds && <Alerta tipo="amber" icone={<CalendarDays size={17} />}>Fim de semana: o material fica no <b>Portal BV</b>.</Alerta>}
        <div className="fg">
          <div className="fld"><label>Onde ficou guardado</label>
            <select value={local} onChange={(e) => setLocal(e.target.value)}>{b.locais.map((l) => <option key={l.id}>{l.nome}</option>)}</select></div>
          <div className="fld"><label>Quem recebeu</label><input value={quem} onChange={(e) => setQuem(e.target.value)} placeholder="Nome de quem conferiu" /></div>
          <CampoFotos fotos={fotos} setFotos={setFotos} texto="Foto do material e da nota (opcional)" />
        </div>
        <Alerta tipo="green" icone={<Check size={17} />}>
          Ao confirmar, a tarefa {t ? <b>"{t.titulo}"</b> : 'ligada a este pedido'} é liberada.{' '}
          {t && p && t.data ? `${p.nome} está escalado para ${quando(t.data, false)} e recebe um aviso de onde buscar.` : 'A Gestão é avisada para marcar a data.'}
        </Alerta>
      </div>
      <div className="mf">
        <BotaoAcao className="btn ok" disabled={!local} acao={async () => {
          await ac.atualizarCompra(c, { status: 'recebida', local_guarda: local, recebido_por: quem.trim() || null }, 'Chegada registrada · tarefa liberada')
          if (fotos.length) await ac.enviarFotos(fotos, { tarefa_id: c.tarefa_id, compra_id: c.id }, 'recebimento')
        }}>Confirmar chegada</BotaoAcao>
      </div>
    </>
  )
}

export function QualChegou() {
  const b = useBase()
  const { abrir } = useUI()
  const vem = b.compras.filter((c) => c.status === 'comprada')
  return (
    <>
      <MH titulo="Qual material chegou?" sub="Qualquer pessoa pode registrar o recebimento" />
      <div className="mb">
        <div className="list">
          {vem.map((c) => (
            <div className="item" key={c.id}>
              <div className="grow"><b>{c.itens}</b><div className="small muted">{c.fornecedor ?? 'Fornecedor'}{c.previsao && ` · previsão ${quando(c.previsao, false)}`}</div></div>
              <button className="btn sm ok" onClick={() => abrir(<Chegou c={c} />)}>É este</button>
            </div>
          ))}
          {!vem.length && <div className="empty">Nenhum material a caminho.</div>}
        </div>
      </div>
    </>
  )
}

export function DecisaoConselho({ c, aprovar }: { c: Compra; aprovar: boolean }) {
  const ac = useAcoes()
  const [data, setData] = useState(hojeISO())
  const [ata, setAta] = useState('')
  return (
    <>
      <MH titulo={aprovar ? 'Registrar aprovação do conselho' : 'Registrar recusa do conselho'} sub={`${c.itens} · ${dinheiro(valorCompra(c))}`} />
      <div className="mb">
        <div className="fg">
          <div className="fld"><label>Data da reunião</label><input type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
          <div className="fld"><label>Ata / observação (opcional)</label><input value={ata} onChange={(e) => setAta(e.target.value)} placeholder="Ex.: aprovado por unanimidade" /></div>
        </div>
        {c.obs_financeiro && <Alerta tipo="blue">Financeiro: {c.obs_financeiro}</Alerta>}
        <AnexosCompra compraId={c.id} />
        <Alerta tipo="brand">{aprovar ? 'O Financeiro é avisado para comprar.' : 'Quem pediu e a Gestão são avisados.'}</Alerta>
      </div>
      <div className="mf">
        <BotaoAcao className={aprovar ? 'btn ok' : 'btn dan'} disabled={!data}
          acao={() => ac.atualizarCompra(c, { status: aprovar ? 'aprovada' : 'recusada', data_reuniao: data, ata: ata.trim() || null }, aprovar ? 'Aprovação registrada' : 'Recusa registrada')}>
          Confirmar
        </BotaoAcao>
      </div>
    </>
  )
}

/* ======================================================================
   Execução
   ====================================================================== */
export function Concluir({ id }: { id: string }) {
  const b = useBase()
  const ac = useAcoes()
  const t = b.tarefa(id)
  const [obs, setObs] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  if (!t) return null
  return (
    <>
      <MH titulo="Concluir tarefa" sub={t.titulo} />
      <div className="mb">
        <CampoFotos fotos={fotos} setFotos={setFotos} texto="Foto do serviço pronto" />
        <div className="fld"><label>Observação (opcional)</label><textarea value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: Ficou faltando acabamento do rodapé" /></div>
      </div>
      <div className="mf"><BotaoAcao className="btn ok" acao={() => ac.concluir(t, obs, fotos)}><Check size={15} />Concluir</BotaoAcao></div>
    </>
  )
}

export function Iniciar({ t }: { t: Tarefa }) {
  const ac = useAcoes()
  const { abrir } = useUI()
  const [fotos, setFotos] = useState<File[]>([])
  return (
    <>
      <MH titulo="Iniciar tarefa" sub={t.titulo} />
      <div className="mb">
        <CampoFotos fotos={fotos} setFotos={setFotos} texto="Foto de como está antes (opcional)" />
        <div className="small muted">A foto de antes fica ao lado da foto do serviço pronto, para a Gestão comparar.</div>
      </div>
      <div className="mf">
        <BotaoAcao acao={async () => {
          await ac.iniciar(t)
          if (fotos.length) await ac.enviarFotos(fotos, { tarefa_id: t.id }, 'antes')
          abrir(<TarefaDetalhe id={t.id} />)
        }}><Play size={14} />Iniciar agora</BotaoAcao>
      </div>
    </>
  )
}

export function NaoConsegui({ t }: { t: Tarefa }) {
  const ac = useAcoes()
  const [motivo, setMotivo] = useState('')
  const sugestoes = ['Espaço ocupado', 'Faltou material', 'Precisa de outro profissional', 'Chuva', 'Imprevisto pessoal']
  return (
    <>
      <MH titulo="Não consegui fazer" sub={t.titulo} />
      <div className="mb">
        <div className="pills">{sugestoes.map((x) => <button type="button" key={x} className={`pill ${motivo === x ? 'on' : ''}`} onClick={() => setMotivo(x)}>{x}</button>)}</div>
        <div className="fld"><label>O que impediu?</label>
          <textarea autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: a sala estava ocupada por um evento" /></div>
        <Alerta tipo="brand">A tarefa volta para a Gestão marcar outra data. Nada se perde: o histórico e as fotos continuam.</Alerta>
      </div>
      <div className="mf">
        <BotaoAcao disabled={!motivo.trim()} acao={() => ac.naoConsegui(t, motivo.trim())}><Undo2 size={14} />Devolver para a Gestão</BotaoAcao>
      </div>
    </>
  )
}

export function Conferir({ t }: { t: Tarefa }) {
  const b = useBase()
  const ac = useAcoes()
  const [obs, setObs] = useState('')
  return (
    <>
      <MH titulo="Conferir serviço" sub={t.titulo} />
      <div className="mb">
        <Fotos tarefaId={t.id} />
        <div className="fld"><label>Observação</label>
          <textarea value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Obrigatória se precisar de ajuste. Ex.: faltou o acabamento do rodapé" /></div>
        <Alerta tipo="brand">
          <b>Aprovar</b> encerra a tarefa{t.valor_servico != null && <> e libera o pagamento de {dinheiro(Number(t.valor_servico), true)} no Financeiro</>}.<br />
          <b>Pedir ajuste</b> reabre a tarefa para remarcar; {pessoasDa(t).map((x) => primeiroNome(b.pessoa(x)?.nome)).join(', ') || 'o profissional'} recebe o aviso.
        </Alerta>
      </div>
      <div className="mf">
        <BotaoAcao className="btn" disabled={!obs.trim()} acao={() => ac.conferir(t, false, obs.trim())}><Undo2 size={14} />Pedir ajuste</BotaoAcao>
        <BotaoAcao className="btn ok" acao={() => ac.conferir(t, true, obs.trim())}><Check size={14} />Aprovar serviço</BotaoAcao>
      </div>
    </>
  )
}

export function PagarServico({ t }: { t: Tarefa }) {
  const b = useBase()
  const ac = useAcoes()
  const p = b.pessoa(t.pessoa_id)
  return (
    <>
      <MH titulo="Registrar pagamento" sub={t.titulo} />
      <div className="mb">
        <dl className="dl">
          <dt>Valor</dt><dd><b>{dinheiro(Number(t.valor_servico), true)}</b></dd>
          <dt>Para</dt><dd>{p ? <>{p.nome}{p.empresa && <span className="muted"> · {p.empresa}</span>}</> : '—'}</dd>
          <dt>Espaço</dt><dd>{b.esp(t.espaco_id)?.nome}</dd>
          <dt>Concluída</dt><dd>{t.concluida_em ? quando(t.concluida_em.slice(0, 10), false) : '—'}{t.conferida_em && ' · conferida pela Gestão'}</dd>
        </dl>
        <Alerta tipo="brand">Registre aqui depois de fazer o pagamento. O valor entra no gasto do espaço e do projeto.</Alerta>
      </div>
      <div className="mf">
        <BotaoAcao className="btn ok" acao={() => ac.pagarServico(t)}><Wallet size={14} />Confirmar pagamento</BotaoAcao>
      </div>
    </>
  )
}

export function Reportar() {
  const b = useBase()
  const { eu } = useAuth()
  const ac = useAcoes()
  const { toast } = useUI()
  const [titulo, setTitulo] = useState('')
  const [esp, setEsp] = useState(eu?.espaco_fixo ?? b.espacos[0]?.id ?? '')
  const [tipo, setTipo] = useState(eu?.especialidade ?? 'outros')
  const [desc, setDesc] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  return (
    <>
      <MH titulo="Reportar um problema" sub="Vira uma demanda para a Gestão agendar" />
      <div className="mb">
        <div className="fg">
          <div className="fld full"><label>O que está acontecendo?</label><input autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Tomada queimada na sala infantil" /></div>
          <div className="fld"><label>Espaço</label><select value={esp} onChange={(e) => setEsp(e.target.value)}>{b.espacos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld"><label>Tipo</label><select value={tipo} onChange={(e) => setTipo(e.target.value)}>{b.especialidades.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld full"><label>Detalhes (opcional)</label><textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Onde exatamente, desde quando…" /></div>
          <CampoFotos fotos={fotos} setFotos={setFotos} texto="Foto do problema" />
        </div>
      </div>
      <div className="mf">
        <BotaoAcao acao={async () => {
          if (!titulo.trim()) return toast('Descreva o problema', true)
          await ac.reportar({ titulo: titulo.trim(), espaco_id: esp, especialidade: tipo, descricao: desc.trim() }, fotos)
        }}>Enviar</BotaoAcao>
      </div>
    </>
  )
}

/* ======================================================================
   Cadastros
   ====================================================================== */
export function PessoaForm({ p }: { p?: Pessoa }) {
  const b = useBase()
  const ac = useAcoes()
  const { toast, abrir } = useUI()
  const [f, setF] = useState({
    nome: p?.nome ?? '', whatsapp: p?.whatsapp ?? '', especialidade: p?.especialidade ?? '', vinculo: p?.vinculo ?? 'interno',
    empresa: p?.empresa ?? '', espaco_fixo: p?.espaco_fixo ?? '', papeis: p?.papeis ?? ['profissional'], ativo: p?.ativo ?? true,
  })
  const set = (k: keyof typeof f, v: unknown) => setF((o) => ({ ...o, [k]: v }))
  const papel = (k: string, on: boolean) => set('papeis', on ? [...new Set([...f.papeis, k])] : f.papeis.filter((x) => x !== k))
  return (
    <>
      <MH titulo={p ? 'Editar cadastro' : 'Cadastrar pessoa ou prestador'} sub="O vínculo depende do acordo feito com cada um" />
      <div className="mb">
        <div className="fg">
          <div className="fld full"><label>Nome (como aparece no login)</label><input autoFocus value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Pessoa ou empresa" /></div>
          <div className="fld"><label>WhatsApp</label><input inputMode="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', telefone(e.target.value))} placeholder="(81) 9 0000-0000" /></div>
          <div className="fld"><label>Especialidade</label>
            <select value={f.especialidade} onChange={(e) => set('especialidade', e.target.value)}><option value="">Nenhuma (só administrativo)</option>{b.especialidades.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld"><label>Vínculo</label>
            <select value={f.vinculo} onChange={(e) => set('vinculo', e.target.value)}>{Object.entries(VINCULOS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="fld"><label>Empresa (se prestador)</label><input value={f.empresa} onChange={(e) => set('empresa', e.target.value)} /></div>
          <div className="fld full"><label>Lotação</label>
            <select value={f.espaco_fixo} onChange={(e) => set('espaco_fixo', e.target.value)}><option value="">Volante (circula entre espaços)</option>{b.espacos.map((e) => <option key={e.id} value={e.id}>Fixa em {e.nome}</option>)}</select></div>
          <div className="fld full"><label>O que faz no sistema</label>
            <div className="row" style={{ gap: 16 }}>
              {Object.entries(PAPEIS).map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={f.papeis.includes(k)} onChange={(e) => papel(k, e.target.checked)} />{l}</label>)}
            </div>
          </div>
          {p && <label className="check full"><input type="checkbox" checked={f.ativo} onChange={(e) => set('ativo', e.target.checked)} />Ativo (desmarque para tirar o acesso e esconder da agenda)</label>}
        </div>
        <Alerta tipo="brand"><b>Prestador com acesso:</b> entra com nome + código e só vê as próprias tarefas.<br /><b>Prestador sem acesso:</b> não aparece no login. A Gestão escala, registra o andamento e avisa por WhatsApp.</Alerta>
      </div>
      <div className="mf">
        <BotaoAcao acao={async () => {
          if (!f.nome.trim()) return toast('Informe o nome', true)
          if (!f.papeis.length) return toast('Marque ao menos uma função', true)
          const salva = await ac.salvar('pessoas', { ...f, nome: f.nome.trim(), whatsapp: f.whatsapp || null, especialidade: f.especialidade || null, empresa: f.empresa || null, espaco_fixo: f.espaco_fixo || null }, p?.id, p ? 'Cadastro atualizado' : 'Cadastrado') as unknown as Pessoa[] | null
          const nova = !p && salva?.[0]
          if (nova && nova.vinculo !== 'externo') abrir(<Convite p={{ ...nova, whatsapp: f.whatsapp || null }} />)
        }}>{p ? 'Salvar' : 'Cadastrar'}</BotaoAcao>
      </div>
    </>
  )
}

export function ProjetoForm({ p }: { p?: Projeto }) {
  const b = useBase()
  const ac = useAcoes()
  const { toast } = useUI()
  const [f, setF] = useState({
    nome: p?.nome ?? '', espaco_id: p?.espaco_id ?? '', descricao: p?.descricao ?? '', orcamento: p?.orcamento ? String(p.orcamento).replace('.', ',') : '',
    prazo: p?.prazo ?? '', responsavel_id: p?.responsavel_id ?? '', status: p?.status ?? 'andamento',
  })
  const set = (k: keyof typeof f, v: string) => setF((o) => ({ ...o, [k]: v }))
  return (
    <>
      <MH titulo={p ? 'Editar projeto' : 'Novo projeto ou obra'} sub="Um projeto agrupa várias tarefas no mesmo espaço" />
      <div className="mb">
        <div className="fg">
          <div className="fld full"><label>Nome</label><input autoFocus value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Reforma do banheiro feminino" /></div>
          <div className="fld"><label>Espaço</label><select value={f.espaco_id} onChange={(e) => set('espaco_id', e.target.value)}><option value="">Escolha…</option>{b.espacos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></div>
          <div className="fld"><label>Situação</label><select value={f.status} onChange={(e) => set('status', e.target.value)}>
            <option value="planejamento">Planejamento</option><option value="andamento">Em andamento</option><option value="pausado">Pausado</option><option value="concluido">Concluído</option></select></div>
          <div className="fld"><label>Orçamento (R$)</label><input inputMode="decimal" value={f.orcamento} onChange={(e) => set('orcamento', e.target.value)} /></div>
          <div className="fld"><label>Prazo</label><input type="date" value={f.prazo} onChange={(e) => set('prazo', e.target.value)} /></div>
          <div className="fld full"><label>Responsável</label><select value={f.responsavel_id} onChange={(e) => set('responsavel_id', e.target.value)}><option value="">—</option>{b.pessoas.filter((x) => x.ativo && x.vinculo !== 'externo').map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>
          <div className="fld full"><label>Descrição</label><textarea value={f.descricao} onChange={(e) => set('descricao', e.target.value)} /></div>
        </div>
      </div>
      <div className="mf">
        <BotaoAcao acao={async () => {
          if (!f.nome.trim() || !f.espaco_id) return toast('Informe o nome e o espaço', true)
          await ac.salvar('projetos', { ...f, nome: f.nome.trim(), orcamento: num(f.orcamento), prazo: f.prazo || null, responsavel_id: f.responsavel_id || null, descricao: f.descricao || null }, p?.id, p ? 'Projeto atualizado' : 'Projeto criado')
        }}>Salvar</BotaoAcao>
      </div>
    </>
  )
}

