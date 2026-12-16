/* Kwadrans: klikalna makieta stylu G. Logika i znaczniki; wygląd w G/style.css. */
(() => {
  'use strict';

  const app = document.getElementById('app');
  const layer = document.getElementById('layer');
  const phone = document.querySelector('.phone');
  const dev = document.getElementById('dev');

  // ---------- dane ----------
  const PLAYER_COLORS = ['#3b9eff', '#ffc53d', '#46a758', '#8e7cff', '#0ac5b3', '#f76fbe'];
  const PRIZES = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const ROUNDS = 5;
  const CHOOSE_MS = 20000;
  const REVEAL_MS = 10000;
  const SCHULTE_LIMIT_MS = 60000;
  const RIVAL_TIMES = { ola: 19.0, zuz: 24.7, bar: 31.5 };
  const ALLTIME = [
    { n: 'Piotr', t: 15.8 }, { n: 'Ola', t: 17.4 }, { n: 'Marta', t: 20.9 },
    { n: 'Zuza', t: 21.0 }, { n: 'Kuba', t: 21.6 }, { n: 'Bartek', t: 22.3 },
  ];
  const EMOJI = ['👏', '🔥', '😂', '😮', '😤', '🎉'];

  const MINI = [
    { id: 'schulte', name: 'Tabela Schultego', icon: 'grid-four', rec: 'Piotr · 15,8 s' },
    { id: 'refleks', name: 'Refleks', icon: 'lightning', rec: 'Ola · 12 traf. · 256 ms' },
    { id: 'sekwencja', name: 'Sekwencja', icon: 'squares-four', rec: 'Krystian · 14 poziom' },
    { id: 'stoj', name: 'Stój!', icon: 'hand-palm', rec: 'Zuza · 9 traf.' },
    { id: 'kropki', name: 'Policz kropki', icon: 'dots-nine', rec: 'Marta · 94 pkt' },
    { id: 'kat', name: 'Kąt', icon: 'angle', rec: 'Kuba · 3,2° śr.' },
    { id: 'wieza', name: 'Wieża', icon: 'stack', rec: 'Bartek · 23 poziom' },
    { id: 'balon', name: 'Balon', icon: 'circle-half', rec: 'Ola · 87 pkt' },
  ];

  const GAMES = [
    { id: 'licytacja', name: 'Licytacja na ślepo', icon: 'cards', meta: '2-6' },
    { id: 'chinczyk', name: 'Chińczyk', icon: 'dice-five', meta: '2-4' },
    { id: 'sabotaz', name: 'Sabotaż', icon: 'detective', meta: '3-6' },
    { id: 'kalambury', name: 'Kalambury', icon: 'pencil-simple', meta: '2-6' },
    { id: 'turniej', name: 'Turniej', icon: 'flag-checkered', meta: '4 gry' },
    { id: 'mini', name: 'Mini-gry', icon: 'lightning', meta: '30' },
  ];

  const RECORDS = [
    { id: 'sekwencja', name: 'Sekwencja', icon: 'squares-four', top: [['Krystian', '14 poziom'], ['Ola', '12 poziom'], ['Marta', '11 poziom'], ['Bartek', '9 poziom'], ['Kuba', '8 poziom']], note: 'Bartek dogania: 5 poziomów za Tobą' },
    { id: 'kolor', name: 'Kolor liter', icon: 'palette', top: [['Krystian', '31 traf. · 512 ms'], ['Zuza', '29 traf. · 498 ms'], ['Piotr', '27 traf. · 540 ms'], ['Ola', '25 traf. · 470 ms'], ['Kuba', '22 traf. · 610 ms']], note: 'Zuza traci 2 trafienia' },
    { id: 'schulte', name: 'Tabela Schultego', icon: 'grid-four', dynamic: true },
    { id: 'refleks', name: 'Refleks', icon: 'lightning', top: [['Ola', '12 traf. · 256 ms'], ['Piotr', '12 traf. · 271 ms'], ['Krystian', '11 traf. · 240 ms'], ['Zuza', '10 traf. · 301 ms'], ['Marta', '9 traf. · 288 ms']], note: 'Do Piotra brakuje 1 trafienia' },
    { id: 'wieza', name: 'Wieża', icon: 'stack', top: [['Bartek', '23 poziom'], ['Kuba', '21 poziom'], ['Krystian', '19 poziom'], ['Ola', '15 poziom'], ['Zuza', '12 poziom']], note: 'Do Kuby brakuje 2 poziomów' },
    { id: 'dziesiatki', name: 'Dziesiątki', icon: 'calculator', top: [['Zuza', '94 pkt'], ['Marta', '90 pkt'], ['Ola', '88 pkt'], ['Piotr', '81 pkt'], ['Krystian', '76 pkt']], note: 'Do Piotra brakuje 5 pkt' },
    { id: 'kat', name: 'Kąt', icon: 'angle', top: [['Kuba', '3,2° śr.'], ['Ola', '4,0° śr.'], ['Marta', '4,4° śr.']] },
    { id: 'balon', name: 'Balon', icon: 'circle-half', top: [['Ola', '87 pkt'], ['Piotr', '80 pkt'], ['Zuza', '72 pkt']] },
    { id: 'mapa', name: 'Mapa', icon: 'map-trifold', top: [['Marta', '412 km'], ['Bartek', '530 km'], ['Kuba', '611 km']] },
  ];

  const WINS = [
    { name: 'Licytacja na ślepo', rows: [['Ola', 12], ['Krystian', 9], ['Bartek', 4]] },
    { name: 'Chińczyk', rows: [['Krystian', 15], ['Zuza', 11], ['Ola', 7]] },
    { name: 'Sabotaż', rows: [['Zuza', 6], ['Bartek', 5], ['Krystian', 5]] },
  ];

  const HOWTO_LIC = `
    <div class="howto-sec"><b>Cel</b><p>Zebrać najwięcej punktów z nagród. Część nagród jest ujemna, więc czasem lepiej przegrać.</p></div>
    <div class="howto-sec"><b>Przebieg</b><p>Odkrywa się nagroda. Każdy wybiera jedną kartę od 1 do 15 i dotyka „Gotowe”. Gdy wszyscy są gotowi, karty odsłaniają się naraz. Zagrana karta odpada.</p></div>
    <div class="howto-sec"><b>Punktacja</b><p>Nagroda dodatnia: bierze najwyższa karta bez pary. Ujemna: bierze ją najniższa karta bez pary.</p></div>
    <div class="howto-sec warn">${ic('warning')}<div><b>Uważaj</b><p>Równe karty się znoszą. Gdy wszystkie są w parach, nikt nie bierze, a nagroda przechodzi do puli następnej rundy.</p></div></div>`;

  const initialState = () => ({
    mode: 'room',
    players: [
      { id: 'kry', name: 'Krystian', color: '#ffc53d', me: true },
      { id: 'ola', name: 'Ola', color: '#3b9eff', host: true },
      { id: 'bar', name: 'Bartek', color: '#46a758' },
      { id: 'zuz', name: 'Zuza', color: '#8e7cff' },
    ],
    joined: null,
    picker: false,
    code: '',
    evening: { games: 7, pts: { kry: 7, ola: 6, zuz: 3, bar: 2 }, wins: { kry: 3, ola: 2, zuz: 1, bar: 1 } },
    best: 20.3,
    last: null,
    lic: null,
    sch: null,
    vote: null,
    rematch: false,
    introFrom: null,
    openRec: 'schulte',
  });
  let S = initialState();

  // ---------- pomocnicze ----------
  function ic(name, fill) { return `<i class="${fill ? 'ph-fill' : 'ph'} ph-${name}" aria-hidden="true"></i>`; }
  const me = () => S.players[0];
  const P = (id) => S.players.find((p) => p.id === id);
  const rivals = () => S.players.slice(1);
  const byName = (n) => S.players.find((p) => p.name === n);
  const fmt = (x, d = 1) => x.toFixed(d).replace('.', ',');
  const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
  const clock = (ms) => { const s = Math.ceil(ms / 1000); return `0:${String(Math.max(0, s)).padStart(2, '0')}`; };
  const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const av = (p, cls = '') => `<span class="av ${cls}" style="--pc:${p.color}">${p.name[0]}</span>`;
  const dot = (p) => `<span class="dot" style="--pc:${p.color}"></span>`;
  const nameDot = (n) => { const p = byName(n); return p ? dot(p) : '<span class="dot none"></span>'; };
  const GEN = { Ola: 'Oli', Zuza: 'Zuzy', Marta: 'Marty', Kuba: 'Kuby', Bartek: 'Bartka', Piotr: 'Piotra', Krystian: 'Krystiana' };
  const gen = (n) => GEN[n] || n;
  const listNames = (arr) => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' i ' + arr[arr.length - 1];

  // timery ekranu: czyszczone przy każdej zmianie ekranu
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(() => clearTimeout(t)); };
  const every = (fn, ms) => { const t = setInterval(fn, ms); timers.push(() => clearInterval(t)); };
  const clearTimers = () => { timers.forEach((f) => f()); timers = []; };

  let A = {};
  function setAmb(color, turn) {
    phone.style.setProperty('--amb', color || 'var(--accent)');
    phone.classList.toggle('turn', !!turn);
  }

  function hdr(left, title, right, cls = '') {
    return `<header class="hdr ${cls}"><div class="hdr-side">${left || ''}</div><div class="hdr-title">${title || ''}</div><div class="hdr-side r">${right || ''}</div></header>`;
  }
  const backBtn = (to) => `<button class="ib ghost" ${to ? `data-go="${to}"` : 'data-act="back"'} aria-label="Wróć">${ic('arrow-left')}</button>`;

  function screen({ cls = '', head = '', body = '', tray = '' }) {
    app.innerHTML = `<div class="scr ${cls}">${head}<main class="body">${body}</main>${tray ? `<footer class="tray">${tray}</footer>` : ''}</div>`;
  }

  // ---------- warstwa: toast, okno, odliczanie, emotki ----------
  function toast(text) {
    layer.querySelectorAll('.toast').forEach((t) => t.remove());
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2000);
  }

  function modal(title, body, buttons) {
    closeModal();
    const el = document.createElement('div');
    el.className = 'modal-wrap';
    el.innerHTML = `<div class="modal-bg" data-act="mclose"></div><div class="modal" role="dialog" aria-label="${title}"><h3 class="h2">${title}</h3><div class="modal-body">${body}</div>${buttons ? `<div class="modal-actions">${buttons}</div>` : ''}</div>`;
    layer.appendChild(el);
  }
  function closeModal() { layer.querySelectorAll('.modal-wrap').forEach((m) => m.remove()); }

  function countdown(done) {
    const el = document.createElement('div');
    el.className = 'overlay';
    layer.appendChild(el);
    let n = 3;
    const step = () => {
      if (n === 0) { el.remove(); done(); return; }
      el.innerHTML = `<span class="count m" key="${n}">${n}</span>`;
      n--;
      later(step, 1000);
    };
    step();
  }

  function floatEmo(e, color) {
    const el = document.createElement('span');
    el.className = 'float-emo';
    el.textContent = e;
    el.style.left = `${20 + Math.random() * 60}%`;
    if (color) el.style.setProperty('--pc', color), el.classList.add('from');
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }

  // ---------- kliknięcia ----------
  phone.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); return; }
    const a = e.target.closest('[data-act]');
    if (a) {
      e.preventDefault();
      if (a.dataset.act === 'mclose') { closeModal(); return; }
      if (a.dataset.act === 'back') { history.length > 1 ? history.back() : go('#home'); return; }
      if (A[a.dataset.act]) A[a.dataset.act](a, e);
    }
  });

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function render() {
    clearTimers();
    closeModal();
    layer.querySelectorAll('.overlay').forEach((o) => o.remove());
    A = {};
    const r = location.hash.slice(1) || 'home';
    (ROUTES[r] || home)();
    app.querySelector('.body')?.scrollTo(0, 0);
    renderDev(r);
  }

  // =====================================================================
  // 1. Start
  // =====================================================================
  function home() {
    S.mode = 'room';
    setAmb();
    const homeTray = () => {
      const full = S.code.length === 4;
      return `<div class="tray-row">
        <button class="btn btn-s btn-stack" data-go="#rekordy">${ic('trophy')}<span>Rekordy</span></button>
        ${full
          ? `<button class="btn btn-s" data-act="create">Utwórz pokój</button><button class="btn btn-p grow" data-act="join">${ic('sign-in')}Dołącz</button>`
          : `<button class="btn btn-p grow" data-act="create">${ic('plus')}Utwórz pokój</button>`}
      </div>`;
    };
    screen({
      cls: 's-home',
      head: `<header class="hdr home-hdr"><div class="logo"><span class="logo-mark"></span><span class="logo-word">Kwadrans</span></div><button class="avbtn" data-act="profile" aria-label="Profil">${av(me(), 'round sm')}</button></header>`,
      body: `
        <section class="sec">
          <h2 class="h2">Ze znajomymi</h2>
          <a class="resume" data-go="#lobby" href="#lobby">${ic('clock-counter-clockwise')}<span class="grow">Wróć do <b class="m">XKRP</b> · Licytacja · 4 os.</span>${ic('caret-right')}</a>
          <a class="resume" data-go="#lobby" href="#lobby">${ic('clock-counter-clockwise')}<span class="grow">Wróć do <b class="m">MZTA</b> · Mini-gry · 4 os.</span>${ic('caret-right')}</a>
          <label class="lbl" for="c0">Masz kod od znajomych?</label>
          <div class="codeboxes">${[0, 1, 2, 3].map((i) => `<input id="c${i}" class="codebox m" maxlength="1" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${S.code[i] || ''}" aria-label="Kod pokoju, litera ${i + 1}">`).join('')}</div>
        </section>
        <section class="sec">
          <h2 class="h2">Sam</h2>
          <a class="tile daily" data-act="daily" href="#intro">
            <span class="daily-ico">${ic('grid-four')}</span>
            <span class="grow col"><span class="lbl">Wyzwanie dnia</span><b class="daily-name">Tabela Schultego</b></span>
            <span class="streak">${ic('fire', 1)}Seria <span class="m">6</span> dni</span>
          </a>
          <div class="row2">
            <a class="tile small" data-act="random" href="#intro">${ic('shuffle')}Losowa gra</a>
            <a class="link" data-act="allmini" href="#minigry">Wszystkie mini-gry (<span class="m">30</span>)</a>
          </div>
        </section>`,
      tray: homeTray(),
    });

    const boxes = [...app.querySelectorAll('.codebox')];
    const sync = () => {
      S.code = boxes.map((b) => b.value).join('');
      boxes.forEach((b, i) => b.classList.toggle('filled', !!b.value));
      app.querySelector('.tray').innerHTML = homeTray();
      if (S.code.length === 4) later(() => { S.code = ''; S.joined = null; go('#lobby'); }, 650);
    };
    boxes.forEach((b, i) => {
      b.addEventListener('input', () => {
        b.value = b.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(-1);
        if (b.value && i < 3) boxes[i + 1].focus();
        sync();
      });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !b.value && i > 0) { boxes[i - 1].value = ''; boxes[i - 1].focus(); sync(); }
      });
    });

    A.profile = () => toast('Profil gracza: poza makietą');
    A.create = () => { S.code = ''; S.joined = null; go('#lobby'); };
    A.join = () => { S.code = ''; S.joined = null; go('#lobby'); };
    A.daily = () => { S.mode = 'solo'; S.rematch = false; S.introFrom = '#home'; go('#intro'); };
    A.random = () => { toast('Losuję… Tabela Schultego'); S.mode = 'solo'; S.rematch = false; S.introFrom = '#home'; later(() => go('#intro'), 700); };
    A.allmini = () => { S.mode = 'solo'; go('#minigry'); };
  }

  // =====================================================================
  // 2. Lista mini-gier
  // =====================================================================
  function minigry() {
    setAmb();
    const room = S.mode === 'room';
    const diff = S.best - 17.4;
    const forYou = room ? `
      <section class="sec">
        <h2 class="h2">Dla was teraz</h2>
        <div class="foryou">
          <a class="tile fy" data-act="mg" data-id="schulte" href="#intro">${ic('grid-four')}<span class="col grow"><b>Tabela Schultego</b><span class="muted">${diff > 0 ? `Ola prowadzi o ${fmt(diff)} s` : `Prowadzisz o ${fmt(-diff)} s z Olą`}</span></span></a>
          <a class="tile fy" data-act="mg" data-id="wieza" href="#">${ic('stack')}<span class="col grow"><b>Wieża</b><span class="muted">Nowa dla Zuzy</span></span></a>
          <a class="tile fy" data-act="mg" data-id="balon" href="#">${ic('circle-half')}<span class="col grow"><b>Balon</b><span class="muted">Jeszcze nie dziś</span></span></a>
        </div>
      </section>` : '';
    screen({
      cls: 's-mini',
      head: hdr(backBtn(room ? '#lobby' : '#home'), '<span class="t">Mini-gry</span>', `<button class="ib ghost" data-go="#rekordy" aria-label="Rekordy">${ic('trophy')}</button>`),
      body: `${forYou}
        <section class="sec">
          <h2 class="h2">Wszystkie <span class="muted m">30</span></h2>
          <div class="mgrid">${MINI.map((g) => `
            <a class="tile mg" data-act="mg" data-id="${g.id}" href="#">
              <span class="mg-ico">${ic(g.icon)}</span>
              <b class="mg-name">${g.name}</b>
              <span class="mg-rec">${ic('crown', 1)}${g.rec}</span>
            </a>`).join('')}</div>
          <p class="muted center small">W makiecie da się zagrać w Tabelę Schultego.</p>
        </section>`,
    });
    A.mg = (el) => {
      if (el.dataset.id === 'schulte') { S.rematch = false; S.introFrom = '#minigry'; go('#intro'); }
      else toast('W makiecie grywalna jest tylko Tabela Schultego');
    };
  }

  // =====================================================================
  // 3. Lobby
  // =====================================================================
  function lobby() {
    S.mode = 'room';
    setAmb();
    const fresh = !S.joined;
    if (fresh) S.joined = ['kry', 'ola'];
    const draw = (newId) => {
      const shown = S.players.filter((p) => S.joined.includes(p.id));
      const taken = S.players.filter((p) => !p.me).map((p) => p.color);
      const free = PLAYER_COLORS.filter((c) => !taken.includes(c));
      screen({
        cls: 's-lobby',
        head: hdr(backBtn('#home'), `<span class="lbl">Kod pokoju</span><span class="code-big m">XKRP</span>`, `<button class="ib" data-act="share" aria-label="Udostępnij link">${ic('share-network')}</button>`, 'lobby-hdr'),
        body: `
          <div class="avatars">
            ${shown.map((p) => `
              <button class="slot ${p.id === newId ? 'join' : ''} ${p.me ? 'mine' : ''}" ${p.me ? 'data-act="picker"' : 'data-act="who"'} data-id="${p.id}" aria-label="${p.name}">
                ${av(p, 'lg')}${p.host ? `<span class="crown">${ic('crown', 1)}</span>` : ''}
                <span class="slot-name">${p.me ? 'Ty' : p.name}</span>
              </button>`).join('')}
            ${shown.length < 6 ? `<button class="slot" data-act="share" aria-label="Zaproś"><span class="av lg empty">${ic('user-plus')}</span><span class="slot-name">Zaproś</span></button>` : ''}
          </div>
          ${S.picker ? `<div class="picker">${free.map((c) => `<button class="swatch ${c === me().color ? 'on' : ''}" style="--pc:${c}" data-act="color" data-c="${c}" aria-label="Kolor ${c}"></button>`).join('')}</div>` : ''}
          <p class="duel">${dot(me())}Ty : Ola${dot(P('ola'))}<b class="m">7:4</b></p>
          <section class="sec">
            <h2 class="h2">Gry</h2>
            <div class="games">${GAMES.map((g) => `
              <a class="tile game" data-act="game" data-id="${g.id}" href="#">
                <span class="game-ico">${ic(g.icon)}</span>
                <span class="col"><b class="game-name">${g.name}</b><span class="game-meta m">${g.meta}</span></span>
              </a>`).join('')}</div>
          </section>`,
        tray: `<div class="tray-row"><button class="btn btn-s" data-act="start">${ic('play')}Start</button><button class="btn btn-p grow" data-act="series">${ic('lightning')}Szybka seria</button></div>`,
      });
    };
    draw();
    if (fresh) {
      later(() => { S.joined.push('bar'); draw('bar'); }, 1200);
      later(() => { S.joined.push('zuz'); draw('zuz'); }, 2400);
    }
    A.share = () => { navigator.clipboard?.writeText('games.figielak.dev/?kod=XKRP').catch(() => {}); toast('Skopiowano link do pokoju'); };
    A.picker = () => { S.picker = !S.picker; draw(); };
    A.color = (el) => { me().color = el.dataset.c; S.picker = false; draw(); };
    A.who = (el) => toast(`${P(el.dataset.id).name}: profil poza makietą`);
    A.start = () => toast('Najpierw wybierz grę');
    A.series = () => { S.rematch = false; S.introFrom = '#lobby'; go('#intro'); };
    A.game = (el) => {
      const id = el.dataset.id;
      if (id === 'licytacja') go('#setup');
      else if (id === 'mini') go('#minigry');
      else toast('W makiecie: Licytacja na ślepo i Mini-gry');
    };
  }

  // =====================================================================
  // 4. Ekran gry: Licytacja na ślepo
  // =====================================================================
  function setup() {
    S.mode = 'room';
    setAmb();
    const ready = { ola: true };
    const draw = () => {
      screen({
        cls: 's-setup',
        head: hdr(backBtn('#lobby'), '<span class="t">Licytacja na ślepo</span>', ''),
        body: `
          <div class="setup-hero tile">
            <span class="setup-ico">${ic('cards')}</span>
            <p>Wszyscy naraz kładą zakrytą kartę. Najwyższa karta bez pary bierze nagrodę.</p>
            <p class="muted m small">2-6 graczy · ok. 15 min · 15 rund</p>
          </div>
          <details class="howto tile"><summary>${ic('question')}<span class="grow">Jak grać</span>${ic('caret-down')}</summary>${HOWTO_LIC}</details>
          <section class="sec">
            <h2 class="h2">Gracze</h2>
            <ul class="ready-list">${S.players.map((p) => `
              <li>${av(p, 'sm')}<span class="grow">${p.me ? 'Ty' : p.name}</span>
                ${p.me ? '<span class="muted">wybierasz grę</span>' : ready[p.id] ? `<span class="ok">${ic('check-circle', 1)}gotowy</span>` : '<span class="muted">czeka…</span>'}
              </li>`).join('')}</ul>
          </section>
          <p class="duel">W tej grze: Ty : Ola <b class="m">3:2</b></p>`,
        tray: `<div class="tray-row"><button class="btn btn-p grow" data-act="go">${ic('play')}Start</button></div>`,
      });
    };
    draw();
    later(() => { ready.bar = true; draw(); }, 900);
    later(() => { ready.zuz = true; draw(); }, 2100);
    A.go = () => { newLic(); go('#licytacja'); };
  }

  // =====================================================================
  // 5. Licytacja na ślepo (grywalna, 5 rund)
  // =====================================================================
  function newLic() {
    const prizes = shuffle(PRIZES).slice(0, ROUNDS);
    S.lic = {
      round: 1, prizes, pot: [prizes[0]],
      hands: Object.fromEntries(S.players.map((p) => [p.id, range(1, 15)])),
      pts: Object.fromEntries(S.players.map((p) => [p.id, 0])),
      phase: 'choose', sel: null, ready: {}, plays: {}, res: null,
      deadline: Date.now() + CHOOSE_MS, nextAt: 0, over: false,
    };
  }

  function licytacja() {
    S.mode = 'room';
    if (!S.lic || S.lic.over) newLic();
    licRender();
    licSchedule();
    licCheck();
  }

  function licSchedule() {
    const L = S.lic;
    if (L.phase === 'choose') {
      rivals().forEach((p) => {
        if (L.ready[p.id]) return;
        later(() => {
          if (L.phase !== 'choose' || L.ready[p.id]) return;
          rivalPlay(p.id);
          licStrip();
          licCheck();
        }, 900 + Math.random() * 3400);
      });
    }
    every(licTick, 200);
  }

  function rivalPlay(id) {
    const L = S.lic;
    L.plays[id] = pick(L.hands[id]);
    L.ready[id] = true;
  }

  function licCheck() {
    const L = S.lic;
    if (L.phase !== 'choose') return;
    if (S.players.every((p) => L.ready[p.id])) later(() => { if (L.phase === 'choose') { licResolve(); licRender(); } }, 450);
  }

  function licResolve() {
    const L = S.lic;
    const counts = {};
    Object.values(L.plays).forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
    const newest = L.pot[L.pot.length - 1];
    const up = newest > 0;
    const single = Object.entries(L.plays).filter(([, c]) => counts[c] === 1).sort((a, b) => (up ? b[1] - a[1] : a[1] - b[1]));
    const winner = single.length ? single[0][0] : null;
    const sum = L.pot.reduce((a, b) => a + b, 0);
    S.players.forEach((p) => { L.hands[p.id] = L.hands[p.id].filter((c) => c !== L.plays[p.id]); });
    L.res = { winner, sum, counts, pot: L.pot.slice() };
    if (winner) { L.pts[winner] += sum; L.pot = []; }
    L.phase = 'reveal';
    L.nextAt = Date.now() + REVEAL_MS;
  }

  function licNext() {
    const L = S.lic;
    if (L.round >= ROUNDS) { licFinish(); return; }
    L.round++;
    L.pot.push(L.prizes[L.round - 1]);
    Object.assign(L, { phase: 'choose', sel: null, ready: {}, plays: {}, res: null, deadline: Date.now() + CHOOSE_MS });
    clearTimers();
    licRender();
    licSchedule();
  }

  function licFinish() {
    const L = S.lic;
    L.over = true;
    const rows = S.players.map((p) => ({ p, v: L.pts[p.id] })).sort((a, b) => b.v - a.v);
    rows.forEach((r) => { r.place = 1 + rows.filter((o) => o.v > r.v).length; r.text = `${signed(r.v) || '0'} pkt`; });
    S.last = { game: 'licytacja', rows };
    addEvening(rows);
    go('#wyniki');
  }

  function licTick() {
    const L = S.lic;
    const now = Date.now();
    if (L.phase === 'choose') {
      const left = Math.max(0, L.deadline - now);
      const t = app.querySelector('#ltimer');
      if (t) {
        t.querySelector('i').style.width = `${(left / CHOOSE_MS) * 100}%`;
        t.querySelector('#ltime').textContent = clock(left);
        const hurry = left <= 5000 && !L.ready.kry;
        t.classList.toggle('warn', hurry);
        t.querySelector('.tnote').innerHTML = hurry ? `${ic('warning')}Zostało ${Math.ceil(left / 1000)} s` : L.ready.kry ? 'Wybrane' : 'Wybierz kartę';
      }
      if (left <= 0) {
        if (!L.ready.kry) { L.plays.kry = L.sel ?? pick(L.hands.kry); L.ready.kry = true; toast('Czas minął: karta położona za Ciebie'); licRender(); }
        rivals().forEach((p) => { if (!L.ready[p.id]) rivalPlay(p.id); });
        licCheck();
      }
    } else if (L.phase === 'reveal') {
      const left = L.nextAt - now;
      const el = app.querySelector('#autonext');
      if (el) el.textContent = `Dalej za ${Math.max(0, Math.ceil(left / 1000))} s`;
      if (left <= 0) licNext();
    }
  }

  function licStripHTML() {
    const L = S.lic;
    return S.players.map((p) => {
      const won = L.phase === 'reveal' && L.res.winner === p.id;
      const status = L.phase === 'reveal'
        ? ''
        : L.ready[p.id] ? `<span class="pc-ok" aria-label="gotowy">${ic('check-circle', 1)}</span>` : '';
      return `<div class="pchip ${L.ready[p.id] ? 'ready' : ''} ${won ? 'won' : ''}" style="--pc:${p.color}">
        <span class="pc-top">${dot(p)}<span class="pc-name">${p.me ? 'Ty' : p.name}</span>${status}</span>
        <b class="pc-pts m">${L.pts[p.id]}${won ? `<span class="delta">${signed(L.res.sum)}</span>` : ''}</b>
      </div>`;
    }).join('');
  }
  function licStrip() { const s = app.querySelector('#pstrip'); if (s) s.innerHTML = licStripHTML(); }

  function licRender() {
    const L = S.lic;
    const pot = L.phase === 'reveal' ? L.res.pot : L.pot;
    const newest = pot[pot.length - 1];
    const neg = newest < 0;
    const mine = L.ready.kry;
    if (L.phase === 'choose' && !mine) setAmb(me().color, true);
    else if (L.phase === 'reveal' && L.res.winner) setAmb(P(L.res.winner).color);
    else setAmb();

    const prize = `
      <div class="prize-area">
        <div class="card-face prize ${neg ? 'neg' : ''}">
          <span class="prize-k">${neg ? `${ic('skull')}Kara` : `${ic('star', 1)}Nagroda`}</span>
          <span class="prize-v m">${signed(newest)}</span>
        </div>
        <div class="prize-info">
          <span class="lbl">Runda <span class="m">${L.round}/${ROUNDS}</span></span>
          ${pot.length > 1 ? `<span class="pot">Pula: <b class="m">${pot.map(signed).join(' ')}</b> = <b class="m">${signed(pot.reduce((a, b) => a + b, 0))}</b></span>` : ''}
          <span class="rule">${neg ? 'Najniższa karta bez pary bierze karę' : 'Najwyższa karta bez pary bierze nagrodę'}</span>
        </div>
      </div>`;

    let center;
    let tray;
    if (L.phase === 'choose') {
      const left = Math.max(0, L.deadline - Date.now());
      center = `${prize}
        <div class="timer" id="ltimer" style="--pc:${me().color}">
          <div class="tbar"><i style="width:${(left / CHOOSE_MS) * 100}%"></i></div>
          <div class="trow"><span class="tnote">${mine ? 'Wybrane' : 'Wybierz kartę'}</span><span class="m" id="ltime">${clock(left)}</span></div>
        </div>
        <div class="hand ${mine ? 'locked' : ''}" style="--pc:${me().color}">
          ${range(1, 15).map((n) => {
            const has = L.hands.kry.includes(n);
            const sel = (mine ? L.plays.kry : L.sel) === n;
            return has ? `<button class="card-face hcard ${sel ? 'sel' : ''}" data-act="pick" data-n="${n}" ${mine ? 'disabled' : ''} aria-label="Karta ${n}"><span class="m">${n}</span></button>` : '<span class="hcard gone" aria-hidden="true"></span>';
          }).join('')}
        </div>`;
      const waiting = S.players.filter((p) => !L.ready[p.id] && !p.me).map((p) => p.name);
      tray = mine
        ? `<div class="tray-note">${ic('hourglass-medium')}<span>Czekasz na: <b>${waiting.length ? listNames(waiting) : 'odsłonę'}</b></span></div>`
        : `<div class="tray-row"><button class="btn btn-player grow" style="--pc:${me().color}" data-act="ready" ${L.sel == null ? 'disabled' : ''}>${ic('check')}Gotowe${L.sel != null ? ` · <span class="m">${L.sel}</span>` : ''}</button></div>`;
    } else {
      const R = L.res;
      center = `${prize}
        <div class="reveal">${S.players.map((p, i) => {
          const c = L.plays[p.id];
          const cancel = R.counts[c] > 1;
          const win = R.winner === p.id;
          return `<div class="rslot" style="--pc:${p.color};--d:${i * 90}ms">
            <div class="card-face rcard ${cancel ? 'cancel' : ''} ${win ? 'win' : ''}"><span class="m">${c}</span></div>
            <span class="rname">${dot(p)}${p.me ? 'Ty' : p.name}</span>
            ${cancel ? '<span class="rtag">znoszą się</span>' : ''}
          </div>`;
        }).join('')}</div>
        <p class="verdict" ${R.winner ? `style="--pc:${P(R.winner).color}"` : ''}>
          ${R.winner ? `<b class="who">${P(R.winner).me ? 'Bierzesz' : `${P(R.winner).name} bierze`}</b> <b class="m">${signed(R.sum)}</b>` : `${ic('arrows-clockwise')}Wszystkie karty w parach. Pula przechodzi dalej.`}
        </p>
        <div class="hand mini locked">${range(1, 15).map((n) => L.hands.kry.includes(n) ? `<span class="card-face hcard"><span class="m">${n}</span></span>` : '<span class="hcard gone"></span>').join('')}</div>`;
      tray = `<div class="tray-row"><button class="btn btn-player grow" style="--pc:${me().color}" data-act="next">${L.round >= ROUNDS ? 'Wyniki' : 'Dalej'}${ic('arrow-right')}</button></div><p class="tray-sub muted" id="autonext">Dalej za 10 s</p>`;
    }

    screen({
      cls: `s-lic phase-${L.phase}`,
      head: hdr(`<button class="ib ghost" data-act="exit" aria-label="Wyjdź z gry">${ic('sign-out')}</button>`, '<span class="t">Licytacja na ślepo</span>', `<button class="ib ghost" data-act="help" aria-label="Jak grać">${ic('question')}</button>`),
      body: `<div class="pstrip" id="pstrip">${licStripHTML()}</div>${center}`,
      tray,
    });

    A.pick = (el) => {
      if (L.ready.kry) return;
      L.sel = +el.dataset.n;
      app.querySelectorAll('.hcard').forEach((c) => c.classList.toggle('sel', c === el));
      const b = app.querySelector('[data-act="ready"]');
      b.disabled = false;
      b.innerHTML = `${ic('check')}Gotowe · <span class="m">${L.sel}</span>`;
    };
    A.ready = () => {
      if (L.sel == null) return;
      L.plays.kry = L.sel; L.ready.kry = true;
      licRender();
      licCheck();
    };
    A.next = () => licNext();
    A.help = () => modal('Jak grać', HOWTO_LIC, '<button class="btn btn-s grow" data-act="mclose">Zamknij</button>');
    A.exit = () => modal('Wyjść z gry?', '<p>Partia skończy się dla wszystkich bez zwycięzcy. Punkty wieczoru zostają.</p>', `<button class="btn btn-s" data-act="leave">${ic('sign-out')}Wyjdź</button><button class="btn btn-p grow" data-act="mclose">Zostań</button>`);
    A.leave = () => { S.lic = null; go('#lobby'); };
  }

  // =====================================================================
  // 6. Instrukcja mini-gry
  // =====================================================================
  function intro() {
    setAmb();
    const room = S.mode === 'room';
    const from = S.introFrom || (room ? '#lobby' : '#home');
    const nums = shuffle(range(1, 25));
    const ready = { kry: false, ola: false, bar: false, zuz: false };
    const limit = S.rematch ? 5 : 15;
    const endAt = Date.now() + limit * 1000;
    let started = false;

    const trayHTML = () => {
      if (!room) return `<div class="tray-row"><button class="btn btn-p grow" data-act="start">${ic('play')}Start</button></div>`;
      const n = Object.values(ready).filter(Boolean).length;
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      return ready.kry
        ? `<div class="tray-note">${ic('check-circle', 1)}<span>Gotowi <b class="m">${n}/4</b> · start za <b class="m">${left} s</b></span></div>`
        : `<div class="tray-row"><button class="btn btn-p grow" data-act="start">${ic('play')}Start</button></div><p class="tray-sub muted">Gotowi <span class="m">${n}/4</span> · start za <span class="m" id="ileft">${left}</span> s</p>`;
    };

    screen({
      cls: 's-intro',
      head: hdr(`<button class="ib ghost" data-go="${from}" aria-label="Zamknij">${ic('x')}</button>`, '<span class="t">Tabela Schultego</span>', ''),
      body: `
        <div class="preview"><div class="pv">${nums.map((n) => `<span data-n="${n}" class="m">${n}</span>`).join('')}</div></div>
        <ul class="bullets">
          <li><span class="bi">${ic('list-numbers')}</span><span>Znajdź liczby od 1 do 25</span></li>
          <li><span class="bi">${ic('timer')}</span><span>Po kolei, jak najszybciej</span></li>
          <li><span class="bi">${ic('warning')}</span><span>Pomyłka dodaje 2 s</span></li>
        </ul>
        <p class="recline">${ic('crown', 1)}Rekord: <b>Piotr</b> <b class="m">15,8 s</b>${room ? ` · stołu: ${dot(P('ola'))}<b>Ola</b> <b class="m">17,4 s</b>` : ''}</p>
        ${S.best ? `<p class="recline muted">Twój najlepszy: <b class="m">${fmt(S.best)} s</b></p>` : ''}`,
      tray: trayHTML(),
    });

    let k = 1;
    every(() => {
      const pv = app.querySelector('.pv');
      if (!pv) return;
      if (k > 9) { pv.querySelectorAll('.on').forEach((e) => e.classList.remove('on')); k = 1; return; }
      pv.querySelector(`[data-n="${k}"]`)?.classList.add('on');
      k++;
    }, 420);

    const begin = () => {
      if (started) return;
      started = true;
      newSch();
      if (room) countdown(() => go('#schulte'));
      else go('#schulte');
    };
    const refresh = () => { const t = app.querySelector('.tray'); if (t) t.innerHTML = trayHTML(); };

    if (room) {
      later(() => { ready.ola = true; refresh(); }, 1000);
      later(() => { ready.zuz = true; refresh(); }, 2200);
      later(() => { ready.bar = true; refresh(); if (ready.kry) begin(); }, 4200);
      every(() => {
        refresh();
        if (Date.now() >= endAt) begin();
      }, 500);
    }
    A.start = () => {
      if (!room) { begin(); return; }
      ready.kry = true;
      refresh();
      if (Object.values(ready).every(Boolean)) begin();
    };
  }

  // =====================================================================
  // 7. Tabela Schultego (grywalna)
  // =====================================================================
  function newSch() {
    S.sch = { nums: shuffle(range(1, 25)), next: 1, errors: 0, penalty: 0, t0: performance.now(), limitEnd: Date.now() + SCHULTE_LIMIT_MS, done: false };
  }

  function schulte() {
    if (!S.sch || S.sch.done) newSch();
    const G = S.sch;
    const room = S.mode === 'room';
    setAmb(me().color, false);
    const elapsed = () => (performance.now() - G.t0) / 1000 + G.penalty;

    screen({
      cls: 's-sch',
      head: hdr(`<button class="ib ghost" data-act="quit" aria-label="Przerwij">${ic('x')}</button>`, '<span class="t">Tabela Schultego</span>', '<span class="tpill m" id="tpill">1:00</span>'),
      body: `
        <div class="stats">
          <div class="stat"><span class="k">Następna</span><b class="v m" id="nx">${G.next}</b></div>
          <div class="stat"><span class="k">Czas</span><b class="v m" id="tm">0,0</b></div>
          <div class="stat"><span class="k">Błędy</span><b class="v m" id="er">${G.errors ? ic('x-circle') : ''}${G.errors}</b></div>
        </div>
        ${room ? '<p class="ticker" id="tick"></p>' : ''}
        <div class="sgrid">${G.nums.map((n) => `<button class="card-face cell ${n < G.next ? 'done' : ''}" data-act="cell" data-n="${n}"><span class="m">${n}</span></button>`).join('')}</div>
        <div class="progress" style="--pc:${me().color}">
          <div class="trow"><span>${dot(me())}Ty</span><span class="m" id="pg">${G.next - 1}/25</span></div>
          <div class="tbar"><i id="pgbar" style="width:${((G.next - 1) / 25) * 100}%"></i></div>
        </div>`,
    });

    const tick = () => {
      if (G.done) return;
      const left = G.limitEnd - Date.now();
      const tp = app.querySelector('#tpill');
      tp.innerHTML = left <= 10000 ? `${ic('warning')}${clock(left)}` : clock(left);
      tp.classList.toggle('warn', left <= 10000);
      app.querySelector('#tm').textContent = fmt(elapsed());
      const tk = app.querySelector('#tick');
      if (tk) {
        const el = elapsed();
        tk.innerHTML = `${ic('users')}${rivals().map((p) => `<span>${dot(p)}${p.name} <b class="m">${Math.min(25, Math.floor((el / RIVAL_TIMES[p.id]) * 25))}</b></span>`).join('<span class="sep">·</span>')}`;
      }
      if (left <= 0) finish(false);
    };
    every(() => tick(), 100);

    const finish = (complete) => {
      if (G.done) return;
      G.done = true;
      const time = elapsed();
      const prev = S.best;
      let newRecord = false;
      if (complete && (prev == null || time < prev)) { S.best = time; newRecord = true; }
      let rows;
      if (room) {
        const mineT = complete ? time : Infinity;
        rows = [{ p: me(), t: mineT, text: complete ? `${fmt(time)} s` : `${G.next - 1}/25` },
          ...rivals().map((p) => ({ p, t: RIVAL_TIMES[p.id], text: `${fmt(RIVAL_TIMES[p.id])} s` }))].sort((a, b) => a.t - b.t);
        rows.forEach((r) => { r.place = 1 + rows.filter((o) => o.t < r.t).length; });
        addEvening(rows);
      }
      S.last = { game: 'schulte', time, complete, found: G.next - 1, newRecord, prev, rows };
      later(() => go('#wyniki'), complete ? 450 : 0);
    };

    A.cell = (el) => {
      if (G.done) return;
      const n = +el.dataset.n;
      if (n === G.next) {
        el.classList.remove('err');
        el.classList.add('done', 'hit');
        G.next++;
        app.querySelector('#nx').textContent = Math.min(G.next, 25);
        app.querySelector('#pg').textContent = `${G.next - 1}/25`;
        app.querySelector('#pgbar').style.width = `${((G.next - 1) / 25) * 100}%`;
        if (G.next > 25) finish(true);
      } else if (n > G.next) {
        el.classList.remove('err'); void el.offsetWidth; el.classList.add('err');
        setTimeout(() => el.classList.remove('err'), 450);
        G.errors++; G.penalty += 2;
        app.querySelector('#er').innerHTML = `${ic('x-circle')}${G.errors}`;
      }
    };
    A.quit = () => modal('Przerwać próbę?', '<p>Wynik nie zostanie zapisany.</p>', `<button class="btn btn-s" data-act="giveup">Przerwij</button><button class="btn btn-p grow" data-act="mclose">Graj dalej</button>`);
    A.giveup = () => { G.done = true; go(room ? '#lobby' : '#home'); };
    tick();
  }

  // =====================================================================
  // 8. Wyniki
  // =====================================================================
  function addEvening(rows) {
    const E = S.evening;
    E.games++;
    rows.forEach((r) => { E.pts[r.p.id] += rows.filter((o) => o.place > r.place).length; });
    const firsts = rows.filter((r) => r.place === 1);
    if (firsts.length === 1) E.wins[firsts[0].p.id]++;
  }
  const eveningRows = () => S.players.map((p) => ({ p, v: S.evening.pts[p.id], w: S.evening.wins[p.id] })).sort((a, b) => b.v - a.v || b.w - a.w);

  function allTime() {
    return [...ALLTIME, { n: 'Krystian', t: S.best, me: true }].filter((r) => r.t != null).sort((a, b) => a.t - b.t);
  }

  function wyniki() {
    if (!S.last) {
      S.mode = 'room';
      const rows = [{ p: me(), t: 18.2, text: '18,2 s' }, ...rivals().map((p) => ({ p, t: RIVAL_TIMES[p.id], text: `${fmt(RIVAL_TIMES[p.id])} s` }))].sort((a, b) => a.t - b.t);
      rows.forEach((r, i) => { r.place = i + 1; });
      const prev = S.best; S.best = Math.min(S.best, 18.2);
      S.last = { game: 'schulte', time: 18.2, complete: true, newRecord: true, prev, rows };
    }
    const L = S.last;
    const room = S.mode === 'room' && L.rows;
    const top = room ? L.rows[0] : null;
    setAmb(top && L.rows.filter((r) => r.place === 1).length === 1 ? top.p.color : me().color);

    const rank = room ? `
      <ol class="ranklist">${L.rows.map((r) => `
        <li class="rrow ${r.place === 1 ? 'win' : ''} ${r.p.me ? 'me' : ''}" style="--pc:${r.p.color}">
          <span class="pl m">${r.place}.</span>${dot(r.p)}<span class="nm">${r.p.name}</span><span class="vl m">${r.text}</span>
        </li>`).join('')}</ol>` : '';

    let rec = '';
    if (L.game === 'schulte') {
      const list = allTime();
      const myIdx = list.findIndex((r) => r.me);
      const above = myIdx > 0 ? list[myIdx - 1] : null;
      const tableBest = [{ n: 'Ola', t: 17.4 }, { n: 'Zuza', t: 21.0 }, { n: 'Bartek', t: 22.3 }, { n: 'Krystian', t: S.best }].sort((a, b) => a.t - b.t)[0];
      const solo = !room;
      rec = `
        ${solo ? `<div class="solo-res"><span class="lbl">${L.complete ? 'Twój czas' : 'Nie ukończono'}</span><b class="big m">${L.complete ? `${fmt(L.time)} s` : `${L.found}/25`}</b></div>` : ''}
        <div class="recpanel">
          <div class="rp-top">
            ${L.newRecord ? `<span class="newrec">${ic('sparkle', 1)}${L.prev == null ? 'Pierwszy wynik' : 'Nowy rekord!'}</span>` : `<span class="muted">Twój najlepszy: <b class="m">${fmt(S.best)} s</b></span>`}
            <span class="rp-place"><b class="m">${myIdx + 1}.</b> miejsce wszech czasów</span>
          </div>
          ${above ? `<p class="rp-line">${ic('arrow-up')}Do ${gen(above.n)} brakuje <b class="m">${fmt(S.best - above.t)} s</b></p>` : `<p class="rp-line">${ic('crown', 1)}Prowadzisz w rankingu wszech czasów</p>`}
          ${list[0].me ? '' : `<p class="rp-line">${ic('crown', 1)}Lider: <b>${list[0].n}</b> <b class="m">${fmt(list[0].t)} s</b></p>`}
          ${room ? `<p class="rp-line">${ic('users')}Rekord stołu: ${nameDot(tableBest.n)}<b>${tableBest.n === 'Krystian' ? 'Ty' : tableBest.n}</b> <b class="m">${fmt(tableBest.t)} s</b></p>` : ''}
        </div>`;
    }

    const ev = room ? `<p class="evline">${ic('moon-stars')}<span>Wieczór:</span>${eveningRows().map((r) => `<span class="evp">${dot(r.p)}${r.p.name} <b class="m">${r.v}</b></span>`).join('')}</p>` : '';
    const reacts = room ? `<div class="reacts">${EMOJI.map((e, i) => `<button class="emo" data-act="react" data-i="${i}" aria-label="Reakcja ${e}">${e}</button>`).join('')}</div>` : '';

    screen({
      cls: `s-res ${room ? 'room' : 'solo'}`,
      head: hdr('', `<span class="t-big">Wyniki</span>`, `<span class="muted small">${L.game === 'schulte' ? 'Tabela Schultego' : 'Licytacja na ślepo'}</span>`, 'res-hdr'),
      body: `${rank}${rec}${ev}${reacts}${room ? '<button class="link center-link" data-go="#wieczor">Zakończ wieczór</button>' : ''}`,
      tray: room
        ? `<div class="tray-row"><button class="btn btn-s grow" data-act="other">${ic('shuffle')}Inna gra</button><button class="btn btn-s grow" data-go="#lobby">${ic('house')}Do lobby</button></div>
           <div class="tray-row"><button class="btn btn-p grow" data-act="rematch">${ic('arrow-clockwise')}Rewanż</button></div>`
        : `<div class="tray-row"><button class="btn btn-s" data-go="#home">${ic('sign-out')}Wyjdź</button><button class="btn btn-p grow" data-act="again">${ic('arrow-clockwise')}Jeszcze raz</button></div>`,
    });

    if (room) {
      later(() => floatEmo('🔥', P('ola').color), 1300);
      later(() => floatEmo('😤', P('bar').color), 2600);
    }
    A.react = (el) => floatEmo(EMOJI[+el.dataset.i]);
    A.other = () => go('#glosowanie');
    A.rematch = () => {
      if (L.game === 'licytacja') { newLic(); go('#licytacja'); }
      else { S.rematch = true; go('#intro'); }
    };
    A.again = () => { newSch(); go('#schulte'); };
  }

  // =====================================================================
  // 9. Głosowanie „Inna gra”
  // =====================================================================
  function glosowanie() {
    S.mode = 'room';
    setAmb();
    const V = S.vote = {
      opts: [
        { id: 'sabotaz', name: 'Sabotaż', icon: 'detective', meta: '3-6 · ok. 20 min', tag: 'Jeszcze nie dziś' },
        { id: 'kalambury', name: 'Kalambury', icon: 'pencil-simple', meta: '2-6 · ok. 15 min', tag: 'Nowa dla Zuzy' },
        { id: 'licytacja', name: 'Licytacja na ślepo', icon: 'cards', meta: '2-6 · ok. 15 min', tag: '' },
      ],
      votes: {}, end: Date.now() + 10000, winner: null,
    };
    const draw = () => {
      screen({
        cls: 's-vote',
        head: hdr('', '<span class="t">Inna gra</span>', ''),
        body: `
          <p class="muted">Głosują wszyscy grający. Remis rozstrzyga losowanie.</p>
          <div class="timer" id="vtimer"><div class="tbar"><i></i></div><div class="trow"><span class="tnote">Zostało</span><span class="m" id="vleft">10 s</span></div></div>
          <div class="vopts">${V.opts.map((o) => {
            const voters = S.players.filter((p) => V.votes[p.id] === o.id);
            return `<button class="tile vopt ${V.votes.kry === o.id ? 'voted' : ''} ${V.winner === o.id ? 'won' : ''} ${V.winner && V.winner !== o.id ? 'lost' : ''}" data-act="vote" data-id="${o.id}" style="--pc:${me().color}">
              <span class="game-ico">${ic(o.icon)}</span>
              <span class="col grow"><b>${o.name}</b><span class="muted small m">${o.meta}</span>${o.tag ? `<span class="vtag">${o.tag}</span>` : ''}</span>
              <span class="vdots">${voters.map((p) => av(p, 'xs round')).join('')}</span>
            </button>`;
          }).join('')}</div>`,
        tray: `<div class="tray-row"><button class="btn btn-s grow" data-go="#lobby">${ic('house')}Do lobby</button></div>`,
      });
    };
    draw();
    const decide = () => {
      if (V.winner) return;
      const c = {};
      Object.values(V.votes).forEach((v) => { c[v] = (c[v] || 0) + 1; });
      const max = Math.max(0, ...Object.values(c));
      const best = V.opts.filter((o) => (c[o.id] || 0) === max).map((o) => o.id);
      V.winner = pick(best);
      draw();
      later(() => {
        const w = V.opts.find((o) => o.id === V.winner);
        if (w.id === 'licytacja') { toast(`Gramy: ${w.name}`); newLic(); later(() => go('#licytacja'), 900); }
        else { toast(`Gramy: ${w.name} (poza makietą)`); later(() => go('#lobby'), 1200); }
      }, 1300);
    };
    rivals().forEach((p) => later(() => {
      if (V.winner) return;
      V.votes[p.id] = pick(V.opts).id; draw();
      if (S.players.every((q) => V.votes[q.id])) decide();
    }, 1200 + Math.random() * 5500));
    every(() => {
      const left = V.end - Date.now();
      const t = app.querySelector('#vtimer');
      if (t) { t.querySelector('i').style.width = `${Math.max(0, left / 100)}%`; app.querySelector('#vleft').textContent = `${Math.max(0, Math.ceil(left / 1000))} s`; }
      if (left <= 0) decide();
    }, 200);
    A.vote = (el) => {
      if (V.winner) return;
      V.votes.kry = el.dataset.id; draw();
      if (S.players.every((q) => V.votes[q.id])) decide();
    };
  }

  // =====================================================================
  // 10. Rekordy
  // =====================================================================
  function rekordy() {
    setAmb();
    const recs = RECORDS.map((r) => {
      if (!r.dynamic) return r;
      const list = allTime();
      const myIdx = list.findIndex((x) => x.me);
      const above = myIdx > 0 ? list[myIdx - 1] : null;
      return { ...r, top: list.slice(0, 5).map((x) => [x.n, `${fmt(x.t)} s`]), note: above ? `Do ${gen(above.n)} brakuje ${fmt(S.best - above.t)} s` : 'Prowadzisz', myPlace: myIdx + 1 };
    }).map((r) => {
      const myIdx = r.top.findIndex(([n]) => n === 'Krystian');
      const sec = r.top[0][0] === 'Krystian' ? 'mine' : myIdx >= 0 ? 'beat' : 'new';
      return { ...r, sec, myPlace: r.myPlace || (myIdx >= 0 ? myIdx + 1 : null) };
    });

    const card = (r) => {
      const open = S.openRec === r.id;
      const [ln, lv] = r.top[0];
      return `<div class="tile acc ${open ? 'open' : ''}">
        <button class="acc-head" data-act="acc" data-id="${r.id}" aria-expanded="${open}">
          <span class="game-ico">${ic(r.icon)}</span>
          <span class="col grow"><b>${r.name}</b><span class="acc-lead">${ic('crown', 1)}${ln === 'Krystian' ? 'Ty' : ln} · <span class="m">${lv}</span></span></span>
          ${r.myPlace ? `<span class="acc-me m" style="--pc:${me().color}">Ty: ${r.myPlace}.</span>` : ''}
          ${ic('caret-down')}
        </button>
        ${open ? `<div class="acc-body">
          <ol class="toplist">${r.top.map(([n, v], i) => `<li class="${n === 'Krystian' ? 'me' : ''}" style="--pc:${me().color}"><span class="pl m">${i + 1}.</span>${nameDot(n)}<span class="grow">${n === 'Krystian' ? 'Ty' : n}</span><span class="m">${v}</span></li>`).join('')}</ol>
          ${r.note ? `<p class="muted small">${r.note}</p>` : ''}
          <button class="btn btn-s btn-sm" data-act="beat" data-id="${r.id}">${ic('target')}${r.sec === 'new' ? 'Zagraj' : r.sec === 'mine' ? 'Zagraj ponownie' : 'Pobij'}</button>
        </div>` : ''}
      </div>`;
    };
    const sec = (key, title) => {
      const list = recs.filter((r) => r.sec === key);
      return list.length ? `<section class="sec"><h2 class="h2">${title} <span class="muted m">${list.length}</span></h2>${list.map(card).join('')}</section>` : '';
    };

    screen({
      cls: 's-rec',
      head: hdr(backBtn(), '<span class="t-big">Rekordy</span>', ''),
      body: `
        ${sec('mine', 'Twoje rekordy')}
        ${sec('beat', 'Do pobicia')}
        ${sec('new', 'Jeszcze nie grane')}
        <section class="sec">
          <h2 class="h2">Ranking wygranych</h2>
          <div class="wins">${WINS.map((w) => `
            <div class="tile wcard"><b class="wname">${w.name}</b>
              <ol>${w.rows.map(([n, v], i) => `<li class="${n === 'Krystian' ? 'me' : ''}" style="--pc:${me().color}"><span class="pl m">${1 + w.rows.filter((o) => o[1] > v).length}.</span>${nameDot(n)}<span class="grow">${n === 'Krystian' ? 'Ty' : n}</span><span class="m">${v}</span></li>`).join('')}</ol>
            </div>`).join('')}</div>
        </section>`,
    });
    A.acc = (el) => { S.openRec = S.openRec === el.dataset.id ? null : el.dataset.id; const y = app.querySelector('.body').scrollTop; rekordy(); app.querySelector('.body').scrollTop = y; };
    A.beat = (el) => {
      if (el.dataset.id === 'schulte') { S.mode = 'solo'; S.rematch = false; S.introFrom = '#rekordy'; go('#intro'); }
      else toast('W makiecie grywalna jest tylko Tabela Schultego');
    };
  }

  // =====================================================================
  // 11. Podsumowanie wieczoru
  // =====================================================================
  function wieczor() {
    const rows = eveningRows();
    const champs = rows.filter((r) => r.v === rows[0].v);
    const champ = champs[0].p;
    setAmb(champ.color);
    const maxV = Math.max(1, rows[0].v);
    const mostWins = S.players.map((p) => ({ p, w: S.evening.wins[p.id] })).sort((a, b) => b.w - a.w)[0];
    const titles = [
      { icon: 'lightning', p: P('ola'), k: 'Seryjny zwycięzca', v: '4 wygrane z rzędu' },
      { icon: 'chart-line-up', p: P('zuz'), k: 'Powrót wieczoru', v: 'odrobiła 5 pkt' },
      { icon: 'medal', p: mostWins.p, k: 'Najwięcej zwycięstw', v: `${mostWins.w} wygrane` },
    ];
    const share = `Wieczór w Kwadransie: ${champs.map((c) => c.p.name).join(' i ')} ${champs.length > 1 ? 'współmistrzami' : 'mistrzem'}! ${S.evening.games} partii. ${rows.map((r, i) => `${i + 1}. ${r.p.name} ${r.v}`).join(' · ')}`;

    screen({
      cls: 's-eve',
      head: hdr('', '<span class="logo-word small">Kwadrans</span>', '<span class="muted small m">16.12 · XKRP</span>', 'eve-hdr'),
      body: `
        <div class="hero" style="--pc:${champ.color}">
          <span class="medal">${ic('trophy', 1)}</span>
          <span class="lbl">${champs.length > 1 ? 'Współmistrzowie wieczoru' : 'Mistrz wieczoru'}</span>
          <b class="champ">${champs.map((c) => c.p.name).join(' i ')}</b>
          <span class="muted m small">${S.evening.games} partii · 2 h 14 min</span>
        </div>
        <div class="podium">${rows.map((r) => `
          <div class="pcol" style="--pc:${r.p.color};--h:${Math.max(8, (r.v / maxV) * 100)}%">
            <b class="m">${r.v}</b><div class="pbar"></div><span class="small">${r.p.name}</span>
          </div>`).join('')}</div>
        <ol class="etable tile">${rows.map((r, i) => `
          <li style="--pc:${r.p.color}"><span class="pl m">${i + 1}</span>${dot(r.p)}<span class="nm">${r.p.name}</span><span class="ebar"><i style="width:${(r.v / maxV) * 100}%"></i></span><b class="m">${r.v}</b></li>`).join('')}</ol>
        <div class="titles">${titles.map((t) => `
          <div class="tile tcard" style="--pc:${t.p.color}"><span class="game-ico">${ic(t.icon)}</span><span class="col"><span class="lbl">${t.k}</span><span><b class="pn">${t.p.name}</b> <span class="muted">(${t.v})</span></span></span></div>`).join('')}</div>`,
      tray: `<div class="tray-row"><button class="btn btn-s" data-act="home">${ic('house')}Na start</button><button class="btn btn-p grow" data-act="share">${ic('export')}Udostępnij</button></div>`,
    });
    A.share = async () => {
      try {
        if (navigator.share) await navigator.share({ text: share });
        else { await navigator.clipboard.writeText(share); toast('Skopiowano podsumowanie'); }
      } catch { /* anulowane */ }
    };
    A.home = () => { S.joined = null; go('#home'); };
  }

  const ROUTES = { home, minigry, lobby, setup, licytacja, intro, schulte, wyniki, glosowanie, rekordy, wieczor };

  // ---------- panel makiety (poza telefonem) ----------
  const DEV = [
    ['home', 'Start'], ['lobby', 'Lobby'], ['setup', 'Ekran gry'], ['licytacja', 'Licytacja'],
    ['minigry', 'Mini-gry'], ['intro', 'Instrukcja'], ['schulte', 'Schulte'], ['wyniki', 'Wyniki'],
    ['glosowanie', 'Głosowanie'], ['rekordy', 'Rekordy'], ['wieczor', 'Wieczór'],
  ];
  function renderDev(r) {
    if (!dev) return;
    dev.innerHTML = `
      <p class="dev-title">${document.title}</p>
      <div class="dev-grid">${DEV.map(([id, label]) => `<button class="${id === r ? 'on' : ''}" data-dev="#${id}">${label}</button>`).join('')}</div>
      <div class="dev-row">
        <button data-devact="mode">Tryb: ${S.mode === 'room' ? 'pokój (4 os.)' : 'solo'}</button>
        <button data-devact="hurry">Ostatnie sekundy</button>
        <button data-devact="reset">Od nowa</button>
      </div>
      <a class="dev-link" href="../DESIGN.md">Opis stylu (DESIGN.md)</a>`;
  }
  dev?.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.dev) { go(b.dataset.dev); return; }
    const a = b.dataset.devact;
    if (a === 'mode') { S.mode = S.mode === 'room' ? 'solo' : 'room'; render(); }
    if (a === 'reset') { clearTimers(); S = initialState(); go('#home'); render(); }
    if (a === 'hurry') {
      const r = location.hash.slice(1);
      if (r === 'licytacja' && S.lic && S.lic.phase === 'choose') S.lic.deadline = Date.now() + 5500;
      else if (r === 'schulte' && S.sch) S.sch.limitEnd = Date.now() + 9500;
      else toast('Działa w Licytacji (wybór karty) i w Schultem');
    }
  });

  window.addEventListener('hashchange', render);
  render();
})();
