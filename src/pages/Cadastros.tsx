import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { addDays, startOfWeek } from 'date-fns'
import { Box, Bug, CalendarDays, Copy, KeyRound, MessageCircle, Pencil, Plus, Send, X } from 'lucide-react'
import Layout from '../components/Layout'
import { useBase, useCodigosPendentes, useErros, type Base } from '../lib/dados'
import { supabase } from '../lib/supabase'
import { VERSAO } from '../lib/erros'
import { useAcoes } from '../lib/acoes'
import { useAuth } from '../auth'
import { DIAS, dinheiro, haQuanto, hojeISO, iso } from '../lib/format'
import { GRUPOS_RUA, PAPEIS, VINCULOS, conflitos, periodoTxt, naTarefa, noDia } from '../lib/regras'
import { Alerta, BotaoAcao, Carregando, EspTag, Vazio, useUI, clicavel } from '../components/ui'
import { PessoaForm } from '../components/modais'
import { AvisosCelular } from '../components/AvisosCelular'
import { Convite } from '../components/Convite'

function CodigosPendentes() {
  const { tem } = useAuth()
  const { toast } = useUI()
  const cods = useCodigosPendentes(tem('gestao')).data ?? []
  if (!cods.length) return null
  const msg = (nome: string, c: string) => `Olá, ${nome.split(' ')[0]}! Seu código para entrar no sistema de obras da Ponte é ${c}. Vale por 10 minutos.`
  return (
    <div className="card pad" style={{ marginBottom: 16, borderColor: 'var(--brand-2)' }}>
      <div className="sec-h"><KeyRound size={18} color="var(--brand)" /><h2>Códigos de acesso para repassar</h2><span className="sub">enquanto o WhatsApp automático não está ativo</span></div>
      <div className="list">
        {cods.map((c) => {
          const tel = (c.whatsapp ?? '').replace(/\D/g, '')
          return (
            <div className="item" key={c.pessoa_id}>
              <div className="grow"><b>{c.nome}</b><div className="small muted">{c.whatsapp ?? 'sem WhatsApp cadastrado'} · expira às {new Date(c.expira_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div></div>
              <b style={{ fontFamily: 'var(--display)', fontSize: 24, letterSpacing: '.2em' }}>{c.codigo}</b>
              <button className="btn sm" onClick={() => { navigator.clipboard.writeText(c.codigo); toast('Código copiado') }}><Copy size={13} /></button>
              {tel && <a className="btn sm ok" target="_blank" rel="noreferrer" href={`https://wa.me/55${tel}?text=${encodeURIComponent(msg(c.nome, c.codigo))}`}><MessageCircle size={13} />Enviar</a>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function Equipe() {
  const b = useBase()
  const { abrir } = useUI()
  const [inativos, setInativos] = useState(false)
  if (b.carregando) return <Layout titulo="Equipe"><Carregando /></Layout>
  const seg = startOfWeek(new Date(), { weekStartsOn: 1 })
  const dias = Array.from({ length: 7 }, (_, i) => iso(addDays(seg, i)))
  const confSet = new Set(conflitos(b.tarefas, b.espacos, hojeISO()).map((c) => c.pessoa_id + '|' + c.data))
  const lista = b.pessoas.filter((p) => p.ativo !== inativos)
  return (
    <Layout titulo="Equipe" acao={<button className="btn" onClick={() => abrir(<PessoaForm />)}><Plus size={16} />Cadastrar pessoa</button>}>
      <AvisosCelular compacto dispensavel />
      <CodigosPendentes />
      <div className="toolbar"><div className="seg"><button className={!inativos ? 'on' : ''} onClick={() => setInativos(false)}>Ativos</button><button className={inativos ? 'on' : ''} onClick={() => setInativos(true)}>Inativos</button></div></div>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="tab-fixa" style={{ minWidth: 900 }}>
          <thead><tr><th>Pessoa</th><th>Especialidade</th><th>Vínculo</th><th>Lotação</th><th>Esta semana (seg → dom)</th><th>Abertas</th><th>Acesso</th></tr></thead>
          <tbody>
            {lista.map((p) => {
              const abertas = b.tarefas.filter((t) => naTarefa(t, p.id) && t.status !== 'concluida').length
              const adm = p.papeis.filter((x) => x !== 'profissional')
              return (
                <tr key={p.id} className="click" {...clicavel(() => abrir(<PessoaForm p={p} />))}>
                  <td><b>{p.nome}</b><div className="small muted">{[p.empresa, p.whatsapp, adm.map((x) => PAPEIS[x as keyof typeof PAPEIS]).join(', ')].filter(Boolean).join(' · ')}</div></td>
                  <td>{p.especialidade ? b.especialidade(p.especialidade) : <span className="faint">—</span>}</td>
                  <td><span className={`tag ${p.vinculo === 'interno' ? '' : p.vinculo === 'prestador' ? 'blue' : 'amber'}`}>{VINCULOS[p.vinculo as keyof typeof VINCULOS]}</span></td>
                  <td>{p.espaco_fixo ? <EspTag e={b.esp(p.espaco_fixo)} /> : p.papeis.includes('profissional') ? <span className="tag">Volante</span> : <span className="faint">—</span>}</td>
                  <td>
                    {p.papeis.includes('profissional') && (
                      <div className="week-dots">
                        {dias.map((d, i) => {
                          const es = [...new Set(b.tarefas.filter((t) => naTarefa(t, p.id) && noDia(t, d) && !t.cancelada_em).map((t) => t.espaco_id))]
                          const cor = es.length ? b.esp(es[0])?.cor : undefined
                          return <i key={d} className={confSet.has(p.id + '|' + d) ? 'x' : ''} title={es.map((x) => b.esp(x)?.curto).join(' + ') || 'livre'} style={cor ? { background: cor, color: '#fff' } : undefined}>{'STQQSSD'[i]}</i>
                        })}
                      </div>
                    )}
                  </td>
                  <td>{abertas || ''}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {p.ativo && p.vinculo !== 'externo' && (
                      <button className="btn sm" title="Gerar link de acesso" onClick={(e) => { e.stopPropagation(); abrir(<Convite p={p} />) }}>
                        <Send size={13} />{p.user_id ? 'Novo acesso' : 'Convidar'}
                      </button>
                    )}{' '}
                    <Pencil size={14} color="var(--faint)" style={{ display: 'inline', verticalAlign: 'middle' }} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!lista.length && <Vazio>{inativos ? 'Ninguém inativo.' : 'Ninguém cadastrado ainda.'}</Vazio>}
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>
        Cada quadrado é um dia, na cor do espaço onde a pessoa vai estar. Contorno vermelho = conflito.<br />
        <b>Equipe da igreja</b> e <b>prestador com acesso</b> entram com nome + código. <b>Prestador sem acesso</b> não aparece no login: a Gestão registra o andamento.
      </p>
    </Layout>
  )
}

export function Config() {
  const b = useBase()
  const ac = useAcoes()
  const [limite, setLimite] = useState<string | null>(null)
  const [novoLocal, setNovoLocal] = useState('')
  if (b.carregando || !b.config) return <Layout titulo="Configurações"><Carregando /></Layout>
  const lim = limite ?? String(Number(b.config.limite_conselho))
  const nomes = (ids: string[]) => ids.map((i) => b.esp(i)?.curto).join(', ')
  return (
    <Layout titulo="Configurações">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16, alignItems: 'start' }}>
        <div className="card pad">
          <div className="sec-h"><h2>Aprovação do conselho</h2></div>
          <p className="small muted" style={{ marginTop: 0 }}>Pedidos com valor <b>a partir</b> deste limite vão para o conselho. Abaixo dele, o Financeiro aprova sozinho. Hoje: <b>{dinheiro(Number(b.config.limite_conselho))}</b> por pedido.</p>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="fld grow"><label>Limite (R$)</label><input inputMode="numeric" value={lim} onChange={(e) => setLimite(e.target.value.replace(/\D/g, ''))} /></div>
            <BotaoAcao disabled={!Number(lim)} acao={async () => { await ac.salvar('config', { limite_conselho: Number(lim) }, 1, 'Limite atualizado'); setLimite(null) }}>Salvar</BotaoAcao>
          </div>
        </div>

        <div className="card pad">
          <div className="sec-h"><h2>Endereços e deslocamento</h2></div>
          {Object.entries(GRUPOS_RUA).map(([g, l]) => (
            <div className="item" key={g}><div className="grow"><b>{l}</b><div className="row" style={{ marginTop: 4 }}>{b.espacos.filter((e) => e.grupo_rua === g).map((e) => <EspTag key={e.id} e={e} />)}</div></div></div>
          ))}
          <p className="small muted" style={{ marginBottom: 0 }}>Na mesma rua, a pessoa pode atender dois espaços no mesmo dia, desde que em horários diferentes. Em ruas diferentes, só um espaço por dia. A Gestão pode autorizar exceções com justificativa.</p>
        </div>

        <div className="card pad">
          <div className="sec-h"><h2>Cultos fixos</h2></div>
          {b.cultos.map((c) => (
            <div className="item" key={c.id}><div className="ico amber"><CalendarDays size={17} /></div><div className="grow"><b>{c.nome}</b><div className="small muted">{DIAS[c.dia_semana]} · {periodoTxt(c)} · {nomes(c.espacos)}</div></div></div>
          ))}
          <p className="small muted" style={{ marginBottom: 0 }}>A agenda avisa quando uma tarefa cai num horário de culto.</p>
        </div>

        <div className="card pad">
          <div className="sec-h"><h2>Eventos (sábados e outros)</h2></div>
          <Alerta tipo="blue">Os eventos vão vir do <b>sistema de eventos</b>, que será integrado a este. Até lá, a agenda só conhece os cultos fixos e <b>não avisa sobre eventos de sábado</b>.</Alerta>
        </div>

        <div className="card pad">
          <div className="sec-h"><h2>Locais de guarda de material</h2></div>
          <p className="small muted" style={{ marginTop: 0 }}>Todo material que chega é registrado com local e quem recebeu.</p>
          {b.locais.map((l) => (
            <div className="item" key={l.id}><div className="ico green"><Box size={17} /></div><div className="grow">{l.nome}</div>
              <BotaoAcao className="btn sm ghost" acao={() => ac.salvar('locais_guarda', { ativo: false }, l.id, 'Local removido')}><X size={14} /></BotaoAcao></div>
          ))}
          <div className="row" style={{ marginTop: 8 }}>
            <input className="f grow" style={{ fontWeight: 500 }} placeholder="Ex.: Armário da técnica · Portal BV" value={novoLocal} onChange={(e) => setNovoLocal(e.target.value)} />
            <BotaoAcao className="btn" disabled={!novoLocal.trim()} acao={async () => { await ac.salvar('locais_guarda', { nome: novoLocal.trim(), ordem: b.locais.length + 1 }, null, 'Local adicionado'); setNovoLocal('') }}>Adicionar</BotaoAcao>
          </div>
        </div>

        <div className="card pad">
          <div className="sec-h"><h2>Envio de código pelo WhatsApp</h2>{b.config.whatsapp_ativo ? <span className="tag green">Ativo</span> : <span className="tag amber">Manual</span>}</div>
          {b.config.whatsapp_ativo
            ? <p className="small muted">Os códigos de acesso são enviados automaticamente pelo número oficial da igreja.</p>
            : <p className="small muted">Ainda sem número oficial. Quando alguém pede para entrar, o código aparece em <b>Equipe</b> para a Gestão repassar (botão "Enviar" abre o WhatsApp com a mensagem pronta).</p>}
        </div>

        <ErrosApp b={b} />
      </div>
    </Layout>
  )
}

/** Erros que aconteceram no aparelho de alguém (o mesmo erro da mesma pessoa vira uma linha só) */
function ErrosApp({ b }: { b: Base }) {
  const { tem } = useAuth()
  const { toast } = useUI()
  const qc = useQueryClient()
  const erros = useErros(tem('gestao'))
  const [aberto, setAberto] = useState<number | null>(null)
  if (!tem('gestao')) return null
  const lista = erros.data ?? []
  const resolver = async (ids: number[]) => {
    const { error } = await supabase.from('erros_app').delete().in('id', ids)
    if (error) return toast('Não foi possível apagar.', true)
    qc.invalidateQueries({ queryKey: ['erros'] })
    toast(ids.length > 1 ? 'Lista limpa' : 'Marcado como resolvido')
  }
  return (
    <div className="card pad">
      <div className="sec-h"><h2>Erros do app</h2>{lista.length ? <span className="tag amber">{lista.length}</span> : <span className="tag green">Nenhum</span>}
        <div className="spacer" />{lista.length > 1 && <button className="btn sm ghost" onClick={() => resolver(lista.map((e) => e.id))}>Limpar tudo</button>}</div>
      <p className="small muted" style={{ marginTop: 0 }}>Quando uma tela quebra no aparelho de alguém, fica registrado aqui (por 30 dias). Versão no ar: <b>{VERSAO}</b>.</p>
      {erros.isLoading && <div className="small muted">Carregando…</div>}
      {!erros.isLoading && !lista.length && <Vazio>Nenhum erro registrado.</Vazio>}
      {lista.slice(0, 30).map((e) => (
        <div className="erro-item" key={e.id}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <Bug size={16} style={{ color: 'var(--danger)', flex: 'none', marginTop: 2 }} />
            <div className="grow">
              <b>{e.mensagem}</b>
              <div className="small muted">{b.pessoa(e.pessoa_id)?.nome ?? 'Alguém'} · {e.rota ?? '—'} · {e.vezes > 1 ? `${e.vezes} vezes, última ` : ''}{haQuanto(e.ultimo)}{e.versao && e.versao !== VERSAO ? ` · versão antiga (${e.versao})` : ''}</div>
              {aberto === e.id && <pre>{(e.pilha ?? 'Sem detalhes.') + (e.agente ? '\n\n' + e.agente : '')}</pre>}
            </div>
            <button className="btn sm ghost" onClick={() => setAberto(aberto === e.id ? null : e.id)}>{aberto === e.id ? 'Fechar' : 'Detalhes'}</button>
            <button className="btn sm ghost" title="Marcar como resolvido" aria-label="Marcar como resolvido" onClick={() => resolver([e.id])}><X size={14} /></button>
          </div>
        </div>
      ))}
    </div>
  )
}
