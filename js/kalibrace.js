/* WG bojová kalkulačka — kalibrační režim.
 * Hráč vloží svoje Detaily: obrazovka Válka → Bonusy obsahuje efekty, které spočítala hra sama.
 * Každý takový vzorek ukáže, o kolik se model mýlí, a přidá bod do grafu hustota → efekt SZ. */
(function () {
  'use strict';
  const D = window.WGData, M = window.WGModel, P = window.WGParser, A = window.WGApp;
  const KEY = 'wg-kalibrace-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const { esc, cs, num, pct } = A;

  const MERENE = [
    ['efekt_sz', 'Síla zbraní %'], ['efekt_vz', 'Vojenské základny %'], ['efekt_zkusenosti', 'Zkušenosti %'],
    ['efekt_spokojenost', 'Spokojenost %'], ['celkovy_bonus', 'Celkový bonus %'], ['add_utok', 'ADD útok %'], ['add_obrana', 'ADD obrana %'],
  ];
  const VSTUPY = [['rozloha', 'Rozloha km²'], ['sila_zbrani', 'Síla zbraní (tech.)'], ['vojenske_zakladny', 'Vojenské základny'],
    ['spokojenost', 'Spokojenost %'], ['pripravenost', 'Připravenost %'], ['clenu', 'Členů aliance']];
  const RELEVANTNI = ['androidi', 'plazmove_zbrane', 'guerillove_valky'];

  const vestavene = (window.WGVzorky || []).map(s => ({
    id: s.id, nazev: s.id, vestaveny: true, varianta: s.varianta, zrizeni: s.zrizeni,
    rozloha: s.rozloha, sila_zbrani: s.sila_zbrani, vojenske_zakladny: s.budovy.vojenske_zakladny,
    spokojenost: s.spokojenost, pripravenost: s.pripravenost, clenu: s.aliance ? s.aliance.clenu : null,
    pokroky: (s.pokroky || []).filter(p => RELEVANTNI.includes(p)),
    zmereno: {
      efekt_sz: s.hra.efekt_sz, efekt_vz: s.hra.efekt_vz, efekt_zkusenosti: s.hra.efekt_zkusenosti,
      efekt_spokojenost: s.hra.efekt_spokojenost, efekt_pripravenost: s.hra.efekt_pripravenost,
      celkovy_bonus: s.hra.celkovy_bonus, add_utok: s.hra.add_utok, add_obrana: s.hra.add_obrana,
    },
  }));

  let vlastni = [];
  try { vlastni = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { vlastni = []; }
  const ulozit = () => localStorage.setItem(KEY, JSON.stringify(vlastni));
  const vse = () => [...vestavene, ...vlastni];

  let form = novyForm();
  function novyForm() {
    return { nazev: '', varianta: A.state().varianta, zrizeni: 'demokracie', rozloha: '', sila_zbrani: '', vojenske_zakladny: '',
      spokojenost: '', pripravenost: 100, clenu: '', pokroky: [], zmereno: {} };
  }

  /** Model pro vzorek: odhad SZ, VZ a CB ze změřených složek. */
  function porovnej(s) {
    const inp = {
      varianta: s.varianta, zrizeni: s.zrizeni, rozloha: num(s.rozloha) || 0, sila_zbrani: num(s.sila_zbrani) || 0,
      vojenske_zakladny: num(s.vojenske_zakladny) || 0, spokojenost: num(s.spokojenost), pripravenost: num(s.pripravenost) ?? 100,
      pokroky: s.pokroky || [], aliance: { clenu: num(s.clenu) || 0 },
    };
    const z = s.zmereno || {};
    const sz = M.szEfekt(inp), vz = M.vzEfekt(inp);
    // hra ukazuje efekt spokojenosti zaokrouhlený na celá % — ze spokojenosti v % je přesnější
    const spok = inp.spokojenost != null ? M.spokEfekt(inp).efekt : (num(z.efekt_spokojenost) || 0);
    const pr = inp.pripravenost != null ? M.priprEfekt(inp).efekt : (num(z.efekt_pripravenost) || 0);
    const ok = k => num(z[k]) != null;
    const cbZeSlozek = ok('efekt_sz') && ok('efekt_vz') && ok('efekt_zkusenosti')
      ? (M.cbZEfektu(num(z.efekt_sz), num(z.efekt_vz), num(z.efekt_zkusenosti), spok, pr) - 1) * 100 : null;
    return {
      inp, hustota: sz.hustota, maxBonus: sz.maxBonus.max,
      sz: sz.odhad, szHra: num(z.efekt_sz),
      vz: vz.efekt, vzHra: num(z.efekt_vz),
      cbZeSlozek, cbHra: num(z.celkovy_bonus),
    };
  }

  const diff = (a, b, tol) => {
    if (a == null || b == null) return '<span class="muted">—</span>';
    const d = a - b;
    return `<span class="${Math.abs(d) > tol ? 'neg' : 'pos'}">${d >= 0 ? '+' : '−'}${cs(Math.abs(d), 1)}</span>`;
  };

  /* ---------- formulář ---------- */
  function renderForm() {
    const zr = Object.entries(D.ZRIZENI).filter(([, v]) => v[form.varianta]);
    const dost = M.dostupnePokroky(form.varianta, form.zrizeni).filter(p => RELEVANTNI.includes(p.key));
    const c = porovnej(form);
    $('#kform').innerHTML = `
      <fieldset><legend>Země</legend><div class="grid2">
        <div class="field"><label for="k-naz">Název</label><input type="text" id="k-naz" data-kf="nazev" value="${esc(form.nazev)}" style="width:150px"></div>
        <div class="field"><label for="k-var">Varianta</label><select id="k-var" data-kf="varianta" style="width:150px">${['gwg', 'pub'].map(v => `<option value="${v}" ${v === form.varianta ? 'selected' : ''}>${D.VARIANTY[v].name}</option>`).join('')}</select></div>
        <div class="field"><label for="k-zr">Zřízení</label><select id="k-zr" data-kf="zrizeni" style="width:150px">${zr.map(([k, v]) => `<option value="${k}" ${k === form.zrizeni ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
        ${VSTUPY.map(([k, l]) => `<div class="field"><label for="k-${k}">${l}</label><input type="text" inputmode="decimal" id="k-${k}" data-kf="${k}" value="${esc(form[k] ?? '')}"></div>`).join('')}
      </div>
      ${dost.map(p => `<label class="check"><input type="checkbox" data-kp="${p.key}" ${form.pokroky.includes(p.key) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}
      <p class="hint">Pokroky, které mění max. efekt Síly zbraní nebo efekt základen.</p></fieldset>
      <fieldset><legend>Co ukazuje hra (Válka → Bonusy)</legend><div class="grid2">
        ${MERENE.map(([k, l]) => `<div class="field"><label for="k-m-${k}">${l}</label><input type="text" inputmode="decimal" id="k-m-${k}" data-km="${k}" value="${esc(form.zmereno[k] ?? '')}"></div>`).join('')}
      </div></fieldset>
      <table class="br" id="k-live"></table>
      <div class="row gap"><button type="button" class="btn primary" id="kbtn-ulozit">Uložit vzorek</button><button type="button" class="btn ghost" id="kbtn-novy">Vyčistit</button></div>`;
    renderLive(c);
    $('#kbtn-ulozit').onclick = ulozitVzorek;
    $('#kbtn-novy').onclick = () => { form = novyForm(); renderForm(); };
  }

  function renderLive(c) {
    const el = $('#k-live'); if (!el) return;
    el.innerHTML = `<tr><th>Model vs hra</th><th class="r">model</th><th class="r">hra</th><th class="r">rozdíl</th></tr>
      <tr><td>Síla zbraní <span class="muted small">hustota ${cs(c.hustota, 2)}/km²</span></td><td class="r">${cs(c.sz.min, 1)}–${cs(c.sz.max, 1)}</td><td class="r">${c.szHra ?? '—'}</td><td class="r">${diff(c.sz.mid, c.szHra, 0.8)}</td></tr>
      <tr><td>Vojenské základny</td><td class="r">${cs(c.vz, 1)}</td><td class="r">${c.vzHra ?? '—'}</td><td class="r">${diff(c.vz, c.vzHra, 0.2)}</td></tr>
      <tr><td>Celkový bonus ze složek</td><td class="r">${c.cbZeSlozek != null ? cs(c.cbZeSlozek, 1) : '—'}</td><td class="r">${c.cbHra ?? '—'}</td><td class="r">${diff(c.cbZeSlozek, c.cbHra, 0.6)}</td></tr>`;
  }

  function onInput(e) {
    const el = e.target;
    if (!el.closest('#kform')) return;
    if (el.dataset.kf) {
      form[el.dataset.kf] = el.value;
      if (el.dataset.kf === 'varianta' || el.dataset.kf === 'zrizeni') { if (e.type === 'change') renderForm(); return; }
    } else if (el.dataset.km) form.zmereno[el.dataset.km] = el.value;
    else if (el.dataset.kp) {
      const k = el.dataset.kp;
      form.pokroky = el.checked ? [...new Set([...form.pokroky, k])] : form.pokroky.filter(x => x !== k);
    } else return;
    renderLive(porovnej(form));
  }

  function ulozitVzorek() {
    const z = {};
    for (const [k] of MERENE) if (num(form.zmereno[k]) != null) z[k] = num(form.zmereno[k]);
    if (z.efekt_sz == null || !num(form.rozloha) || !num(form.sila_zbrani)) {
      A.stav('#kparse-status', '<span class="bad">Vzorek potřebuje aspoň rozlohu, počet technologií Síla zbraní a efekt Síly zbraní ze hry.</span>');
      return;
    }
    const s = {
      id: 'v' + Date.now().toString(36), nazev: form.nazev || `${D.ZRIZENI[form.zrizeni].name} ${new Date().toLocaleDateString('cs-CZ')}`,
      varianta: form.varianta, zrizeni: form.zrizeni,
      rozloha: num(form.rozloha), sila_zbrani: num(form.sila_zbrani), vojenske_zakladny: num(form.vojenske_zakladny),
      spokojenost: num(form.spokojenost), pripravenost: num(form.pripravenost), clenu: num(form.clenu),
      pokroky: form.pokroky, zmereno: z, ulozeno: new Date().toISOString(),
    };
    vlastni.push(s); ulozit();
    A.stav('#kparse-status', `<span class="ok">Vzorek „${esc(s.nazev)}“ uložen.</span>`);
    form = novyForm(); renderForm(); renderSeznam();
  }

  /* ---------- načtení Detailů ---------- */
  function aplikuj(res) {
    const p = res.pole, b = res.bonusy || {};
    if (res.zrizeni) form.zrizeni = res.zrizeni;
    for (const k of ['rozloha', 'sila_zbrani', 'vojenske_zakladny', 'spokojenost', 'pripravenost']) if (p[k] != null) form[k] = p[k];
    for (const k of ['sila_zbrani', 'vojenske_zakladny', 'spokojenost', 'pripravenost']) if (b[k] != null && form[k] === '') form[k] = b[k];
    for (const [k] of MERENE) if (b[k] != null) form.zmereno[k] = b[k];
    if (b.efekt_pripravenost != null) form.zmereno.efekt_pripravenost = b.efekt_pripravenost;
    if (res.hlavicka && res.hlavicka.zeme) form.nazev = res.hlavicka.zeme;
    renderForm();
  }
  function nactiText() {
    const t = $('#kpaste').value;
    if (!t.trim()) return;
    const res = P.parseText(t);
    aplikuj(res);
    const nb = Object.keys(res.bonusy || {}).length;
    A.stav('#kparse-status', `Načteno ${res.nalezeno} polí a ${nb} hodnot z tabulky Bonusy.${nb ? '' : ' <span class="bad">Tabulku Bonusy jsem nenašel — doplň efekty ručně.</span>'}`);
  }

  /* ---------- seznam a graf ---------- */
  function renderSeznam() {
    const rows = vse().map(s => ({ s, c: porovnej(s) }));
    const chyby = rows.filter(r => r.c.szHra != null).map(r => Math.abs(r.c.sz.mid - r.c.szHra));
    const mae = chyby.length ? chyby.reduce((a, b) => a + b, 0) / chyby.length : null;
    $('#ktabulka').innerHTML = `
      <p class="small">${rows.length} vzorků${mae != null ? `, průměrná chyba odhadu Síly zbraní <b>${cs(mae, 2)} procentního bodu</b>` : ''}. Vestavěné vzorky jsou přepis obrazovek Detaily, ze kterých model vznikl.</p>
      <table class="br"><tr><th>Vzorek</th><th class="r">Hustota</th><th class="r">SZ hra</th><th class="r">model Δ</th><th class="r">VZ hra</th><th class="r">model Δ</th><th class="r">CB hra</th><th class="r">složky Δ</th><th></th></tr>
      ${rows.map(({ s, c }) => `<tr>
        <td>${esc(s.nazev)}<br><span class="muted small">${D.VARIANTY[s.varianta].name} · ${esc((D.ZRIZENI[s.zrizeni] || {}).name || s.zrizeni)}${s.vestaveny ? ' · vestavěný' : ''}</span></td>
        <td class="r">${cs(c.hustota, 2)}</td>
        <td class="r">${c.szHra ?? '—'}</td><td class="r">${diff(c.sz.mid, c.szHra, 0.8)}</td>
        <td class="r">${c.vzHra ?? '—'}</td><td class="r">${diff(c.vz, c.vzHra, 0.2)}</td>
        <td class="r">${c.cbHra ?? '—'}</td><td class="r">${diff(c.cbZeSlozek, c.cbHra, 0.6)}</td>
        <td>${s.vestaveny ? '' : `<button type="button" class="btn small ghost" data-smazat="${esc(s.id)}" aria-label="Smazat vzorek ${esc(s.nazev)}">×</button>`}</td></tr>`).join('')}
      </table>
      <p class="hint">Δ = model − hra v procentních bodech. Červeně: Síla zbraní o víc než 0,8 p. b., základny o víc než 0,2, celkový bonus o víc než 0,6 (zaokrouhlení SZ na celá %).</p>`;
    renderGraf(rows);
  }

  const BARVY = ['#e3a13b', '#74b4ff', '#5fcf8c', '#ff6f6f', '#c58cff', '#4fd1c5', '#f6e05e', '#f78fb3', '#a0aec0', '#ed8936'];
  function renderGraf(rows) {
    const pts = rows.filter(r => r.c.szHra != null && r.c.maxBonus > 0).map(r => ({
      x: r.c.hustota, y: r.c.szHra / r.c.maxBonus, z: r.s.zrizeni, v: r.s.varianta, n: r.s.nazev,
    }));
    const W = 560, H = 260, L = 44, R = 12, T = 12, B = 34;
    const xMax = Math.max(8, Math.ceil(Math.max(0, ...pts.map(p => p.x)) + 1));
    const sx = x => L + x / xMax * (W - L - R), sy = y => T + (1.1 - y) / 1.1 * (H - T - B);
    const zr = [...new Set(pts.map(p => p.z))];
    const color = z => BARVY[zr.indexOf(z) % BARVY.length];
    let curve = '';
    for (let i = 0; i <= 120; i++) {
      const x = i / 120 * xMax, y = M.hustotaKrivka(x);
      curve += (i ? 'L' : 'M') + sx(x).toFixed(1) + ',' + sy(y).toFixed(1);
    }
    const ticksX = Array.from({ length: xMax + 1 }, (_, i) => i).filter(i => i % (xMax > 12 ? 2 : 1) === 0);
    const ticksY = [0, 0.25, 0.5, 0.75, 1];
    $('#kgraf').innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Graf: hustota technologií Síla zbraní na km² proti podílu z maximálního efektu">
        ${ticksY.map(t => `<line x1="${L}" x2="${W - R}" y1="${sy(t)}" y2="${sy(t)}" stroke="#2f343c"/><text x="${L - 6}" y="${sy(t) + 4}" text-anchor="end">${cs(t * 100, 0)} %</text>`).join('')}
        ${ticksX.map(t => `<text x="${sx(t)}" y="${H - B + 16}" text-anchor="middle">${t}</text>`).join('')}
        <text x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">technologie Síla zbraní na km²</text>
        <path d="${curve}" fill="none" stroke="#9aa1ab" stroke-width="1.5" stroke-dasharray="4 3"/>
        ${pts.map(p => `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="5" fill="${color(p.z)}" stroke="${p.v === 'gwg' ? '#fff' : 'none'}" stroke-width="1.5"><title>${esc(p.n)}: ${cs(p.x, 2)}/km² → ${cs(p.y * 100, 1)} % max. efektu</title></circle>`).join('')}
      </svg>
      <div class="legend">${zr.map(z => `<span style="--c:${color(z)}">${esc((D.ZRIZENI[z] || {}).name || z)}</span>`).join('')}<span style="--c:transparent">bílý okraj = GWG · čárkovaně = model</span></div>
      <p class="hint" style="margin-top:0">Osa y: efekt Síly zbraní / max. efekt zřízení (+40 % v PUB i GWG, Fundamentalismus × 0,75, Androidi a Plazmové zbraně max. zvyšují). Když sedí model, body leží na čáře.</p>`;
  }

  function exportJson() {
    const data = { format: 'wg-kalibrace', verze: 1, exportovano: new Date().toISOString(), vzorky: vse() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'wg-kalibrace.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function importJson(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        const list = (Array.isArray(d) ? d : d.vzorky || []).filter(s => !s.vestaveny && s.zmereno && s.varianta && s.zrizeni);
        const ids = new Set(vlastni.map(s => s.id));
        const nove = list.filter(s => !ids.has(s.id));
        vlastni.push(...nove); ulozit(); renderSeznam();
        A.stav('#kparse-status', `<span class="ok">Importováno ${nove.length} vzorků${list.length - nove.length ? `, ${list.length - nove.length} už bylo` : ''}.</span>`);
      } catch (e) { A.stav('#kparse-status', `<span class="bad">Soubor není platný JSON: ${esc(e.message)}</span>`); }
    };
    r.readAsText(file);
  }

  function init() {
    document.addEventListener('input', onInput);
    document.addEventListener('change', onInput);
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-smazat]');
      if (b) { vlastni = vlastni.filter(s => s.id !== b.dataset.smazat); ulozit(); renderSeznam(); }
    });
    $('#kbtn-nacist').onclick = nactiText;
    $('#kpaste').addEventListener('paste', () => setTimeout(nactiText, 0));
    const img = f => A.ocr(f, '#kparse-status', aplikuj);
    $('#kfile').onchange = e => { if (e.target.files[0]) img(e.target.files[0]); e.target.value = ''; };
    A.initDrop('#kdrop', img);
    $('#kbtn-export').onclick = exportJson;
    $('#kimport').onchange = e => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; };
    window.WGKalibrace = { render, obrazek: img };
    render();
  }
  function render() { renderForm(); renderSeznam(); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
