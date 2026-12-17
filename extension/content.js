/* WG bojová kalkulačka — rozšíření: tlačítko „Spočítat“ a panel na stránce se zprávou tajné služby.
 * Počítá jen po kliknutí, čte jen to, co je na stránce, a na server hry nic neposílá. */
(function () {
  'use strict';
  const D = self.WGData, M = self.WGModel, P = self.WGParser, X = self.WGExt;
  if (!D || !X || !X.jeZprava(document)) return;

  const varianta = X.variantaZHostu(location.hostname);
  // Firefox: browser.* vrací Promise, Chrome: chrome.* s callbackem
  const ff = typeof browser !== 'undefined' && browser.storage;
  const store = ff ? browser.storage.local : chrome.storage.local;
  const uloz = (k, v) => { try { const p = store.set({ [k]: v }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* bez úložiště to jen nic nezapamatuje */ } };
  const nacti = k => new Promise(res => {
    try {
      if (ff) store.get(k).then(o => res(o && o[k]), () => res());
      else store.get(k, o => res(o && o[k]));
    } catch (e) { res(); }
  });

  /* ---------- formátování (jako v js/app.js) ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cs = (n, d = 0) => Number(n).toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = n => cs(Math.round(n));
  const fmtM = n => Math.abs(n) >= 1e6 ? cs(n / 1e6, 2) + ' M' : Math.abs(n) >= 1e4 ? cs(n / 1e3, 0) + ' k' : fmt(n);
  const pct = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + cs(Math.abs(n), d) + ' %';

  /* ---------- tlačítko ---------- */
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Spočítat';
  btn.title = 'WG bojová kalkulačka — spočítat útok a obranu z této zprávy';
  btn.style.cssText = 'margin-left:10px;padding:2px 10px;font:bold 12px Verdana,sans-serif;color:#1b2433;background:#fc6;border:1px solid #c93;border-radius:4px;cursor:pointer;vertical-align:middle';
  const nadpis = [...document.querySelectorAll('h1,h2,h3,h4,b,strong,td,div,span')]
    .find(el => el.children.length === 0 && /^\s*Zpráva tajné služby\s*$/.test(el.textContent));
  if (nadpis) nadpis.appendChild(btn);
  else { btn.style.cssText += ';position:fixed;top:10px;right:10px;z-index:2147483646'; document.body.appendChild(btn); }

  /* ---------- panel (shadow DOM, styly hry na něj nesahají) ---------- */
  // Rám (hlavička, poloha) se staví jednou; při přepočtu se mění jen obsah .bd, takže
  // přetažené okno ani posun obsahu neskáčou.
  let host, sh, okno, telo, mini, stav = null;   // stav: { text, res, hlavicka, nast, vysl }
  const K_POZICE = 'wgk:pozice';

  const CSS = `
    :host { all: initial; }
    :host([hidden]) { display: none !important; }   /* all: initial by jinak přebil skrytí */
    .p { box-sizing: border-box; position: fixed; top: 12px; right: 12px; z-index: 2147483647; width: 360px;
      max-height: calc(100vh - 24px); display: flex; flex-direction: column;
      background: #fff; color: #1d2430; border: 1px solid #c9d2de; border-radius: 10px; box-shadow: 0 6px 24px rgba(0,0,0,.35);
      font: 13px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif; }
    .hd { display: flex; align-items: center; gap: 8px; padding: 7px 8px 7px 10px; background: #1d2b44; color: #fff;
      border-radius: 9px 9px 0 0; cursor: move; user-select: none; touch-action: none; flex: none; }
    .p.min .hd { border-radius: 9px; }
    .hd b { font-size: 13px; white-space: nowrap; }
    .mini { flex: 1; font-size: 12px; color: #cfd8e6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
    .chip { font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 9px; background: #fc6; color: #1d2b44; }
    .x { all: unset; cursor: pointer; font-size: 17px; line-height: 1; width: 20px; text-align: center; color: #cfd8e6; border-radius: 4px; }
    .x:hover { color: #fff; background: rgba(255,255,255,.12); }
    .bd { padding: 10px; overflow: auto; overflow-x: hidden; }
    .p.min .bd { display: none; }
    .cil { font-weight: 600; margin-bottom: 2px; }
    .muted { color: #5d6b7e; font-size: 12px; }
    .tiles { display: grid; grid-template-columns: auto 1fr 1fr; gap: 4px; margin: 10px 0 6px; align-items: stretch; }
    .tiles .h { font-size: 11px; color: #5d6b7e; text-align: center; }
    .tiles .r { font-size: 12px; font-weight: 600; align-self: center; padding-right: 4px; }
    .t { background: #f2f5f9; border-radius: 6px; padding: 5px 6px; text-align: center; }
    .t .big { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .t .bon { font-size: 12px; font-weight: 600; color: #1f5fae; }
    .t .rng { font-size: 11px; color: #5d6b7e; }
    fieldset { border: 0; padding: 0; margin: 9px 0; min-width: 0; }
    legend { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; color: #5d6b7e; padding: 0; margin-bottom: 4px; }
    .row { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .q { all: unset; cursor: pointer; padding: 2px 7px; border: 1px solid #c9d2de; border-radius: 5px; font-size: 12px; }
    .q.on { background: #1d2b44; color: #fff; border-color: #1d2b44; }
    .pk { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; }
    .pk .q { padding: 2px 6px; font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    input, select { font: inherit; font-size: 12px; padding: 2px 3px; border: 1px solid #c9d2de; border-radius: 4px; background: #fff; color: inherit; }
    input[type=number], input.num { width: 46px; box-sizing: border-box; }
    select { width: 100%; min-width: 0; }
    .g { display: grid; grid-template-columns: 52px minmax(0, 1fr) minmax(0, 1fr) 42px; gap: 4px; align-items: center; margin-bottom: 4px; }
    .g span { font-size: 12px; } .g input { width: 100%; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 4px; }
    th { text-align: right; font-weight: 600; color: #5d6b7e; font-size: 11px; padding: 2px 4px; }
    th:first-child { text-align: left; }
    td { padding: 3px 4px; border-top: 1px solid #e3e8ef; vertical-align: top; }
    td.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .sm { font-size: 11px; color: #5d6b7e; }
    .warn { background: #fff4d6; border: 1px solid #f0d58a; border-radius: 6px; padding: 5px 7px; font-size: 12px; margin: 6px 0; }
    .bad { background: #fde3e3; border-color: #efa9a9; }
    .acts { display: flex; gap: 6px; margin-top: 10px; align-items: center; }
    .b { all: unset; cursor: pointer; padding: 5px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; border: 1px solid #c9d2de; text-align: center; }
    .b.pri { background: #1d2b44; color: #fff; border-color: #1d2b44; }
    .ok { color: #1f7a3a; font-size: 12px; }
    @media (prefers-color-scheme: dark) {
      .p { background: #1e2633; color: #e3e8ef; border-color: #39465a; }
      .t { background: #273142; } .t .bon { color: #8cc2ff; } .muted, .t .rng, .sm, th, legend, .tiles .h { color: #9fb0c6; }
      td { border-color: #39465a; } input, select { background: #273142; border-color: #39465a; }
      .q, .b { border-color: #39465a; } .q.on, .b.pri { background: #fc6; color: #1d2b44; border-color: #fc6; }
      .warn { background: #3d3420; border-color: #6b5a2a; } .bad { background: #432526; border-color: #7a3a3c; } .ok { color: #7fd69a; }
    }`;

  async function otevri() {
    if (!host) {
      host = document.createElement('div');
      host.id = 'wg-kalkulacka-panel';
      sh = host.attachShadow({ mode: 'open' });
      sh.innerHTML = `<style>${CSS}</style><div class="p" role="dialog" aria-label="WG bojová kalkulačka">
        <div class="hd" title="Přetáhni za lištu · dvojklik sbalí"><b>WG kalkulačka</b><span class="mini"></span><span class="chip">${D.VARIANTY[varianta].name}</span>
          <button class="x" data-a="sbal" aria-label="Sbalit / rozbalit">–</button><button class="x" data-a="zavri" aria-label="Zavřít">×</button></div>
        <div class="bd"></div></div>`;
      okno = sh.querySelector('.p'); telo = sh.querySelector('.bd'); mini = sh.querySelector('.mini');
      document.documentElement.appendChild(host);
      sh.addEventListener('click', onClick);
      sh.addEventListener('change', onChange);
      sh.addEventListener('input', e => { if (e.target.type === 'number' || e.target.type === 'text') onChange(e); });
      initTah();
      const poz = await nacti(K_POZICE);
      if (poz && typeof poz.x === 'number') umisti(poz.x, poz.y);
    }
    host.hidden = false;
  }

  /* ---------- přetahování za hlavičku ---------- */
  function umisti(x, y) {
    const w = okno.offsetWidth || 360, h = okno.querySelector('.hd').offsetHeight || 34;
    x = Math.max(0, Math.min(innerWidth - Math.min(w, innerWidth), x));
    y = Math.max(0, Math.min(innerHeight - h, y));
    Object.assign(okno.style, { left: x + 'px', top: y + 'px', right: 'auto', maxHeight: `calc(100vh - ${Math.round(y) + 12}px)` });
    return { x, y };
  }
  function initTah() {
    const hd = okno.querySelector('.hd');
    let tah = null;
    hd.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const r = okno.getBoundingClientRect();
      tah = { dx: e.clientX - r.left, dy: e.clientY - r.top, pos: null };
      hd.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    hd.addEventListener('pointermove', e => { if (tah) tah.pos = umisti(e.clientX - tah.dx, e.clientY - tah.dy); });
    const konec = () => { if (tah && tah.pos) uloz(K_POZICE, tah.pos); tah = null; };
    hd.addEventListener('pointerup', konec);
    hd.addEventListener('pointercancel', konec);
    hd.addEventListener('dblclick', e => { if (!e.target.closest('button') && innerWidth > 600) sbal(!okno.classList.contains('min')); });
    // telefon: sbalený pruh se rozbalí jedním klepnutím na lištu (dvojklik tam nejde dobře trefit)
    hd.addEventListener('click', e => { if (innerWidth <= 600 && !e.target.closest('button') && okno.classList.contains('min')) sbal(false); });
    // po zmenšení okna prohlížeče panel nesmí zůstat mimo obrazovku
    addEventListener('resize', () => { if (okno.style.left) { const r = okno.getBoundingClientRect(); umisti(r.left, r.top); } });
  }
  function sbal(ano) {
    okno.classList.toggle('min', ano);
    sh.querySelector('[data-a="sbal"]').textContent = ano ? '+' : '–';
  }

  btn.addEventListener('click', async () => {
    const text = X.textZeStranky(document);
    const res = P.parseText(text);
    const hlavicka = res.hlavicka || {};
    const ulozene = await nacti(X.klic(varianta, hlavicka));
    stav = { text, res, hlavicka, nast: Object.assign(X.nastaveniVychozi(), ulozene || {}) };
    await otevri();
    sbal(false);
    render();
    zkontrolujVerzi();
  });

  /* ---------- nová verze rozšíření (jednou za den, jen z webu kalkulačky) ---------- */
  let novaVerze = null;
  async function zkontrolujVerzi() {
    try {
      const rt = (typeof browser !== 'undefined' && browser.runtime) || (typeof chrome !== 'undefined' && chrome.runtime);
      const moje = rt && rt.getManifest ? rt.getManifest().version : null;
      if (!moje) return;
      let z = await nacti('wgk:aktualizace');
      if (!z || !z.cas || Date.now() - z.cas > X.KONTROLA_PO) {
        const r = await fetch(X.VERZE_URL, { cache: 'no-store', credentials: 'omit' });
        if (!r.ok) return;
        z = { cas: Date.now(), verze: String((await r.json()).verze || '') };
        uloz('wgk:aktualizace', z);
      }
      novaVerze = X.novejsi(z.verze, moje) ? z.verze : null;
      if (novaVerze && stav) render();
    } catch (e) { /* bez sítě nevadí */ }
  }

  function genRadek(key, title) {
    const g = stav.nast[key];
    const opts = sel => '<option value="">—</option>' + Object.entries(D.GENERALOVE)
      .map(([k, x]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(x.name)} [${x.typ}]</option>`).join('');
    return `<div class="g"><span>${title}</span>
      <select data-k="${key}.s1" aria-label="${title} — schopnost 1">${opts(g.s1)}</select>
      <select data-k="${key}.s2" aria-label="${title} — schopnost 2">${opts(g.s2)}</select>
      <input type="number" min="0" max="${D.VARIANTY[varianta].maxUrovenGenerala}" data-k="${key}.uroven" value="${esc(g.uroven)}" aria-label="${title} — úroveň" title="úroveň"></div>`;
  }

  /* popis pokroku do tooltipu (jako popisPokroku v js/app.js) */
  function popisPokroku(p) {
    const parts = [];
    if (p.utok || p.obrana) parts.push(`${p.utok ? 'útok ' + (p.utok > 0 ? '+' : '') + p.utok + ' %' : ''}${p.utok && p.obrana ? ', ' : ''}${p.obrana ? 'obrana ' + (p.obrana > 0 ? '+' : '') + p.obrana + ' %' : ''}`);
    if (p.taktObrana) parts.push(`takt. obrana ×${cs(1 + p.taktObrana, 1)}`);
    const sz = typeof p.szMax === 'object' ? p.szMax[varianta] : p.szMax;
    if (sz) parts.push(`max. efekt SZ +${cs(sz * 100, 1)} %`);
    const vz = typeof p.vz === 'object' ? p.vz[varianta] : p.vz;
    if (vz) parts.push(`základny +${cs(vz * 100, 1)} %`);
    if (p.vzZaClena) parts.push('základny +2 % × členů aliance');
    if (p.situacni) parts.push('situační, není v číslech');
    if (p.takt) parts.push(`${p.pozn} (jen taktické útoky)`);
    return parts.join(' · ');
  }

  const SPOK_RYCHLE = [150, 125, 100, 75, 50];

  function render() {
    const { text, res, hlavicka: h, nast } = stav;
    const vysl = X.spocitej(text, varianta, nast);
    stav.vysl = vysl;
    if (vysl.chyba) {
      mini.textContent = '';
      telo.innerHTML = `<div class="warn bad">${esc(vysl.chyba)}</div>`;
      return;
    }
    const { inp, r } = vysl;
    const v = r.vysledek, bp = r.bonusPct;
    mini.textContent = `Ú ${fmtM(v.utok_normalni.mid)} · O ${fmtM(v.obrana_normalni.mid)}`;
    const tile = (sc, bonus) => `<div class="t"><div class="big">${fmt(sc.mid)}</div><div class="bon">${pct(bonus)}</div>
      <div class="rng">${Math.abs(sc.max - sc.min) < 0.5 ? 'přesně' : `${fmtM(sc.min)} – ${fmtM(sc.max)}`}</div></div>`;
    const zrizeni = D.ZRIZENI[inp.zrizeni] ? D.ZRIZENI[inp.zrizeni].name : inp.zrizeni;
    const cil = h.zeme ? `${esc(h.zeme)}${h.cislo != null ? ` <span class="muted">#${h.cislo}</span>` : ''}${h.aliance ? ` <span class="muted">[${esc(h.aliance)}]</span>` : h.bezAliance ? ' <span class="muted">(bez aliance)</span>' : ''}` : 'Cílová země';
    const k = res.kontrola || {};
    const upoz = [];
    if (k.ok === false) upoz.push('<div class="warn bad">Kontrolní součet budov nesedí — stránka se možná nepřečetla celá. Zkontroluj v celé kalkulačce.</div>');
    if (inp.zkusenosti.src === 'odhad') upoz.push('<div class="sm">Zkušenosti neznám, počítám rozsah 10–40 % (velké číslo je střed).</div>');
    const sit = (r.situacni || []).filter(s => !s.takt);
    if (sit.length) upoz.push(`<div class="sm">Situační (není v číslech): ${sit.map(s => esc(s.zdroj)).join(', ')}</div>`);
    const spokZprava = P.doVstupu(res).spokojenost;
    const spok = nast.spok === '' || nast.spok == null ? null : +nast.spok;
    const pokroky = M.dostupnePokroky(varianta, inp.zrizeni);
    const zapnute = new Set(nast.pokroky || []);
    const pocetZap = pokroky.filter(p => zapnute.has(p.key)).length;

    const scroll = telo.scrollTop;
    telo.innerHTML = `
      ${novaVerze ? `<div class="warn">Je venku nová verze rozšíření ${esc(novaVerze)} — <a href="${esc(X.STAHNOUT_URL)}" target="_blank" rel="noopener">stáhnout a aktualizovat</a>.</div>` : ''}
      <div class="cil">${cil}</div>
      <div class="muted">${esc(zrizeni)} · ${fmt(inp.rozloha)} km² · spokojenost ${inp.spokojenost != null ? cs(inp.spokojenost, 2) + ' %' : '?'}</div>
      <div class="tiles">
        <div></div><div class="h">normální</div><div class="h">taktický</div>
        <div class="r">Útok</div>${tile(v.utok_normalni, bp.utok_normalni)}${tile(v.utok_takticky, bp.utok_takticky)}
        <div class="r">Obrana</div>${tile(v.obrana_normalni, bp.obrana_normalni)}${tile(v.obrana_takticka, bp.obrana_takticka)}
      </div>
      <div class="sm">Celkový bonus ${pct((r.cb.mid - 1) * 100)} · ADD útok ${pct(r.add.utok.total, 0)} / obrana ${pct(r.add.obrana.total, 0)}</div>
      ${upoz.join('')}
      <fieldset><legend>Připravenost</legend><div class="row">
        ${X.PRIPRAVENOST.map(p => `<button class="q ${+nast.pripravenost === p ? 'on' : ''}" data-pr="${p}">${p}</button>`).join('')}
        <span style="white-space:nowrap;display:inline-flex;align-items:center;gap:4px"><input type="number" min="40" max="100" data-k="pripravenost" value="${esc(nast.pripravenost)}" aria-label="Připravenost %"> %</span></div></fieldset>
      <fieldset><legend>Spokojenost</legend><div class="row">
        ${spokZprava != null ? `<button class="q ${spok == null ? 'on' : ''}" data-sp="" title="hodnota ze zprávy">zpráva ${cs(spokZprava, 2)}</button>` : ''}
        ${SPOK_RYCHLE.map(n => `<button class="q ${spok === n ? 'on' : ''}" data-sp="${n}">${n}</button>`).join('')}
        <span style="white-space:nowrap;display:inline-flex;align-items:center;gap:4px"><input type="text" inputmode="decimal" class="num" data-k="spok" value="${esc(nast.spok ?? '')}" placeholder="${spokZprava != null ? esc(cs(spokZprava, 0)) : '?'}" aria-label="Spokojenost %"> %</span></div></fieldset>
      <fieldset><legend>Generálové cíle</legend>${genRadek('gen_utok', 'Útočný')}${genRadek('gen_obrana', 'Obranný')}</fieldset>
      <fieldset><legend>Pokroky${pocetZap ? ` (${pocetZap})` : ''}</legend><div class="pk">
        ${pokroky.map(p => `<button class="q ${zapnute.has(p.key) ? 'on' : ''}" data-pk="${p.key}" title="${esc(p.name + ' — ' + popisPokroku(p))}" aria-pressed="${zapnute.has(p.key)}">${esc(p.name)}</button>`).join('')}
      </div></fieldset>
      <fieldset><legend>Ostatní</legend><div class="row">
        <label class="sm">Zkušenosti <input type="text" inputmode="decimal" class="num" data-k="zk" value="${esc(nast.zk)}" placeholder="10–40"> %</label>
        ${varianta === 'gwg' ? `<label class="sm"><input type="checkbox" data-k="gold" ${nast.gold !== false ? 'checked' : ''}> gold</label>` : ''}
      </div><div class="sm">Vlády v alianci nastavíš v celé kalkulačce.</div></fieldset>
      <fieldset><legend>Taktické útoky</legend>
        <table><tr><th>Útok</th><th>útok</th><th>obrana</th></tr>
        ${r.taktickeUtoky.map(t => `<tr><td><b>${esc(t.name)}</b><br><span class="sm">${esc(t.jednotky)}${t.pripr ? ' · ' + esc(t.pripr) : ''}</span>${t.pozn ? `<br><span class="sm">${esc(t.pozn)}</span>` : ''}</td><td class="n">${fmtM(t.utok)}</td><td class="n">${fmtM(t.obrana)}</td></tr>`).join('')}
        </table></fieldset>
      <div class="acts">
        <a class="b pri" data-a="kalk" href="${esc(X.odkaz(varianta, text, nast))}" target="_blank" rel="noopener">Otevřít celou kalkulačku</a>
        <button class="b" data-a="kopie">Kopírovat</button><span class="ok" id="ok" aria-live="polite"></span>
      </div>`;
    telo.scrollTop = scroll;
  }

  function nastav(path, val) {
    const ks = path.split('.'); const last = ks.pop();
    ks.reduce((o, k) => (o[k] = o[k] || {}), stav.nast)[last] = val;
    uloz(X.klic(varianta, stav.hlavicka), stav.nast);
  }
  /* přepočet bez ztráty fokusu v poli, do kterého se právě píše */
  function prekresli() {
    const a = sh.activeElement;
    const k = a && a.dataset ? a.dataset.k : null;
    const pos = a && a.selectionStart != null ? a.selectionStart : null;
    render();
    if (k) { const el = sh.querySelector(`[data-k="${k}"]`); if (el) { el.focus(); if (pos != null) try { el.setSelectionRange(pos, pos); } catch (e) { /* number input */ } } }
  }

  function onChange(e) {
    const el = e.target; const k = el.dataset.k;
    if (!k) return;
    let val = el.type === 'checkbox' ? el.checked : el.value;
    if (k === 'pripravenost' && el.value !== '') val = Math.max(40, Math.min(100, +el.value || 100));
    if (k.endsWith('.uroven')) val = el.value === '' ? '' : +el.value;
    nastav(k, val);
    if (e.type === 'change' || el.type !== 'number' || el.value !== '') prekresli();
  }

  function onClick(e) {
    const t = e.target.closest('[data-a],[data-pr],[data-sp],[data-pk]');
    if (!t) return;
    if (t.dataset.pr) { nastav('pripravenost', +t.dataset.pr); render(); return; }
    if (t.dataset.sp != null) { nastav('spok', t.dataset.sp === '' ? '' : +t.dataset.sp); render(); return; }
    if (t.dataset.pk) {
      const s = new Set(stav.nast.pokroky || []);
      if (s.has(t.dataset.pk)) s.delete(t.dataset.pk); else s.add(t.dataset.pk);
      nastav('pokroky', [...s]); render(); return;
    }
    if (t.dataset.a === 'zavri') { host.hidden = true; return; }
    if (t.dataset.a === 'sbal') { sbal(!okno.classList.contains('min')); return; }
    if (t.dataset.a === 'kopie') kopiruj();
  }

  function kopiruj() {
    const { vysl, hlavicka: h, nast } = stav;
    if (!vysl || vysl.chyba) return;
    const { inp, r } = vysl, v = r.vysledek;
    const rr = sc => Math.abs(sc.max - sc.min) < 0.5 ? fmt(sc.mid) : `${fmt(sc.mid)} (${fmtM(sc.min)}–${fmtM(sc.max)})`;
    const txt = [
      `${h.zeme ? h.zeme + (h.cislo != null ? ` (#${h.cislo})` : '') + (h.aliance ? ` [${h.aliance}]` : '') + ' — ' : ''}${D.VARIANTY[inp.varianta].name}, ${D.ZRIZENI[inp.zrizeni].name}, připravenost ${inp.pripravenost} %`,
      `Útok:   ${rr(v.utok_normalni)} / takt. ${rr(v.utok_takticky)}`,
      `Obrana: ${rr(v.obrana_normalni)} / takt. ${rr(v.obrana_takticka)}`,
      `Bonus útok ${pct(r.bonusPct.utok_normalni)} / takt. ${pct(r.bonusPct.utok_takticky)}, obrana ${pct(r.bonusPct.obrana_normalni)} / takt. ${pct(r.bonusPct.obrana_takticka)}`,
      `CB ${pct((r.cb.mid - 1) * 100)}, ADD út ${pct(r.add.utok.total, 0)} / obr ${pct(r.add.obrana.total, 0)}; zkušenosti ${nast.zk !== '' ? 'zadány' : 'odhad'}`,
      ...r.taktickeUtoky.map(t => `${t.name}: útok ${fmtM(t.utok)} / obrana ${fmtM(t.obrana)}`),
    ].join('\n');
    const done = () => { const o = sh.getElementById('ok'); if (o) { o.textContent = 'Zkopírováno'; setTimeout(() => { o.textContent = ''; }, 2000); } };
    navigator.clipboard.writeText(txt).then(done, () => {
      const ta = document.createElement('textarea'); ta.value = txt; sh.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } finally { ta.remove(); }
    });
  }
})();
