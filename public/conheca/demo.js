// Demonstração jogável: uma versão simplificada do sistema, só nesta página.
// Quatro pessoas (abas) dividem os mesmos dados; o que uma faz chega para a outra.
(() => {
  const $ = (s, r = document) => r.querySelector(s)
  const ESP = {
    pbv: ['Ponte Boa Viagem', '#2f6fed'], pat: ['O Pátio', '#8b5cf6'], ptb: ['Portal BV', '#e0457b'],
    pra: ['Ponte Recife Antigo', '#e08a1e'], tra: ['Portal RA', '#0e9bb5'], pcf: ['Casa Forte', '#1f9d6b'],
  }
  const PES = [{ id: 'marcos', n: 'Marcos', e: 'Elétrica' }, { id: 'davi', n: 'Davi', e: 'Pintura' }, { id: 'tiago', n: 'Tiago', e: 'Hidráulica' }]
  const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex']
  const DIAS_L = ['segunda', 'terça', 'quarta', 'quinta', 'sexta']
  const LOCAIS = ['Almoxarifado · Portal BV', 'Secretaria · Ponte Boa Viagem', 'Sala de manutenção · O Pátio']
  const ABAS = [
    { id: 'gestao', n: 'Paulo', p: 'Gestão', c: '#55e8e7' },
    { id: 'campo', n: 'Marcos', p: 'Equipe de campo', c: '#8fb4ff' },
    { id: 'fin', n: 'Lia', p: 'Financeiro', c: '#f5b25c' },
    { id: 'sec', n: 'Sara', p: 'Secretaria', c: '#c9b1ff' },
  ]
  const MISSOES = [
    { id: 'agendar', aba: 'gestao', t: 'Gestão: arraste <b>Infiltração no salão</b> da faixa "A agendar" para alguém da agenda.' },
    { id: 'conflito', aba: 'gestao', t: 'Gestão: arraste <b>Revisar quadro elétrico</b> do Marcos para segunda e veja o aviso de conflito.' },
    { id: 'concluir', aba: 'campo', t: 'Campo: inicie e conclua <b>Trocar lâmpadas</b> com foto.' },
    { id: 'pedir', aba: 'campo', t: 'Campo: peça material para uma tarefa.' },
    { id: 'comprar', aba: 'fin', t: 'Financeiro: aprove o pedido e registre a compra.' },
    { id: 'chegou', aba: 'sec', t: 'Secretaria: confirme que o material chegou e onde ficou.' },
    { id: 'conferir', aba: 'gestao', t: 'Gestão: confira o serviço que o Marcos concluiu.' },
  ]
  const ICO = (id, w = 16) => `<svg width="${w}" height="${w}"><use href="#${id}"/></svg>`
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const nomeP = (id) => PES.find((p) => p.id === id)?.n ?? ''
  const aba = (id) => ABAS.find((a) => a.id === id)

  const inicial = () => ({
    tarefas: [
      { id: 't1', titulo: 'Trocar lâmpadas do estacionamento', esp: 'pat', p: 'marcos', d: 0, st: 'agendada' },
      { id: 't3', titulo: 'Vazamento na pia do banheiro', esp: 'ptb', p: 'tiago', d: 0, st: 'agendada' },
      { id: 't2', titulo: 'Pintar o corredor Kids', esp: 'pbv', p: 'davi', d: 1, st: 'agendada' },
      { id: 't4', titulo: 'Revisar quadro elétrico', esp: 'pra', p: 'marcos', d: 2, st: 'agendada' },
      { id: 't6', titulo: 'Trocar torneira da cozinha', esp: 'tra', p: 'tiago', d: 3, st: 'agendada' },
      { id: 't5', titulo: 'Infiltração no salão', esp: 'pcf', p: null, d: null, st: 'nova' },
    ],
    mats: [], feitas: {}, aba: 'gestao', avisos: { gestao: 0, campo: 0, fin: 0, sec: 0 }, ultimo: {},
    form: false, sel: null, pedindo: null, reportou: false, seq: 10, cam: null,
  })
  let S = inicial()
  const corpo = $('#dm-corpo')
  if (!corpo) return

  /* ---------- regras ---------- */
  function conflitos() {
    const r = []
    for (const p of PES) for (let d = 0; d < 5; d++) {
      const ts = S.tarefas.filter((t) => t.p === p.id && t.d === d)
      const esps = [...new Set(ts.map((t) => t.esp))]
      if (esps.length > 1) r.push({ p: p.id, d, ids: ts.map((t) => t.id), esps })
    }
    return r
  }
  function feita(id) {
    if (S.feitas[id]) return
    S.feitas[id] = true
    const n = Object.keys(S.feitas).length
    const el = document.querySelector(`#dm-missoes li[data-m="${id}"]`)
    if (el) { const r = el.getBoundingClientRect(); confete(r.left + 20, r.top + 14, 26) }
    if (n === MISSOES.length) setTimeout(() => { $('#dm-parabens').classList.add('on'); confete(innerWidth / 2, innerHeight / 2.4, 220) }, 700)
  }
  function avisar(para, texto) {
    S.ultimo[para] = texto
    if (S.aba !== para) {
      S.avisos[para]++
      toast(`${aba(para).n} recebeu um aviso: ${texto}`, para)
    } else if (para === 'campo') setTimeout(() => toastCel(texto), 200)
  }
  function mover(id, p, d) {
    const t = S.tarefas.find((x) => x.id === id)
    if (!t || (t.p === p && t.d === d)) return
    if (t.st === 'concluida' || t.st === 'conferida') { toast('Tarefa concluída não muda de lugar.', 'gestao'); return }
    t.p = p; t.d = d
    if (p == null) { t.st = 'nova'; render(); return }
    if (t.st === 'nova') t.st = 'agendada'
    if (id === 't5') feita('agendar')
    avisar(p === 'marcos' ? 'campo' : 'gestao', p === 'marcos' ? `${t.titulo} agora é na ${DIAS_L[d]}.` : `${nomeP(p)} recebeu ${t.titulo}.`)
    const c = conflitos().find((x) => x.ids.includes(id))
    if (c) feita('conflito')
    render()
  }
  function matDe(tid) { return S.mats.find((m) => m.t === tid) }

  /* ---------- telas ---------- */
  function cardAgenda(t, erro) {
    const [en, ec] = ESP[t.esp]
    const st = { execucao: 'Em execução', concluida: 'Concluída · conferir', conferida: 'Conferida ✓' }[t.st]
    const m = matDe(t.id)
    return `<div class="dm-card${erro ? ' erro' : ''}${S.sel === t.id ? ' sel' : ''}" style="--c:${ec}" data-id="${t.id}" tabindex="0" role="button" aria-label="${esc(t.titulo)}, ${en}. Arraste para remarcar.">
      <b>${esc(t.titulo)}</b><small>${en}</small>${st ? `<span class="st">${st}</span>` : ''}${m && m.st !== 'chegou' ? '<span class="st" style="color:#6a3fc1">Aguardando material</span>' : ''}</div>`
  }
  function vGestao() {
    const cf = conflitos(), ids = new Set(cf.flatMap((c) => c.ids))
    const novas = S.tarefas.filter((t) => t.p == null)
    let h = `<div class="dm-topo"><h3>Agenda da equipe<small>Semana de 8 a 12 de dezembro · você é o Paulo, da Gestão</small></h3>
      <button class="dmb" data-a="form">${ICO('i-mais')}Nova demanda</button></div>`
    if (S.form) h += `<form class="dm-form" data-f="nova"><label>O que precisa ser feito<input name="t" required maxlength="60" placeholder="Ex.: Trocar a fechadura da sala 2" autocomplete="off"></label>
      <label>Espaço<select name="e">${Object.entries(ESP).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
      <button class="dmb" type="submit">Criar</button></form>`
    for (const c of cf) h += `<div class="dm-alerta" role="alert">${ICO('i-alerta', 20)}<span><b>${nomeP(c.p)}</b> está em ${c.esps.length} endereços na ${DIAS_L[c.d]}: ${c.esps.map((e) => ESP[e][0]).join(' e ')}. Arraste uma das tarefas para outro dia.</span></div>`
    h += `<div class="dm-bandeja" data-cel="nova" tabindex="0"><small>A agendar</small>${novas.map((t) => cardAgenda(t)).join('') || '<span style="color:var(--muted);font-size:14px">Nada esperando agenda.</span>'}</div>`
    h += `<div class="dm-gradewrap"><div class="dm-grade"><div class="h"></div>${DIAS.map((d, i) => `<div class="h${i === 0 ? ' hoje' : ''}">${d}${i === 0 ? ' · hoje' : ''}</div>`).join('')}`
    for (const p of PES) {
      h += `<div class="p">${p.n}<small>${p.e}</small></div>`
      for (let d = 0; d < 5; d++) {
        const ts = S.tarefas.filter((t) => t.p === p.id && t.d === d)
        const confl = cf.some((c) => c.p === p.id && c.d === d)
        h += `<div class="dm-cel${confl ? ' conflito' : ''}" data-cel="${p.id}:${d}" tabindex="0" aria-label="${p.n}, ${DIAS_L[d]}">${ts.map((t) => cardAgenda(t, ids.has(t.id))).join('')}</div>`
      }
    }
    h += `</div></div>`
    // atenção
    const conferir = S.tarefas.filter((t) => t.st === 'concluida')
    const chegou = S.mats.filter((m) => m.st === 'chegou')
    const itens = [
      ...conferir.map((t) => `<div class="dm-item"><div class="meio"><b>Conferir: ${esc(t.titulo)}</b><small>${nomeP(t.p)} concluiu com foto · ${ESP[t.esp][0]}</small></div><button class="dmb ok" data-a="conferir" data-id="${t.id}">${ICO('i-ok')}Conferir</button></div>`),
      ...S.tarefas.filter((t) => t.st === 'nova' && t.rep).map((t) => `<div class="dm-item"><div class="meio"><b>Problema reportado: ${esc(t.titulo)}</b><small>Por ${nomeP(t.rep)} pelo celular · arraste da faixa "A agendar"</small></div></div>`),
      ...chegou.map((m) => `<div class="dm-item"><div class="meio"><b>Material chegou: ${esc(m.item)}</b><small>${m.local} · ${nomeP('marcos')} foi avisado</small></div></div>`),
    ]
    h += `<div class="dm-painel" style="margin-top:14px"><h4>Precisa da sua atenção <em>${itens.length} ${itens.length === 1 ? 'item' : 'itens'}</em></h4><div class="dm-lista">${itens.join('') || '<div class="dm-vazio"><b>Nada pendente.</b>Quando alguém concluir um serviço, ele aparece aqui para você conferir.</div>'}</div></div>`
    return h
  }
  function trilha(st) {
    const ord = ['pedido', 'aprovado', 'comprado', 'chegou'], i = ord.indexOf(st)
    return `<div class="dm-trilha">${['Pedido', 'Aprovado', 'Comprado', 'Chegou'].map((n, k) => `<span class="${k <= i ? 'on' : ''}">${n}</span>`).join('')}</div>`
  }
  function vCampo() {
    const minhas = S.tarefas.filter((t) => t.p === 'marcos' && t.d === 0)
    const depois = S.tarefas.filter((t) => t.p === 'marcos' && t.d > 0).sort((a, b) => a.d - b.d)
    const card = (t) => {
      const [en, ec] = ESP[t.esp], m = matDe(t.id)
      const selo = { agendada: '<span class="selo ag">Agendada</span>', execucao: '<span class="selo ex">Em execução</span>', concluida: '<span class="selo ok">Concluída</span>', conferida: '<span class="selo ok">Conferida ✓</span>' }[t.st] || ''
      let bts = ''
      if (t.st === 'agendada') bts = `<button class="dmb" data-a="iniciar" data-id="${t.id}">${ICO('i-play')}Iniciar</button>`
      if (t.st === 'execucao') bts = `<button class="dmb ok" data-a="concluir" data-id="${t.id}">${ICO('i-cam')}Concluir</button>`
      if (bts && !m) bts += `<button class="dmb cl" data-a="pedir" data-id="${t.id}">${ICO('i-caixa')}Material</button>`
      if (bts && m) bts += `<span></span>`
      const matTxt = m && ({ pedido: `Pedido: ${esc(m.item)} · com o Financeiro`, aprovado: `Aprovado: ${esc(m.item)} · aguardando compra`, comprado: `Comprado: ${esc(m.item)} · chega amanhã`, chegou: `Chegou! Retire em ${m.local}` }[m.st])
      return `<div class="cel-card" style="--c:${ec}"><div class="l1"><span>● ${en}</span>${selo}</div><b>${esc(t.titulo)}</b><small>${DIAS_L[t.d]}, manhã</small>
        ${m ? `<div class="mat${m.st === 'chegou' ? ' chegou' : ''}">${matTxt}</div>` : ''}
        ${S.pedindo === t.id ? `<form class="ped" data-f="pedir" data-id="${t.id}"><input name="i" value="Cabo 2,5 mm, 20 metros" maxlength="50" aria-label="O que precisa"><button class="dmb" type="submit">Enviar</button></form>` : ''}
        ${t.st === 'concluida' ? '<div class="mat chegou">Concluída com foto · a Gestão vai conferir</div>' : ''}
        ${t.st === 'conferida' ? '<div class="mat chegou">Conferida pela Gestão ✓</div>' : ''}
        ${bts ? `<div class="bts">${bts}</div>` : ''}</div>`
    }
    return `<div class="dm-celwrap">
      <div class="dm-tel"><div class="tela">
        <div class="toast-cel" id="toast-cel"><div class="ic">${ICO('i-sino', 18)}</div><div id="toast-cel-t"></div></div>
        <div class="topo-cel"><small>Segunda, 8 de dezembro · Elétrica</small><b>Olá, Marcos</b></div>
        <div class="rol">
          <small style="font-weight:800;color:var(--muted);font-size:12px;letter-spacing:.08em;text-transform:uppercase">Hoje</small>
          ${minhas.map(card).join('') || '<div class="dm-vazio"><b>Nada para hoje.</b>Quando a Gestão escalar você, aparece aqui.</div>'}
          ${depois.length ? `<small style="font-weight:800;color:var(--muted);font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin-top:6px">Próximos dias</small>${depois.map((t) => `<div class="cel-card" style="--c:${ESP[t.esp][1]};padding:11px 14px"><div class="l1" style="margin:0"><span>● ${ESP[t.esp][0]}</span><span style="color:var(--muted)">${DIAS[t.d]}</span></div><b style="font-size:14px">${esc(t.titulo)}</b></div>`).join('')}` : ''}
          <button class="reportar" data-a="reportar" ${S.reportou ? 'disabled style="opacity:.5"' : ''}>${ICO('i-alerta')}${S.reportou ? 'Problema enviado para a Gestão' : 'Reportar um problema'}</button>
        </div>
        <div class="rodape-cel"><span>Hoje</span><span>Minha semana</span><span>Material</span><span>Avisos</span></div>
        <div class="cam${S.cam ? ' on' : ''}" id="cam"><div class="visor"></div><div class="flash"></div><p>Fotografe o serviço pronto</p><button class="disparo" data-a="foto" aria-label="Tirar foto"></button></div>
      </div></div>
      <div class="dm-explica">
        <span class="olho">Você é o Marcos</span>
        <h4>O app da equipe de campo.</h4>
        <p>É assim que aparece no celular de quem executa. Sem senha, só o que é dele.</p>
        <ul><li>Toque em <b>Iniciar</b> ao chegar e em <b>Concluir</b> ao terminar, com foto.</li><li>Faltou algo? <b>Material</b> pede direto ao Financeiro.</li><li>Viu algo quebrado? <b>Reportar um problema</b> vira demanda na hora.</li></ul>
      </div></div>`
  }
  function vFin() {
    const ms = S.mats.filter((m) => m.st === 'pedido' || m.st === 'aprovado')
    const feitos = S.mats.filter((m) => m.st === 'comprado' || m.st === 'chegou')
    const total = feitos.reduce((s, m) => s + m.valor, 0)
    return `<div class="dm-topo"><h3>Compras de material<small>Você é a Lia, do Financeiro</small></h3></div>
      <div class="dm-lado"><div class="dm-painel"><h4>Esperando você <em>${ms.length}</em></h4><div class="dm-lista">
      ${ms.map((m) => { const t = S.tarefas.find((x) => x.id === m.t); return `<div class="dm-item" style="flex-wrap:wrap"><div class="meio"><b>${esc(m.item)}</b><small>Pedido por Marcos · ${esc(t.titulo)} · estimado R$ ${m.valor}</small>${trilha(m.st)}</div>
        ${m.st === 'pedido' ? `<button class="dmb" data-a="aprovar" data-id="${m.id}">${ICO('i-ok')}Aprovar</button>` : `<button class="dmb ok" data-a="comprar" data-id="${m.id}">${ICO('i-caixa')}Registrar compra</button>`}</div>` }).join('')
        || `<div class="dm-vazio"><b>Nenhum pedido esperando.</b>Vá na aba do Marcos e peça material para uma tarefa. <br><button class="dmb cl" style="margin-top:10px" data-a="aba" data-aba="campo">Ir para Equipe de campo</button></div>`}
      </div></div>
      <div class="dm-painel"><h4>Comprado na semana</h4><div class="bric" style="font-size:44px;color:var(--brand)">R$ ${total.toLocaleString('pt-BR')}</div><p style="color:var(--muted);font-size:14px;margin-top:6px">Entra sozinho no gasto do espaço e do projeto. Acima de R$ 5.000, o pedido passa pelo conselho antes.</p>
      ${feitos.map((m) => `<div class="dm-item" style="margin-top:10px"><div class="meio"><b>${esc(m.item)}</b><small>Elétrica Boa Viagem · ${m.st === 'chegou' ? 'recebido' : 'a caminho'}</small></div></div>`).join('')}</div></div>`
  }
  function vSec() {
    const vem = S.mats.filter((m) => m.st === 'comprado')
    const ok = S.mats.filter((m) => m.st === 'chegou')
    return `<div class="dm-topo"><h3>Recebimentos<small>Você é a Sara, da Secretaria</small></h3></div>
      <div class="dm-lado"><div class="dm-painel"><h4>Para chegar <em>${vem.length}</em></h4><div class="dm-lista">
      ${vem.map((m) => `<form class="dm-item" data-f="chegou" data-id="${m.id}" style="flex-wrap:wrap"><div class="meio" style="min-width:200px"><b>${esc(m.item)}</b><small>Comprado pela Lia · previsão amanhã</small></div>
        <select name="l" style="font:inherit;font-size:14px;padding:9px;border-radius:10px;border:1.5px solid var(--line)" aria-label="Onde ficou guardado">${LOCAIS.map((l) => `<option>${l}</option>`).join('')}</select>
        <button class="dmb" type="submit">${ICO('i-ok')}Chegou</button></form>`).join('')
        || `<div class="dm-vazio"><b>Nada a caminho.</b>Quando o Financeiro registrar uma compra, ela aparece aqui.${S.mats.length ? '' : '<br><button class="dmb cl" style="margin-top:10px" data-a="aba" data-aba="campo">Começar pelo pedido do Marcos</button>'}</div>`}
      </div></div>
      <div class="dm-painel"><h4>Recebidos</h4><div class="dm-lista">${ok.map((m) => `<div class="dm-item"><div class="meio"><b>${esc(m.item)}</b><small>${m.local}</small></div></div>`).join('') || '<div class="dm-vazio">Nada recebido ainda.</div>'}</div></div></div>`
  }
  function render() {
    const abas = $('#dm-abas')
    abas.innerHTML = ABAS.map((a) => `<button class="dm-aba${S.aba === a.id ? ' on' : ''}" role="tab" aria-selected="${S.aba === a.id}" data-aba="${a.id}" style="--c:${a.c}"><span class="av">${a.n[0]}</span><span><b>${a.n}</b><small>${a.p}</small></span><span class="sino${S.avisos[a.id] ? ' on' : ''}">${S.avisos[a.id] || ''}</span></button>`).join('')
    const v = { gestao: vGestao, campo: vCampo, fin: vFin, sec: vSec }
    for (const id of Object.keys(v)) {
      const el = $('#v-' + id)
      el.classList.toggle('on', S.aba === id)
      if (S.aba === id) el.innerHTML = v[id]()
    }
    const n = Object.keys(S.feitas).length
    $('#dm-cont').textContent = n
    $('#dm-barra').style.width = (n / MISSOES.length) * 100 + '%'
    const atual = MISSOES.find((m) => !S.feitas[m.id])
    $('#dm-missoes').innerHTML = MISSOES.map((m, i) => `<li data-m="${m.id}" class="${S.feitas[m.id] ? 'feita' : m === atual ? 'atual' : ''}"><span class="n">${S.feitas[m.id] ? '✓' : i + 1}</span><span>${m.t}${m === atual && S.aba !== m.aba ? `<br><button data-a="aba" data-aba="${m.aba}">Ir para ${aba(m.aba).n} →</button>` : ''}</span></li>`).join('')
    if (S.form) $('#v-gestao input[name=t]')?.focus()
    if (S.pedindo) $('#v-campo .ped input')?.select()
  }
  function irAba(id) {
    S.aba = id; S.sel = null
    const tinha = S.avisos[id]
    S.avisos[id] = 0
    render()
    if (id === 'campo' && tinha && S.ultimo.campo) setTimeout(() => toastCel(S.ultimo.campo), 350)
  }

  /* ---------- avisos ---------- */
  function toast(txt, para) {
    const a = aba(para) || ABAS[0], box = $('#dm-avisos')
    const el = document.createElement('div')
    el.className = 'dm-toast'
    el.innerHTML = `<i style="--c:${a.c}">${a.n[0]}</i>${esc(txt)}`
    box.appendChild(el)
    while (box.children.length > 3) box.firstChild.remove()
    setTimeout(() => { el.classList.add('sai'); setTimeout(() => el.remove(), 400) }, 3600)
  }
  function toastCel(txt) {
    const t = $('#toast-cel'); if (!t) return
    $('#toast-cel-t').innerHTML = `<b>Aviso</b><br>${esc(txt)}`
    t.classList.add('on')
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 3400)
  }

  /* ---------- ações ---------- */
  const acoes = {
    aba: (b) => irAba(b.dataset.aba),
    form: () => { S.form = !S.form; render() },
    conferir: (b) => {
      const t = S.tarefas.find((x) => x.id === b.dataset.id); t.st = 'conferida'
      if (t.p === 'marcos') feita('conferir')
      avisar(t.p === 'marcos' ? 'campo' : 'gestao', `Paulo conferiu: ${t.titulo}.`); render()
    },
    iniciar: (b) => { const t = S.tarefas.find((x) => x.id === b.dataset.id); t.st = 'execucao'; avisar('gestao', `Marcos iniciou ${t.titulo}.`); render() },
    concluir: (b) => { S.cam = b.dataset.id; render() },
    foto: () => {
      const f = $('#cam .flash')
      f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' })
      setTimeout(() => {
        const t = S.tarefas.find((x) => x.id === S.cam); t.st = 'concluida'; S.cam = null
        if (t.id === 't1') feita('concluir')
        avisar('gestao', `Marcos concluiu ${t.titulo} com foto.`); render()
      }, 450)
    },
    pedir: (b) => { S.pedindo = S.pedindo === b.dataset.id ? null : b.dataset.id; render() },
    reportar: () => {
      if (S.reportou) return
      S.reportou = true
      S.tarefas.push({ id: 't' + ++S.seq, titulo: 'Tomada queimada na recepção', esp: 'pbv', p: null, d: null, st: 'nova', rep: 'marcos' })
      avisar('gestao', 'Marcos reportou: tomada queimada na recepção.'); render()
    },
    aprovar: (b) => { const m = S.mats.find((x) => x.id === b.dataset.id); m.st = 'aprovado'; avisar('campo', `Seu pedido foi aprovado: ${m.item}.`); render() },
    comprar: (b) => {
      const m = S.mats.find((x) => x.id === b.dataset.id); m.st = 'comprado'
      feita('comprar'); avisar('sec', `Compra a caminho: ${m.item}.`); avisar('campo', `Comprado: ${m.item}. Chega amanhã.`); render()
    },
  }
  const forms = {
    nova: (f) => {
      const t = f.t.value.trim(); if (!t) return
      S.tarefas.push({ id: 't' + ++S.seq, titulo: t, esp: f.e.value, p: null, d: null, st: 'nova' })
      S.form = false; toast('Demanda criada. Arraste da faixa "A agendar" para a agenda.', 'gestao'); render()
    },
    pedir: (f) => {
      const item = f.i.value.trim() || 'Material'
      S.mats.push({ id: 'm' + ++S.seq, t: f.dataset.id, item, st: 'pedido', valor: 180 + Math.round(Math.random() * 12) * 10 })
      S.pedindo = null; feita('pedir'); avisar('fin', `Marcos pediu: ${item}.`); render()
    },
    chegou: (f) => {
      const m = S.mats.find((x) => x.id === f.dataset.id); m.st = 'chegou'; m.local = f.l.value
      feita('chegou'); avisar('campo', `Material chegou: retire em ${m.local}.`); avisar('gestao', `Material chegou: ${m.item}.`); render()
    },
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]')
    if (b && (corpo.contains(b) || b.closest('#dm-missoes') || b.closest('#dm-abas'))) { e.preventDefault(); acoes[b.dataset.a]?.(b); return }
    const ab = e.target.closest('#dm-abas [data-aba]')
    if (ab) irAba(ab.dataset.aba)
  })
  corpo.addEventListener('submit', (e) => { const f = e.target.closest('[data-f]'); if (f) { e.preventDefault(); forms[f.dataset.f]?.(f) } })
  $('#dm-zerar').addEventListener('click', () => { S = inicial(); $('#dm-parabens').classList.remove('on'); render(); toast('Tudo de volta ao começo.', 'gestao') })
  $('#dm-denovo').addEventListener('click', () => { S = inicial(); $('#dm-parabens').classList.remove('on'); render() })

  /* ---------- arrastar (mouse e toque) ---------- */
  let arr = null
  const alvoEm = (x, y) => document.elementFromPoint(x, y)?.closest('[data-cel]')
  const soltar = (cel, id) => {
    if (!cel) return
    const v = cel.dataset.cel
    if (v === 'nova') mover(id, null, null)
    else { const [p, d] = v.split(':'); mover(id, p, +d) }
  }
  corpo.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('#v-gestao .dm-card')
    if (!c || e.button > 0) return
    arr = { id: c.dataset.id, el: c, x: e.clientX, y: e.clientY, ativo: false }
    c.setPointerCapture(e.pointerId)
  })
  corpo.addEventListener('pointermove', (e) => {
    if (!arr) return
    if (!arr.ativo && Math.hypot(e.clientX - arr.x, e.clientY - arr.y) > 6) {
      arr.ativo = true
      const r = arr.el.getBoundingClientRect()
      arr.g = arr.el.cloneNode(true); arr.g.classList.add('dm-fantasma'); arr.g.style.width = r.width + 'px'
      arr.dx = e.clientX - r.left; arr.dy = e.clientY - r.top
      document.body.appendChild(arr.g); document.body.classList.add('dm-arrastando'); arr.el.style.opacity = '.35'
    }
    if (arr.ativo) {
      arr.g.style.left = e.clientX - arr.dx + 'px'; arr.g.style.top = e.clientY - arr.dy + 'px'
      const a = alvoEm(e.clientX, e.clientY)
      if (a !== arr.alvo) { arr.alvo?.classList.remove('alvo'); a?.classList.add('alvo'); arr.alvo = a }
    }
  })
  const fim = (e) => {
    if (!arr) return
    const a = arr
    arr = null
    if (a.ativo) {
      a.g.remove(); document.body.classList.remove('dm-arrastando'); a.alvo?.classList.remove('alvo')
      soltar(alvoEm(e.clientX, e.clientY), a.id)
      if (!alvoEm(e.clientX, e.clientY)) render()
    } else { S.sel = S.sel === a.id ? null : a.id; render() }
  }
  corpo.addEventListener('pointerup', fim)
  corpo.addEventListener('pointercancel', (e) => { if (arr?.ativo) { arr.g.remove(); document.body.classList.remove('dm-arrastando') } arr = null; render() })
  // clicar numa célula com um cartão selecionado também move (e funciona no teclado)
  corpo.addEventListener('click', (e) => {
    const cel = e.target.closest('#v-gestao [data-cel]')
    if (cel && S.sel && !e.target.closest('.dm-card')) { const id = S.sel; S.sel = null; soltar(cel, id) }
  })
  corpo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const c = e.target.closest('#v-gestao .dm-card')
    if (c) { e.preventDefault(); S.sel = S.sel === c.dataset.id ? null : c.dataset.id; render(); $(`#v-gestao [data-id="${c.dataset.id}"]`)?.focus(); return }
    const cel = e.target.closest('#v-gestao [data-cel]')
    if (cel && S.sel) { e.preventDefault(); const id = S.sel; S.sel = null; soltar(cel, id) }
  })

  /* ---------- confete ---------- */
  const cv = $('#confete'), cx = cv.getContext('2d')
  let parts = [], rodando = false
  const CORES = ['#55e8e7', '#37b0af', '#007675', '#ffffff', '#2f6fed', '#8b5cf6', '#e0457b', '#e08a1e', '#1f9d6b']
  function confete(x, y, n) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio
    cx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * (n > 100 ? 12 : 6)
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (n > 100 ? 6 : 3), r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: CORES[i % CORES.length], vida: 1 })
    }
    if (!rodando) { rodando = true; requestAnimationFrame(passo) }
  }
  function passo() {
    cx.clearRect(0, 0, innerWidth, innerHeight)
    parts = parts.filter((p) => p.vida > 0)
    for (const p of parts) {
      p.vy += .25; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vida -= .009
      cx.save(); cx.globalAlpha = Math.min(1, p.vida * 2); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore()
    }
    if (parts.length) requestAnimationFrame(passo); else { rodando = false; cx.clearRect(0, 0, innerWidth, innerHeight) }
  }
  window.confete = confete

  render()
})()
