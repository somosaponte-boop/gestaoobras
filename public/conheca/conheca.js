// Animações da página de apresentação (GSAP + ScrollTrigger + Lenis)
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const html = document.documentElement
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches
  const fino = matchMedia('(hover: hover) and (pointer: fine)').matches
  const temGsap = !!(window.gsap && window.ScrollTrigger)

  /* ---------- rede dos espaços no topo ---------- */
  const NOS = [['pbv', 'Ponte Boa Viagem', 210, 160], ['pat', 'O Pátio', 1390, 120], ['ptb', 'Portal BV', 1480, 470], ['pra', 'Ponte Recife Antigo', 120, 560], ['tra', 'Portal RA', 760, 820], ['pcf', 'Casa Forte', 1180, 790]]
  const LIG = [[0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [3, 0], [0, 2], [1, 4], [3, 5], [0, 5]]
  const rede = $('#rede')
  if (rede) {
    const p = (a, b) => { const [, , x1, y1] = NOS[a], [, , x2, y2] = NOS[b]; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; return `M${x1},${y1} Q${mx + (y2 - y1) * .18},${my - (x2 - x1) * .18} ${x2},${y2}` }
    let s = LIG.map(([a, b]) => `<path class="fio" d="${p(a, b)}"/>`).join('')
    s += LIG.map(([a, b], i) => `<path class="luz" d="${p(a, b)}" style="animation-delay:${-i * 1.3}s;animation-duration:${5 + (i % 4)}s"/>`).join('')
    s += NOS.map(([k, n, x, y]) => `<g class="no" style="--c:var(--${k})"><circle class="halo" cx="${x}" cy="${y}" r="16"/><circle class="miolo" cx="${x}" cy="${y}" r="6"/><text x="${x + 16}" y="${y + 5}">${n}</text></g>`).join('')
    rede.innerHTML = s
  }

  /* ---------- quebra de texto em palavras ---------- */
  function dividir(el) {
    const andar = (no) => {
      for (const n of [...no.childNodes]) {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment()
          n.textContent.split(/(\s+)/).forEach((w) => {
            if (!w) return
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return }
            const o = document.createElement('span'); o.className = 'palavra'
            const i = document.createElement('span'); i.textContent = w; o.appendChild(i); frag.appendChild(o)
          })
          n.replaceWith(frag)
        } else if (n.nodeType === 1 && n.tagName !== 'BR') andar(n)
      }
    }
    andar(el)
    return $$('.palavra > span', el)
  }

  /* ---------- cursor, ímã, inclinação, lupa ---------- */
  if (fino && !reduz) {
    const cur = $('#cursor'), rot = $('#cursor span')
    let cx = -100, cy = -100, tx = cx, ty = cy, viu = false
    cur.style.opacity = 0
    addEventListener('mousemove', (e) => { tx = e.clientX; ty = e.clientY; if (!viu) { viu = true; cx = tx; cy = ty; cur.style.opacity = 1 } })
    const seg = () => { cx += (tx - cx) * .22; cy += (ty - cy) * .22; cur.style.transform = `translate(${cx}px, ${cy}px)`; requestAnimationFrame(seg) }
    seg()
    document.addEventListener('mouseover', (e) => {
      const d = e.target.closest('[data-cursor]'), l = e.target.closest('a, button, summary, [role=button], [data-cel], select, input')
      cur.classList.toggle('grande', !!d && d.dataset.cursor !== 'link')
      cur.classList.toggle('link', !d && !!l)
      rot.textContent = d && d.dataset.cursor !== 'link' ? d.dataset.cursor : ''
    })
    document.addEventListener('mouseleave', () => { cur.style.opacity = 0 })
    document.addEventListener('mouseenter', () => { cur.style.opacity = 1 })

    $$('.mag').forEach((b) => {
      b.addEventListener('mousemove', (e) => {
        const r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
        b.style.setProperty('--mx', x + 'px'); b.style.setProperty('--my', y + 'px')
        b.style.transform = `translate(${(x - r.width / 2) * .28}px, ${(y - r.height / 2) * .35}px)`
      })
      b.addEventListener('mouseleave', () => { b.style.transform = '' })
    })
    $$('.tilt').forEach((c) => {
      c.addEventListener('mousemove', (e) => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
        c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%')
        c.style.transform = `perspective(1400px) rotateX(${(.5 - y) * 5}deg) rotateY(${(x - .5) * 5}deg)`
      })
      c.addEventListener('mouseleave', () => { c.style.transform = ''; c.style.transition = 'transform .6s cubic-bezier(.34,1.56,.64,1), box-shadow .4s'; setTimeout(() => { c.style.transition = '' }, 600) })
    })
    $$('.lupa').forEach((l) => {
      const img = $('img', l), lente = $('.lente', l), Z = 2.6
      l.addEventListener('mousemove', (e) => {
        const r = l.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
        lente.style.left = x - 110 + 'px'; lente.style.top = y - 110 + 'px'
        lente.style.backgroundImage = `url(${img.currentSrc || img.src})`
        lente.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`
        lente.style.backgroundPosition = `${-(x * Z - 110)}px ${-(y * Z - 110)}px`
      })
    })
  }

  /* ---------- menu do celular ---------- */
  const menu = $('#nav .menu')
  const fecharMenu = () => { document.body.classList.remove('gaveta-aberta'); menu.setAttribute('aria-expanded', 'false'); $('#gaveta').setAttribute('aria-hidden', 'true') }
  menu.addEventListener('click', () => {
    const ab = document.body.classList.toggle('gaveta-aberta')
    menu.setAttribute('aria-expanded', ab); $('#gaveta').setAttribute('aria-hidden', !ab)
  })
  $$('#gaveta a').forEach((a) => a.addEventListener('click', fecharMenu))
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharMenu() })

  /* ---------- vídeo ---------- */
  const vid = $('#vid'), capa = $('#vid-capa')
  capa.addEventListener('click', () => { capa.classList.add('some'); vid.controls = true; vid.play() })
  vid.addEventListener('play', () => { capa.classList.add('some'); vid.controls = true })

  /* ---------- telas: no toque, abrir a imagem grande ---------- */
  if (!fino) {
    const t = $('#t-telas'); if (t) t.textContent = 'Telas reais. Toque numa tela para ver de perto.'
    const cx = document.createElement('div')
    cx.id = 'ampliar'; cx.setAttribute('role', 'dialog'); cx.setAttribute('aria-label', 'Tela ampliada')
    cx.innerHTML = '<div class="rolo"><img alt=""></div><button aria-label="Fechar">×</button><p>Arraste para os lados para ver a tela inteira</p>'
    document.body.append(cx)
    cx.addEventListener('click', (e) => { if (e.target === cx || e.target.closest('button')) cx.classList.remove('on') })
    $$('.lupa').forEach((l) => l.addEventListener('click', () => {
      const img = $('img', l), g = $('img', cx)
      g.src = img.currentSrc || img.src; g.alt = img.alt
      cx.classList.add('on'); $('.rolo', cx).scrollLeft = 0
    }))
  }

  /* ---------- sem GSAP (CDN fora do ar) ou movimento reduzido: tudo visível ---------- */
  if (!temGsap || reduz) {
    html.classList.add('sem-anim')
    $('#pre')?.remove()
    $$('.etapa').forEach((e) => e.classList.add('on'))
    $$('.hist li').forEach((e) => e.classList.add('on'))
    $$('.num b').forEach((b) => { b.textContent = b.dataset.n })
    $$('#frase .w').forEach((w) => w.classList.add('on'))
    addEventListener('scroll', () => $('#nav').classList.toggle('rolou', scrollY > 40), { passive: true })
    return
  }

  gsap.registerPlugin(ScrollTrigger)
  const lenis = new Lenis({ lerp: .11, wheelMultiplier: 1 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  lenis.stop()
  // links internos com rolagem suave
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const alvo = a.getAttribute('href'); if (alvo.length < 2) return
    const el = $(alvo); if (!el) return
    e.preventDefault(); fecharMenu(); lenis.scrollTo(el, { offset: alvo === '#topo' ? 0 : -10, duration: 1.4 })
  }))

  /* ---------- barra de progresso e navegação ---------- */
  gsap.to('#progresso', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } })
  let ultimoY = 0
  lenis.on('scroll', ({ scroll }) => {
    const nav = $('#nav')
    nav.classList.toggle('rolou', scroll > 40)
    nav.classList.toggle('esconde', scroll > 700 && scroll > ultimoY + 2 && !document.body.classList.contains('gaveta-aberta'))
    if (scroll < ultimoY - 2) nav.classList.remove('esconde')
    ultimoY = scroll
  })
  ;['caminho', 'demo', 'funcoes', 'faq'].forEach((id) => {
    ScrollTrigger.create({ trigger: '#' + id, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => $(`#nav .links a[href="#${id}"]`)?.classList.toggle('ativo', s.isActive) })
  })

  /* ---------- títulos em palavras ---------- */
  const titulo1 = dividir($('#topo h1'))
  gsap.set(titulo1, { yPercent: 110 })
  $$('.dividir').forEach((h) => {
    if (h.closest('#topo')) return
    const ws = dividir(h)
    gsap.from(ws, { yPercent: 110, duration: 1, ease: 'expo.out', stagger: .04, scrollTrigger: { trigger: h, start: 'top 85%' } })
  })

  /* ---------- revelações ---------- */
  ScrollTrigger.batch('.rv:not(#topo .rv)', {
    start: 'top 88%',
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: .08, overwrite: true }),
  })
  $$('.rv-img').forEach((el) => gsap.to(el, { clipPath: 'inset(0% 0% 0% 0% round 30px)', opacity: 1, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 80%' } }))

  /* ---------- topo: entrada, profundidade e rolagem ---------- */
  const palco = $('#topo .palco')
  gsap.set('#topo .palco .tela', { y: 120, opacity: 0 })
  gsap.set('#topo .palco .cel', { y: 200, opacity: 0, rotate: 8 })
  gsap.set('.aviso-voa', { opacity: 0, scale: .6, y: 30 })
  function entradaTopo() {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
    tl.to('#topo .olho', { opacity: 1, y: 0, duration: 1 })
      .to(titulo1, { yPercent: 0, duration: 1.2, stagger: .06 }, '-=.8')
      .to('#topo .sub, #topo .acoes', { opacity: 1, y: 0, duration: 1, stagger: .1 }, '-=.9')
      .to('#topo .palco .tela', { y: 0, opacity: 1, duration: 1.6 }, '-=.9')
      .to('#topo .palco .cel', { y: 0, opacity: 1, rotate: 0, duration: 1.4, ease: 'back.out(1.4)' }, '-=1.2')
      .to('.aviso-voa', { opacity: 1, scale: 1, y: 0, duration: .9, stagger: .25, ease: 'back.out(2)' }, '-=.7')
      .add(() => {
        $$('.aviso-voa').forEach((a, i) => gsap.to(a, { y: '-=14', duration: 2.4 + i * .4, yoyo: true, repeat: -1, ease: 'sine.inOut' }))
        let k = 0
        setInterval(() => { const a = $$('.aviso-voa')[k++ % 3]; if (a && document.visibilityState === 'visible') gsap.fromTo(a, { scale: .92 }, { scale: 1, duration: .8, ease: 'elastic.out(1.2, .4)' }) }, 2800)
      })
    return tl
  }
  if (fino) {
    const camadas = $$('[data-z]', palco)
    const qs = camadas.map((c) => ({ x: gsap.quickTo(c, 'x', { duration: 1, ease: 'power3' }), y: gsap.quickTo(c, 'y', { duration: 1, ease: 'power3' }), z: +c.dataset.z }))
    $('#topo').addEventListener('mousemove', (e) => {
      const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5
      qs.forEach((q) => { q.x(-nx * q.z * .9); q.y(-ny * q.z * .5) })
    })
  }
  gsap.to('#topo .palco .tela', { rotateX: 0, scale: 1.04, ease: 'none', scrollTrigger: { trigger: '#topo', start: 'top top', end: 'bottom top', scrub: true } })
  gsap.to('#rede', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '#topo', start: 'top top', end: 'bottom top', scrub: true } })

  /* ---------- pré-carregamento ---------- */
  function abertura() {
    const pre = $('#pre')
    const rapido = sessionStorage.getItem('conheca-visto')
    sessionStorage.setItem('conheca-visto', '1')
    const msgs = ['Abrindo os espaços…', 'Conferindo a agenda…', 'Chamando a equipe…', 'Tudo pronto.']
    const cont = { v: 0 }
    const tl = gsap.timeline({ onComplete: () => { pre.remove(); lenis.start(); ScrollTrigger.refresh() } })
    tl.to('#pre .logo', { clipPath: 'inset(0 0% 0 0)', duration: rapido ? .4 : .9, ease: 'expo.inOut' })
      .to(cont, {
        v: 100, duration: rapido ? .6 : 1.9, ease: 'power2.inOut',
        onUpdate: () => {
          $('#pre .num').textContent = Math.round(cont.v)
          const n = Math.round(cont.v / 100 * 6)
          $$('#pre .pontos i').forEach((p, i) => p.classList.toggle('on', i < n))
          $('#pre .msg').textContent = msgs[Math.min(3, Math.floor(cont.v / 100 * 3.2))]
        },
      }, '-=.2')
      .to('#pre .cortina', { scaleY: 1, duration: .7, ease: 'expo.inOut' }, '+=.1')
      .to(pre, { yPercent: -100, duration: .9, ease: 'expo.inOut' })
      .set('#pre .miolo, #pre .num', { opacity: 0 }, '-=.9')
      .add(entradaTopo(), '-=.45')
  }

  /* ---------- antes → agora ---------- */
  const mm = gsap.matchMedia()
  mm.add('(max-width: 860px)', () => {
    $$('#antes .bolha, #antes .card-t').forEach((el, i) => gsap.from(el, { opacity: 0, y: 24, x: el.classList.contains('bolha') ? (i % 2 ? 24 : -24) : 0, duration: .6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } }))
  })
  mm.add('(min-width: 861px)', () => {
    const bolhas = $$('#antes .bolha'), cards = $$('#antes .card-t')
    const ALVO = [0, 0, 1, 1, 2, 3, 5, 4]
    const centro = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#antes', start: 'top top', end: '+=160%', pin: '#antes .pino', scrub: .8, invalidateOnRefresh: true } })
    gsap.set(bolhas, { opacity: 0, y: 40 })
    tl.to(bolhas, { opacity: 1, y: 0, stagger: .06, duration: .3, ease: 'back.out(2)' })
      .to({}, { duration: .25 })
      .to('#antes .t1', { opacity: 0, y: -30, duration: .25 }, 'm')
      .fromTo('#antes .t2', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .25 }, 'm+=.15')
    bolhas.forEach((b, i) => {
      tl.to(b, {
        x: () => { const g = gsap.getProperty(b, 'x'); return centro(cards[ALVO[i]])[0] - (centro(b)[0] - g) },
        y: () => { const g = gsap.getProperty(b, 'y'); return centro(cards[ALVO[i]])[1] - (centro(b)[1] - g) },
        rotate: 0, scale: .5, opacity: 0, duration: .45, ease: 'power2.in',
      }, 'm+=' + i * .03)
    })
    tl.fromTo(cards, { opacity: 0, scale: .9, y: 20 }, { opacity: 1, scale: 1, y: 0, stagger: .05, duration: .3, ease: 'back.out(1.8)' }, 'm+=.35')
      .to({}, { duration: .3 })
  })

  /* ---------- o caminho de um serviço ---------- */
  ;(() => {
    const ET = [
      { a: 'S', q: 'Sara · Secretaria', t: 'Viu a mancha no salão e mandou foto pelo celular.', c: '#c9b1ff', st: 'Nova demanda', sc: '', quem: 'A definir', quando: 'A definir', custo: 'R$ 450', h: 1 },
      { a: 'P', q: 'Paulo · Gestão', t: 'Escolheu quem faz e quando. O sistema conferiu que o Davi estava livre na quarta.', c: '#55e8e7', st: 'Agendada', sc: 'ag', quem: 'Davi', quando: 'qua, manhã', custo: 'R$ 450', h: 2 },
      { a: 'D', q: 'Davi · Equipe de campo', t: 'Iniciou ao chegar e concluiu com a foto do serviço pronto.', c: '#8fb4ff', st: 'Concluída com foto', sc: 'ok', quem: 'Davi', quando: 'qua, 08:05 às 11:40', custo: 'R$ 450', h: 4 },
      { a: 'P', q: 'Paulo · Gestão', t: 'Viu a foto e aprovou o serviço. O pagamento foi liberado.', c: '#55e8e7', st: 'Conferida', sc: 'ok', quem: 'Davi', quando: 'qua, manhã', custo: 'R$ 450 · liberado', h: 5 },
      { a: 'L', q: 'Lia · Financeiro', t: 'Registrou o pagamento. O valor entra no gasto da Casa Forte.', c: '#f5b25c', st: 'Paga', sc: 'ok', quem: 'Davi', quando: 'qua, manhã', custo: 'R$ 450 · pago', h: 6 },
    ]
    let atual = -1
    const aplicar = (k) => {
      if (k === atual) return
      atual = k
      const e = ET[k]
      $$('.etapa').forEach((el, i) => el.classList.toggle('on', i <= k))
      $('.quem .ava').textContent = e.a; $('.quem .ava').style.background = e.c
      $('.quem b').textContent = e.q; $('.quem p').textContent = e.t
      const st = $('.tarefa-viva .st'); st.textContent = e.st; st.className = 'selo st ' + e.sc
      $('.m-quem').textContent = e.quem; $('.m-quando').textContent = e.quando; $('.m-custo').textContent = e.custo
      $('.tarefa-viva .foto').classList.toggle('on', k >= 2)
      $$('.hist li').forEach((li, i) => li.classList.toggle('on', i < e.h))
      gsap.fromTo('.tarefa-viva', { scale: .965 }, { scale: 1, duration: .7, ease: 'elastic.out(1, .5)' })
      gsap.fromTo('.quem', { x: -14, opacity: .4 }, { x: 0, opacity: 1, duration: .5, ease: 'expo.out' })
    }
    aplicar(0)
    ScrollTrigger.create({
      trigger: '#caminho', start: 'top top', end: '+=320%', pin: '#caminho .pino', scrub: true,
      onUpdate: (s) => {
        $('.etapas .linha i').style.width = Math.min(100, s.progress * 125) + '%'
        aplicar(Math.min(4, Math.floor(s.progress * 5.2)))
      },
    })
  })()

  /* ---------- funções na horizontal (só telas largas) ---------- */
  mm.add('(min-width: 861px)', () => {
    const faixa = $('.faixa-h')
    const dist = () => faixa.scrollWidth - innerWidth
    gsap.to(faixa, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '#funcoes', start: 'top top', end: () => '+=' + dist(), pin: '#funcoes .pino', scrub: .6, invalidateOnRefresh: true,
        onUpdate: (s) => { $('#f-n').textContent = '0' + (1 + Math.round(s.progress * 3)) },
      },
    })
  })

  /* ---------- frase que acende ---------- */
  const frase = $('#frase')
  const ACENTO = ['dono,', 'data,', 'foto', 'custo.', 'hora.']
  frase.innerHTML = frase.textContent.split(' ').map((w) => `<span class="w${ACENTO.includes(w) ? ' ac' : ''}">${w}</span>`).join(' ')
  const ws = $$('#frase .w')
  ScrollTrigger.create({ trigger: frase, start: 'top 80%', end: 'bottom 35%', scrub: true, onUpdate: (s) => { const n = Math.round(s.progress * ws.length); ws.forEach((w, i) => w.classList.toggle('on', i < n)) } })

  /* ---------- números ---------- */
  $$('.num b').forEach((b) => {
    const alvo = +b.dataset.n, o = { v: alvo === 0 ? 12 : 0 }
    b.textContent = o.v
    ScrollTrigger.create({ trigger: b, start: 'top 85%', once: true, onEnter: () => gsap.to(o, { v: alvo, duration: 1.8, ease: 'expo.out', onUpdate: () => { b.textContent = Math.round(o.v) } }) })
  })

  /* ---------- fim ---------- */
  gsap.from('#fim .palavras span', { yPercent: 60, opacity: 0, rotate: 4, stagger: .12, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '#fim', start: 'top 70%' } })
  if (matchMedia('(min-width: 861px)').matches) gsap.fromTo('.comecar .cel', { rotate: 7, y: 50 }, { rotate: 2, y: -20, ease: 'none', scrollTrigger: { trigger: '#comecar', start: 'top bottom', end: 'bottom top', scrub: true } })

  // ajustes de layout depois que as imagens carregam
  addEventListener('load', () => ScrollTrigger.refresh())
  abertura()
})()
