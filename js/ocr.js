/* WG bojová kalkulačka — OCR screenshotu (Tesseract.js, lokálně ve WASM).
 *
 * Postup:
 *  1. předzpracování: zvětšit až 3×, do šedi (max. kanál, aby barevné písmo zůstalo světlé),
 *     invertovat tmavý podklad;
 *  2. první průchod (PSM 6) dá slova s polohou; slova se seskupí do řádků podle y;
 *  3. v každém řádku se hledají známé popisky (1–4 slova, fuzzy) a číselná slova hned za nimi —
 *     bez spoléhání na absolutní pixely, takže nezáleží na rozlišení ani zoomu;
 *  4. když chybí důležitá pole, druhý průchod na prahovaném (Otsu) obrázku je doplní;
 *  5. každá hodnota se přečte znovu samostatně (PSM 7 + whitelist číslic) — tady se
 *     rozhoduje přesnost, protože číslice se pletou nejvíc;
 *  6. výsledek jde přes stejný kontrolní součet jako textový vstup.
 * Vyžaduje stránku servírovanou přes http(s) — z file:// prohlížeč worker nespustí. */
(function (root) {
  'use strict';
  const P = root.WGParser;
  const base = new URL('vendor/tesseract/', document.baseURI).href;
  let workerPromise = null;

  function getWorker(onProgress) {
    if (!workerPromise) {
      workerPromise = (async () => {
        if (!root.Tesseract) await loadScript(base + 'tesseract.min.js');
        return root.Tesseract.createWorker('ces', 1, {
          workerPath: base + 'worker.min.js',
          corePath: base + 'core',
          langPath: base + 'lang',
          logger: m => onProgress && onProgress(m),
        });
      })().catch(e => { workerPromise = null; throw e; });
    }
    return workerPromise;
  }

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Nepodařilo se načíst ' + src));
      document.head.appendChild(s);
    });
  }

  async function toBitmap(blob) {
    if (root.createImageBitmap) return createImageBitmap(blob);
    const url = URL.createObjectURL(blob);
    const img = new Image();
    await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = url; });
    return img;
  }

  /** Šedá, invertovaná (pokud je podklad tmavý), prahovaná a zvětšená kopie obrázku. */
  function preprocess(img, opts = {}) {
    const prah = opts.prah !== false;
    const scale = opts.scale || Math.max(1, Math.min(3, 3600 / img.width));
    const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h);
    const px = d.data;
    const gray = new Uint8Array(w * h);
    const hist = new Uint32Array(256);
    let sum = 0;
    for (let i = 0, p = 0; i < px.length; i += 4, p++) {
      // max kanál: barevné písmo (modré číslice, žluté nadpisy) zůstane světlé
      const g = Math.max(px[i], px[i + 1], px[i + 2]);
      gray[p] = g; sum += g;
    }
    const invert = sum / gray.length < 128;
    for (let p = 0; p < gray.length; p++) { if (invert) gray[p] = 255 - gray[p]; hist[gray[p]]++; }
    // Roztažení kontrastu: podklad (medián) → bílá, nejtmavší 1 % → černá. Modré číslice na tmavé
    // texturované stránce jinak po inverzi vyjdou šedé na světle šedé a Tesseract je bere jako obrázek.
    const pctl = q => { let n = 0; for (let v = 0; v < 256; v++) { n += hist[v]; if (n >= gray.length * q) return v; } return 255; };
    const lo = pctl(0.01), hi = pctl(0.5);
    if (hi - lo > 20) {
      hist.fill(0);
      for (let p = 0; p < gray.length; p++) {
        const v = Math.max(0, Math.min(255, Math.round((gray[p] - lo) * 255 / (hi - lo))));
        gray[p] = v; hist[v]++;
      }
    }
    const t = otsu(hist, gray.length);
    for (let i = 0, p = 0; i < px.length; i += 4, p++) {
      const v = prah ? (gray[p] > t ? 255 : 0) : gray[p];
      px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
    }
    ctx.putImageData(d, 0, 0);
    return { canvas: c, scale };
  }

  function otsu(hist, total) {
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, t = 128;
    for (let i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += i * hist[i];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; t = i; }
    }
    return t;
  }

  const NUMWORD = /^[-+−]?[\d.,]+(%|km.?|\$)?$/i;
  const SUFFIX = /^(%|km.?)$/i;

  /** Slova → řádky (bez slučování do buněk), seřazené zleva. */
  function radky(words) {
    const ws = words.filter(w => w.text && w.text.trim() && w.confidence > 10)
      .map(w => ({ text: w.text.trim(), conf: w.confidence, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1 }));
    if (!ws.length) return { rows: [], hMed: 10 };
    const hs = ws.map(w => w.y1 - w.y0).sort((a, b) => a - b);
    const hMed = hs[Math.floor(hs.length / 2)] || 10;
    ws.sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
    const rows = [];
    for (const w of ws) {
      const cy = (w.y0 + w.y1) / 2;
      const row = rows.find(r => Math.abs(r.cy - cy) < hMed * 0.6);
      if (row) { row.words.push(w); row.cy = (row.cy * (row.words.length - 1) + cy) / row.words.length; }
      else rows.push({ cy, words: [w] });
    }
    rows.sort((a, b) => a.cy - b.cy);
    for (const r of rows) r.words.sort((a, b) => a.x0 - b.x0);
    return { rows: rows.map(r => r.words), hMed };
  }

  const SMETI = /^[=|\-–—:;.,_~»«'"`*]+$/;   // vodítka a okraje tabulky mezi popiskem a hodnotou
  const NULA = /^[oO]$/;                       // „0“ přečtená jako písmeno

  /** V každém řádku najde popisky (1–4 slova) a slova s hodnotou hned za nimi.
   * Když se popisek najde víckrát (Rozloha v horní liště hry i v tabulce), vyhraje výskyt
   * v řádku s nejvíc popisky — to je tabulka. */
  function parujSlova(rows, hMed) {
    const vsechny = [];
    rows.forEach((ws, ri) => {
      const vRadku = parujRadek(ws, hMed);
      for (const p of vRadku) vsechny.push(Object.assign(p, { radek: ri, hustota: vRadku.length }));
    });
    const best = new Map();
    for (const p of vsechny) {
      const b = best.get(p.lab.key);
      if (!b || p.hustota > b.hustota) best.set(p.lab.key, p);
    }
    return vsechny.filter(p => best.get(p.lab.key) === p);
  }

  function parujRadek(ws, hMed) {
    const pairs = [];
    let i = 0;
    while (i < ws.length) {
      // nejlepší okno 1–4 slov; okno nesmí obsahovat číslo (jinak by spolklo část hodnoty)
      let lab = null, len = 0, bestD = 9;
      for (let n = 1; n <= Math.min(4, ws.length - i); n++) {
        const win = ws.slice(i, i + n);
        if (win.some(w => /\d/.test(w.text))) break;
        const m = P.matchLabelD(win.map(w => w.text).join(' ').replace(/:$/, ''));
        if (m && m.d < bestD - 1e-9) { lab = m.label; len = n; bestD = m.d; }
      }
      if (!lab) { i++; continue; }
      let j = i + len;
      while (j < ws.length && SMETI.test(ws[j].text)) j++;
      const val = [];
      if (lab.typ === 'text') {
        for (const n of [1, 2]) {
          const kand = ws.slice(j, j + n);
          if (kand.length === n && P.matchZrizeni(kand.map(w => w.text).join(' '))) { val.push(...kand); j += n; break; }
        }
      } else {
        while (j < ws.length) {
          const w = ws[j], prev = val[val.length - 1];
          const ok = !prev ? (NUMWORD.test(w.text) || NULA.test(w.text))
            : (w.x0 - prev.x1 < hMed * 1.2) && (/^\d{3}([.,]\d+)?(%|km.?)?$/i.test(w.text) || SUFFIX.test(w.text));
          if (!ok) break;
          val.push(w); j++;
        }
      }
      if (val.length) {
        pairs.push({ lab, text: val.map(w => w.text).join(' '), labX0: ws[i].x0, conf: Math.min(...val.map(w => w.conf ?? 50)),
          cell: { x0: val[0].x0, x1: val[val.length - 1].x1, y0: Math.min(...val.map(w => w.y0)), y1: Math.max(...val.map(w => w.y1)) } });
      }
      i = j;
    }
    return pairs;
  }

  /** Přečte screenshot a vrátí stejnou strukturu jako WGParser.parseText. */
  async function prectiScreenshot(blob, onProgress) {
    const report = (stage, p) => onProgress && onProgress({ stage, progress: p });
    report('Načítám OCR', 0);
    const worker = await getWorker(m => {
      if (m.status === 'recognizing text') report('Čtu text', m.progress);
      // ostatní stavy Tesseractu jsou anglicky („initializing api“, „loading language traineddata“…)
      else report(/load|initializ/i.test(m.status) ? 'Načítám OCR' : 'Připravuji OCR', m.progress);
    });
    const img = await toBitmap(blob);
    let res = await zpracuj(worker, img, report, null);
    // Malá tabulka uprostřed velké obrazovky (oddálený mobil, celý monitor): vyříznout ji i s hlavičkou
    // zprávy nad ní, zvětšit víc a přečíst znovu. Vyhraje úplnější výsledek; díry doplní ten druhý.
    if (res.zoom) {
      report('Přibližuji tabulku', 0);
      const zoom = res.zoom;
      const res2 = await zpracuj(worker, zoom.canvas, report, zoom.scale);
      if (!res2.selhalo) {
        const s1 = skore(res), s2 = skore(res2);
        const [lepsi, horsi] = s2 >= s1 ? [res2, res] : [res, res2];
        // čísla: hlasování přes čtení z obou obrázků (celý obrázek první — při remíze má přednost)
        const cteni = {};
        for (const r of [res, res2]) for (const [k, c] of Object.entries(r.cteni || {})) cteni[k] = (cteni[k] || []).concat(c);
        const pole = Object.assign({}, horsi.pole, lepsi.pole);
        for (const k of BUDOVY_KLICE) delete pole[k];   // budovy rozhodne jen hlasování (dopočet poznačí sám)
        Object.assign(pole, odhlasuj(cteni));
        if (lepsi.hlavicka.cislo == null && horsi.hlavicka.cislo != null) lepsi.hlavicka = horsi.hlavicka;
        // výřez obsahuje jen tabulku a hlavičku zprávy — tabulka Bonusy z Detailů je jen v celém obrázku
        lepsi.bonusy = Object.assign({}, horsi.bonusy, lepsi.bonusy);
        res = dokonci(Object.assign(lepsi, { pole, cteni }));
        res.ladeniZoom = { scale: Math.round(zoom.scale * 100) / 100, vyrez: [zoom.canvas.width, zoom.canvas.height], skore: { cely: s1, vyrez: s2 },
          celyLadeni: (lepsi === res2 ? horsi : lepsi).ladeni, vyrezLadeni: res2.ladeni, vyrezText: res2.ladeniText };
      }
    }
    delete res.zoom;
    report('Hotovo', 1);
    return res;
  }

  /** Kolik důležitých polí je přečteno; sedící kontrolní součet má velkou váhu. */
  function skore(res) {
    if (res.selhalo) return -1;
    const n = DULEZITE.filter(k => k in res.pole).length;
    return n + (P.kontrolniSoucet(res.pole).ok === true ? 30 : 0);
  }

  function dokonci(res) {
    const dopocteno = res.pole._dopocteno;
    delete res.pole._dopocteno;
    res.zrizeni = res.pole.vlada ? P.matchZrizeni(res.pole.vlada) : res.zrizeni;
    res.kontrola = P.kontrolniSoucet(res.pole);
    res.nalezeno = Object.keys(res.pole).length;
    res.varovani = res.kontrola.ok === false
      ? ['Součet budov nesedí na rozlohu — některé číslo je přečtené špatně. Zkontroluj červená pole, nebo vlož infiltraci jako text.'] : [];
    if (dopocteno) {
      const b = (root.WGData ? root.WGData.BUILDINGS : []).find(x => x.key === dopocteno);
      res.varovani.push(`${b ? b.name : dopocteno}: OCR je nepřečetlo, hodnota je dopočtená z rozlohy — kontrolní součet tím nic neověřuje.`);
    }
    return res;
  }

  /** Výřez tabulky (+ hlavička zprávy nad ní) z původního obrázku, zvětšený tak, aby písmo mělo ~32 px. */
  function vyrezTabulky(img, pairs, hMed, scale) {
    const tab = pairs.filter(p => p.hustota >= 2);
    const ps = tab.length >= 4 ? tab : pairs;
    if (ps.length < 4) return null;
    let x0 = Math.min(...ps.map(p => Math.min(p.labX0 ?? p.cell.x0, p.cell.x0))), x1 = Math.max(...ps.map(p => p.cell.x1));
    let y0 = Math.min(...ps.map(p => p.cell.y0)), y1 = Math.max(...ps.map(p => p.cell.y1));
    // do souřadnic původního obrázku
    [x0, x1, y0, y1] = [x0, x1, y0, y1].map(v => v / scale);
    const hOrig = hMed / scale, wT = x1 - x0, hT = y1 - y0;
    const left = Math.max(0, x0 - Math.max(wT * 0.15, hOrig * 4));
    const right = Math.min(img.width, x1 + Math.max(wT * 0.15, hOrig * 4));
    const top = Math.max(0, y0 - Math.max(hT * 1.3, hOrig * 30));   // hlavička zprávy (cíl, prestiž, typ)
    const bottom = Math.min(img.height, y1 + hOrig * 3);
    const w = right - left, h = bottom - top;
    const cilScale = Math.min(8, 32 / Math.max(1, hOrig), 4000 / w, 6000 / h);
    // má smysl jen když se písmo opravdu zvětší nebo výřez zahodí většinu obrázku
    if (cilScale < scale * 1.25 && w * h > img.width * img.height * 0.5) return null;
    const c = document.createElement('canvas');
    c.width = Math.round(w); c.height = Math.round(h);
    c.getContext('2d').drawImage(img, left, top, w, h, 0, 0, c.width, c.height);
    return { canvas: c, scale: Math.max(1, cilScale) };
  }

  /** Celé čtení jednoho obrázku: dva průchody, párování, cílené čtení čísel. */
  async function zpracuj(worker, img, report, scaleOverride) {
    // Na malém písmu vyšlo nejlíp: šedotónový obrázek + PSM 6 (blok textu). Prahovaný průchod
    // najde jiná pole, takže doplní, co chybí.
    const pre = preprocess(img, { prah: false, scale: scaleOverride });
    const sedy = pre.canvas;
    const canvas = sedy;
    const prvni = await pruchod(worker, sedy);
    if (prvni.rows.length < 5) return selhani('Na obrázku se nepodařilo najít tabulku.');
    const zoom = scaleOverride ? null : vyrezTabulky(img, prvni.pairs, prvni.hMed, pre.scale);
    let pairs = prvni.pairs;
    let rows = prvni.rows.slice();
    const maKlice = new Set(pairs.map(p => p.lab.key));
    const chybi = DULEZITE.filter(k => !maKlice.has(k));
    if (chybi.length) {
      report('Druhý průchod', 0);
      const druhy = await pruchod(worker, preprocess(img, { prah: true, scale: scaleOverride }).canvas);
      pairs = pairs.concat(druhy.pairs.filter(p => !maKlice.has(p.lab.key)));
      rows = rows.concat(druhy.rows);
    }
    if (pairs.length < 5) return Object.assign(selhani('Na obrázku jsem nenašel dost známých popisků.'), { zoom });

    // čísla znovu s whitelistem: po buňce a po řádku mřížky tabulky
    await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789 ,.%km2' });
    const pole = {};
    const ladeni = [];   // pro tests/ocr.html: co přečetl který způsob
    const rect = (x0, x1, y0, y1) => {
      const left = Math.max(0, Math.round(x0)), top = Math.max(0, Math.round(y0));
      return { left, top, width: Math.max(1, Math.min(canvas.width, Math.round(x1)) - left), height: Math.max(1, Math.min(canvas.height, Math.round(y1)) - top) };
    };
    const precti = async r => { const d = (await worker.recognize(canvas, { rectangle: r })).data; return { text: d.text.trim(), conf: d.confidence }; };
    const mrizka = mrizkaTabulky(pairs);
    const prvniPar = new Map();
    for (const p of pairs) if (!prvniPar.has(p.lab.key)) prvniPar.set(p.lab.key, p);

    for (const p of pairs) {
      if (p.lab.typ === 'text') { if (!(p.lab.key in pole)) pole[p.lab.key] = p.text; continue; }
      if (!DULEZITE.includes(p.lab.key) && !(p.lab.key in pole)) {   // pole mimo výpočet stačí z prvního průchodu
        const v0 = P.parseNumber(p.text);
        if (v0 != null) pole[p.lab.key] = v0;
      }
    }
    const klice = DULEZITE.filter(k => k !== 'vlada' && (prvniPar.has(k) || mrizka.has(k)));
    // celé sloupce hodnot podle mřížky naráz (šedý i černobílý obrázek) — osamělé nuly a usekané
    // číslice čte OCR v kontextu sloupce líp a dvě různé předlohy dají nezávislejší hlasy
    report('Čtu sloupce', 0);
    const sloupce = await ctiSloupce(worker, canvas, mrizka);
    const sloupceP = mrizka.size ? await ctiSloupce(worker, prahuj(canvas), mrizka) : new Map();
    await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789 ,.%km2' });
    const cteni = {};
    let i = 0;
    for (const key of klice) {
      report('Čtu čísla', i++ / klice.length);
      const lab = P.LABELS.find(l => l.key === key);
      const cist = t => cistCislo(t, lab.typ, key);
      let p = prvniPar.get(key);
      const g = mrizka.get(key);
      // hodnota, která neleží v řádku a sloupci mřížky, patří jinam (např. Rozloha z horní lišty hry)
      if (p && g && (Math.abs((p.cell.y0 + p.cell.y1) / 2 - g.y) > g.krok * 0.6 || p.cell.x1 < g.x0 || p.cell.x0 > g.x1 + g.krok)) p = null;
      const r = {
        prvni: p ? { text: p.text, conf: p.conf } : null,
        bunka: null,
        sloupec: sloupce.get(key) || null,
        sloupecP: sloupceP.get(key) || null,
      };
      if (p) {
        const h = p.cell.y1 - p.cell.y0, pad = h * 0.35;
        r.bunka = await precti(rect(p.cell.x0 - pad, p.cell.x1 + pad, p.cell.y0 - pad, p.cell.y1 + pad));
      }
      cteni[key] = Object.entries(r).filter(([, x]) => x).map(([z, x]) => ({ z, v: cist(x.text), conf: x.conf })).filter(c => c.v != null);
      ladeni.push({ key, ...Object.fromEntries(Object.entries(r).map(([z, x]) => [z, x ? `${x.text} (${Math.round(x.conf ?? 0)})` : null])) });
    }
    await worker.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '' });
    Object.assign(pole, odhlasuj(cteni));

    // řádky obou průchodů podle výšky: cílová země je ve zprávě nad odesílatelem
    const rowText = rows.filter(ws => ws.length).sort((a, b) => a[0].y0 - b[0].y0)
      .map(ws => ws.map(x => x.text).join(' ')).join('\n');
    return dokonci({
      pole, zrizeni: null,
      hlavicka: P.parseHlavicka(rowText),
      bonusy: P.parseBonusy(rowText),
      ocr: true,
      cteni,
      ladeni,
      ladeniText: rowText,
      zoom,
    });
  }

  /** Černobílá (Otsu) kopie plátna. */
  function prahuj(canvas) {
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height), px = d.data;
    const hist = new Uint32Array(256);
    for (let i = 0; i < px.length; i += 4) hist[px[i]]++;
    const t = otsu(hist, px.length / 4);
    for (let i = 0; i < px.length; i += 4) { const v = px[i] > t ? 255 : 0; px[i] = px[i + 1] = px[i + 2] = v; }
    ctx.putImageData(d, 0, 0);
    return c;
  }

  /** Hlasování o hodnotě pole z několika čtení. Hlas váží podle jistoty OCR (0,5 + conf/100), aby dvě
   * nejistá čtení téhož rozmazaného místa nepřehlasovala jedno jisté. Remíza: víc číslic (OCR spíš
   * ztrácí), pak dřívější čtení (celý obrázek, první průchod). */
  function hlasuj(cteni, max) {
    const vs = cteni.filter(c => c.v != null && (max == null || c.v <= max));
    if (!vs.length) return null;
    const vaha = new Map();
    for (const c of vs) vaha.set(c.v, (vaha.get(c.v) || 0) + 0.5 + Math.max(0, Math.min(100, c.conf ?? 50)) / 100);
    const cifry = x => String(Math.round(Math.abs(x) * 100)).length;
    const poradi = v => vs.findIndex(c => c.v === v);
    return [...vaha.keys()].sort((a, b) => vaha.get(b) - vaha.get(a) || cifry(b) - cifry(a) || poradi(a) - poradi(b))[0];
  }

  /** Hodnoty všech čtených polí; budova nemůže být větší než rozloha; nesedící součet zkusí opravit. */
  function odhlasuj(cteni) {
    const pole = {};
    if (cteni.rozloha) { const r = hlasuj(cteni.rozloha); if (r != null) pole.rozloha = r; }
    for (const [key, c] of Object.entries(cteni)) {
      if (key === 'rozloha') continue;
      const v = hlasuj(c, BUDOVY_KLICE.includes(key) ? pole.rozloha : null);
      if (v != null) pole[key] = v;
    }
    const maxR = Math.max(0, ...(cteni.rozloha || []).map(r => r.v));
    const kandidati = Object.fromEntries(Object.entries(cteni).map(([k, c]) =>
      [k, [...new Set(c.map(x => x.v).filter(v => !BUDOVY_KLICE.includes(k) || !maxR || v <= maxR))]]));
    opravPodleSouctu(pole, kandidati);
    dopocitejBudovu(pole);
    return pole;
  }

  /** Přečte celé sloupce hodnot (každou skupinu mřížky jedním voláním) a rozdělí slova do řádků podle y.
   * Vrací klíč → { text, conf }. */
  async function ctiSloupce(worker, canvas, mrizka) {
    const out = new Map();
    const skupiny = new Map();
    for (const [key, g] of mrizka) { if (!skupiny.has(g.sk)) skupiny.set(g.sk, []); skupiny.get(g.sk).push([key, g]); }
    if (!skupiny.size) return out;
    await worker.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '0123456789 ,.%km2' });
    for (const polozky of skupiny.values()) {
      const g0 = polozky[0][1];
      const ys = polozky.map(([, g]) => g.y);
      const top = Math.max(0, Math.round(Math.min(...ys) - g0.krok * 0.5));   // dál jsou čáry okraje tabulky
      const bottom = Math.min(canvas.height, Math.round(Math.max(...ys) + g0.krok * 0.5));
      const left = Math.max(0, Math.round(g0.x0)), right = Math.min(canvas.width, Math.round(g0.x1));
      if (right - left < 4 || bottom - top < 4) continue;
      // vlastní plátno s bílým okrajem: souřadnice slov jsou pak jednoznačně vůči výřezu
      const pad = Math.round(g0.krok);
      const c = document.createElement('canvas');
      c.width = right - left + 2 * pad; c.height = bottom - top + 2 * pad;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(canvas, left, top, right - left, bottom - top, pad, pad, right - left, bottom - top);
      const { data } = await worker.recognize(c, {}, { blocks: true, text: true });
      const radky = new Map();
      for (const b of (data.blocks || [])) for (const par of b.paragraphs) for (const l of par.lines) for (const w of l.words) {
        if (!w.text || !w.text.trim()) continue;
        const cy = (w.bbox.y0 + w.bbox.y1) / 2 - pad + top;
        let best = null;
        for (const [key, g] of polozky) {
          const d = Math.abs(g.y - cy);
          if (d < g.krok * 0.5 && (!best || d < best.d)) best = { key, d };
        }
        if (!best) continue;
        if (!radky.has(best.key)) radky.set(best.key, []);
        radky.get(best.key).push(w);
      }
      for (const [key, ws] of radky) {
        ws.sort((a, b) => a.bbox.x0 - b.bbox.x0);
        out.set(key, { text: ws.map(w => w.text.trim()).join(' '), conf: Math.min(...ws.map(w => w.confidence)) });
      }
    }
    return out;
  }

  /** Text z OCR → číslo pole; nesmyslné hodnoty zahodí. */
  function cistCislo(t, typ, key) {
    t = (t || '').trim();
    if (!t) return null;
    if (NULA.test(t)) return 0;
    if (typ !== 'pct') t = t.replace(/(\d)[.,](?=\d{3}\b)/g, '$1');   // tečka/čárka u celého čísla = tisíce
    let v = P.parseNumber(t);
    if (v == null || isNaN(v)) return null;
    if (typ === 'pct') {
      // hra ukazuje procenta se dvěma desetinnými místy; ztracená tečka: 12586 % = 125,86 %
      const cif = t.replace(/\D/g, '');
      if (!/[.,]/.test(t) && cif.length >= 4) v = +cif / 100;
      if (key === 'spokojenost' && !(v > 0 && v <= 250)) return null;
      if (key === 'pripravenost' && !(v > 0 && v <= 100)) return null;
    } else if (!Number.isInteger(v) || v < 0) return null;
    if (key === 'rozloha' && v <= 0) return null;
    return v;
  }

  /* Rozložení tabulky infiltrace: pořadí řádků ve sloupci (mezery = prázdné řádky). */
  const SKUPINY = [
    { vojaci: 0, tanky: 1, stihacky: 2, bunkry: 3, mechove: 4, spokojenost: 6, vlada: 8, rozloha: 9 },
    Object.fromEntries(['vesnice', 'mesta', 'obchodni_zony', 'farmy', 'laboratore', 'tovarny', 'kasarny', 'elektrarny',
      'zabavni_strediska', 'vojenske_zakladny', 'stavebni_firmy', 'nezastavene_uzemi', 'ruiny'].map((k, i) => [k, i])),
    Object.fromEntries(['rychlost_stavby', 'obchod', 'hustota_zalidneni', 'zemedelstvi', 'automatizace_tovaren', 'energetika',
      'sila_zbrani', 'cena_na_dom_trhu', 'vyvoj_raket', 'protiraketova_obrana', 'sila_rozvedky', 'vyzkum_vesmiru'].map((k, i) => [k, i])),
  ];

  /** Z nalezených popisků dopočítá řádek (y) a šířku sloupce hodnot pro každé pole skupiny.
   * Skupinu použije, jen když nalezené řádky leží na přímce y = a + b·pořadí (jiné obrazovky, např. Detaily,
   * mají jiné rozložení a test je vyřadí). */
  function mrizkaTabulky(pairs) {
    const out = new Map(), skupiny = [];
    for (const sk of SKUPINY) {
      const body = [];
      const videno = new Set();
      for (const p of pairs) {
        const idx = sk[p.lab.key];
        if (idx == null || videno.has(p.lab.key)) continue;
        videno.add(p.lab.key);
        body.push({ idx, y: (p.cell.y0 + p.cell.y1) / 2, p });
      }
      if (!body.length) continue;
      const hs = body.map(q => q.p.cell.y1 - q.p.cell.y0).sort((u, v) => u - v), h = hs[Math.floor(hs.length / 2)];
      const x1s = body.map(q => q.p.cell.x1).sort((u, v) => u - v), x1m = x1s[Math.floor(x1s.length / 2)];
      const sloupec = body.filter(q => Math.abs(q.p.cell.x1 - x1m) < h * 4);
      skupiny.push({ sk, body: sloupec, h });
    }
    // 1. skupiny s ≥ 3 řádky: přímka y = a + b·pořadí, nalezené řádky na ní musí ležet
    const kroky = [], sirky = [];
    for (const g of skupiny) {
      const body = g.body;
      if (body.length < 3) continue;
      const n = body.length, sx = body.reduce((s, b) => s + b.idx, 0), sy = body.reduce((s, b) => s + b.y, 0);
      const sxx = body.reduce((s, b) => s + b.idx * b.idx, 0), sxy = body.reduce((s, b) => s + b.idx * b.y, 0);
      const den = n * sxx - sx * sx;
      if (!den) continue;
      const b = (n * sxy - sx * sy) / den, a = (sy - b * sx) / n;
      if (!(b > 0) || body.some(q => Math.abs(a + b * q.idx - q.y) > b * 0.3)) continue;
      g.a = a; g.b = b;
      kroky.push(b);
      for (const q of body) sirky.push(q.p.cell.x1 - q.p.cell.x0);
    }
    // 2. skupiny s 1–2 řádky (sloupec technologií, kde OCR popisky nepozná): rozteč řádků z ostatních sloupců
    const krok = kroky.length ? kroky.sort((u, v) => u - v)[Math.floor(kroky.length / 2)] : null;
    const sirka = sirky.length ? Math.max(...sirky) * 1.05 : null;
    for (const g of skupiny) {
      if (g.b != null || !krok || !sirka || !g.body.length) continue;
      const a = g.body.reduce((s, q) => s + q.y - krok * q.idx, 0) / g.body.length;
      if (g.body.some(q => Math.abs(a + krok * q.idx - q.y) > krok * 0.3)) continue;
      g.a = a; g.b = krok; g.slaba = true;
    }
    for (const g of skupiny) {
      if (g.b == null) continue;
      const x1 = Math.max(...g.body.map(q => q.p.cell.x1)) + g.h * 0.3;
      const x0 = g.slaba ? Math.min(...g.body.map(q => q.p.cell.x0), x1 - sirka) : Math.min(...g.body.map(q => q.p.cell.x0)) - g.h * 1.2;
      for (const [key, idx] of Object.entries(g.sk)) out.set(key, { x0, x1, y: g.a + g.b * idx, krok: g.b, sk: g.sk });
    }
    return out;
  }

  /** Když součet budov nesedí na rozlohu, zkusí jiné přečtené varianty a vezme kombinaci, která sedí
   * (s co nejmenším počtem změn). */
  function opravPodleSouctu(pole, kandidati) {
    if (P.kontrolniSoucet(pole).ok !== false) return;
    const klice = [...BUDOVY_KLICE, 'rozloha'];
    if (klice.some(k => !(kandidati[k] || []).length && pole[k] == null)) return;
    const moznosti = klice.map(k => [...new Set([pole[k], ...(kandidati[k] || [])].filter(v => v != null))]);
    if (moznosti.reduce((s, m) => s * m.length, 1) > 50000) return;
    let best = null;
    const vyber = new Array(klice.length);
    (function proj(i, zmen) {
      if (best && zmen >= best.zmen) return;
      if (i === klice.length) {
        const soucet = vyber.slice(0, -1).reduce((s, v) => s + v, 0);
        if (soucet === vyber[vyber.length - 1]) best = { zmen, hodnoty: vyber.slice() };
        return;
      }
      moznosti[i].forEach((v, j) => { vyber[i] = v; proj(i + 1, zmen + (j > 0 ? 1 : 0)); });
    })(0, 0);
    if (best) klice.forEach((k, i) => { pole[k] = best.hodnoty[i]; });
  }

  /** Chybí-li přesně jedna budova a ostatní i rozloha jsou přečtené, dopočítá ji ze součtu (a poznačí to). */
  function dopocitejBudovu(pole) {
    const chybi = BUDOVY_KLICE.filter(k => pole[k] == null);
    if (chybi.length !== 1 || pole.rozloha == null) return;
    const zbytek = pole.rozloha - BUDOVY_KLICE.filter(k => k !== chybi[0]).reduce((s, k) => s + pole[k], 0);
    if (zbytek >= 0) { pole[chybi[0]] = zbytek; pole._dopocteno = chybi[0]; }
  }

  const BUDOVY_KLICE = ['vesnice', 'mesta', 'obchodni_zony', 'farmy', 'laboratore', 'tovarny', 'kasarny', 'elektrarny',
    'zabavni_strediska', 'vojenske_zakladny', 'stavebni_firmy', 'nezastavene_uzemi', 'ruiny'];

  const DULEZITE = ['vojaci', 'tanky', 'stihacky', 'bunkry', 'mechove', 'rozloha', 'spokojenost', 'vlada', 'sila_zbrani',
    'vesnice', 'mesta', 'obchodni_zony', 'farmy', 'laboratore', 'tovarny', 'kasarny', 'elektrarny', 'zabavni_strediska',
    'vojenske_zakladny', 'stavebni_firmy', 'nezastavene_uzemi', 'ruiny'];

  async function pruchod(worker, canvas) {
    await worker.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '', user_defined_dpi: '300' });
    const { data } = await worker.recognize(canvas, {}, { blocks: true, text: true });
    const words = [];
    for (const b of (data.blocks || [])) for (const par of b.paragraphs) for (const l of par.lines) for (const w of l.words) words.push(w);
    const { rows, hMed } = radky(words);
    return { rows, hMed, pairs: parujSlova(rows, hMed) };
  }

  function selhani(duvod) {
    return { pole: {}, zrizeni: null, hlavicka: {}, kontrola: { ok: null }, bonusy: {}, varovani: [duvod + ' Screenshot nejde spolehlivě přečíst — vlož infiltraci jako text (' + (typeof document !== 'undefined' && document.documentElement.classList.contains('v-aplikaci') ? 've hře Vybrat vše → Kopírovat, sem Vložit' : 'označit v hře, Ctrl+C, Ctrl+V') + ').'], nalezeno: 0, ocr: true, selhalo: true };
  }

  root.WGOcr = { prectiScreenshot, preprocess, radky, parujSlova };
})(typeof self !== 'undefined' ? self : this);
