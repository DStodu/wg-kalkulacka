// ==UserScript==
// @name         WG mobil
// @namespace    https://dstodu.github.io/wg-kalkulacka/
// @version      0.1.0
// @description  Mobilní vzhled pro Webgame a Gold Webgame: vysouvací menu, velká tlačítka, nic se nemusí zvětšovat. Jen mění zobrazení, nic sám nedělá a nic neodesílá.
// @match        *://webgame.cz/wg/*
// @match        *://*.webgame.cz/wg/*
// @run-at       document-start
// @grant        none
// @noframes
// @homepageURL  https://dstodu.github.io/wg-kalkulacka/mobil.html
// @updateURL    https://dstodu.github.io/wg-kalkulacka/mobil/wg-mobil.user.js
// @downloadURL  https://dstodu.github.io/wg-kalkulacka/mobil/wg-mobil.user.js
// ==/UserScript==

/*
 * Pravidla hry zakazují automatické skripty. Tenhle skript proto:
 *  - nic neklikne, neodešle ani neobnoví, nedělá žádné požadavky na server,
 *  - jen přidá styly, horní lištu a rozbalování menu klepnutím.
 * Existující prvky stránky se NIKDY nepřesouvají v DOM (jen CSS): přesun by
 * mohl odpojit políčka formuláře od jejich <form> a rozbít odesílání.
 */
(function () {
  'use strict';
  var KLIC = 'wgm-rezim';           // 'klasik' = vypnuto uživatelem
  var SIRKA = 820;                  // do této šířky okna platí mobilní vzhled
  var doc = document, html = doc.documentElement;

  function zapnuto() { try { return localStorage.getItem(KLIC) !== 'klasik'; } catch (e) { return true; } }
  var prepocet = function () {};
  function nastav(zap) {
    try { if (zap) localStorage.removeItem(KLIC); else localStorage.setItem(KLIC, 'klasik'); } catch (e) { /* soukromý režim */ }
    html.classList.toggle('wgm', zap);
    meta.content = zap ? VIEWPORT : VIEWPORT_KLASIK;
    if (!zap) doc.body && doc.body.classList.remove('wgm-open');
    prepocet();
  }

  // Bez viewportu telefon vykreslí stránku na šířku počítače a zmenší ji.
  // Na počítači meta viewport nic nemění.
  // Klasický vzhled: šířka jako bez skriptu (telefon stránku zmenší).
  var VIEWPORT = 'width=device-width, initial-scale=1', VIEWPORT_KLASIK = 'width=980';
  var meta = doc.createElement('meta');
  meta.name = 'viewport';
  meta.content = zapnuto() ? VIEWPORT : VIEWPORT_KLASIK;
  (doc.head || html).appendChild(meta);

  var M = '@media (max-width: ' + SIRKA + 'px)';
  var S = 'html.wgm.wgm-hra';      // jen stránky hry s levým menu
  var css = [
    // přidané prvky jsou mimo mobilní vzhled skryté (na počítači se nic nemění)
    '#wgm-bar, #wgm-zastena, #wgm-klasik, #wgm-mobil { display: none; }',
    M + ' {',
    // ---- základ ----
    S + ' body { font-size: 15px; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }',
    // nic nesmí stránku rozšířit do strany (např. skrytá nápověda #tipDiv na Pokrocích má 400 px)
    S + ', ' + S + ' body { overflow-x: clip; }',
    S + ' #tipDiv { max-width: calc(100vw - 8px); box-sizing: border-box; }',
    S + ' a { font-size: inherit; }',
    S + ' #page { margin-top: 0; padding-top: 54px; }',
    S + ' #content { padding: 0 4px 24px; margin: 0; }',
    S + ' .wgm-obsah { margin-top: 6px; overflow-x: auto; }',
    S + ' .wgm-obsah p, ' + S + ' .wgm-obsah li, ' + S + ' .wgm-obsah div.zprava { font-size: 14px; line-height: 1.4; }',
    S + ' .wgm-h1 { display: none; }',
    // ---- horní lišta ----
    S + ' #wgm-bar { display: flex; }',
    '#wgm-bar { display: none; position: fixed; top: 0; left: 0; right: 0; height: 54px; z-index: 10001; align-items: center; gap: 10px;',
    '  padding: 0 8px; padding-left: max(8px, env(safe-area-inset-left)); background: #1b1b1b; border-bottom: 1px solid #3a3a3a;',
    '  font: 15px/1.2 verdana, arial, sans-serif; color: #fff; box-sizing: border-box; }',
    '#wgm-bar button { flex: none; width: 46px; height: 42px; font-size: 22px; line-height: 1; color: #d5e396; background: #2a2a2a;',
    '  border: 1px solid #4a4a4a; border-radius: 8px; padding: 0; min-height: 0; }',
    '#wgm-bar .wgm-t { flex: 1; min-width: 0; font-weight: 700; color: #ff9933; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '#wgm-bar .wgm-k { flex: none; text-align: right; font-size: 12px; color: #aaa; line-height: 1.25; }',
    '#wgm-bar .wgm-k b { color: #ffe900; font-size: 14px; }',
    // ---- levé menu jako vysouvací panel ----
    S + ' #left_menu { top: 54px; left: 0; bottom: 0; height: auto; width: min(84vw, 320px); z-index: 10000; overflow-y: auto;',
    '  -webkit-overflow-scrolling: touch; overscroll-behavior: contain; background: #161616; transform: translateX(-102%);',
    '  transition: transform .18s ease-out; box-shadow: 6px 0 24px rgba(0,0,0,.7); }',
    S + ' body.wgm-open #left_menu { transform: none; }',
    S + ' #wgm-zastena { display: block; }',
    '#wgm-zastena { display: none; position: fixed; inset: 54px 0 0 0; z-index: 9999; background: rgba(0,0,0,.55); opacity: 0; pointer-events: none; transition: opacity .18s; }',
    'body.wgm-open #wgm-zastena { opacity: 1; pointer-events: auto; }',
    S + ' #left_menu .menu { border: 0; }',
    S + ' #left_menu ul li { text-align: left; padding: 0; }',
    S + ' #left_menu > ul > li { margin-bottom: 6px; }',
    S + ' #left_menu a { display: block; padding: 12px 16px; font-size: 16px; line-height: 1.25; }',
    S + ' #left_menu ul li ul li ul { background: #202020; padding: 2px 0 6px; }',
    S + ' #left_menu ul li ul li ul li a { font-size: 15px; line-height: 1.25; padding: 10px 16px 10px 30px; color: #b9b9b9; }',
    S + ' #left_menu li:not(.wgm-rozbal) > a:not([href]) + ul { display: none !important; }',
    S + ' #left_menu li.wgm-rozbal > a:not([href]) + ul { display: block !important; }',
    S + ' #left_menu a:not([href])::after { content: "\\25B8"; float: right; opacity: .55; }',
    S + ' #left_menu li.wgm-rozbal > a:not([href])::after { content: "\\25BE"; }',
    S + ' #left_menu a.wgm-zde { color: #ff9933; }',
    S + ' #left_menu #wgm-klasik { display: block; }',
    '#wgm-klasik { display: none; margin: 14px 16px 24px; padding: 10px; width: calc(100% - 32px); font-size: 14px; color: #ccc;',
    '  background: #2a2a2a; border: 1px solid #4a4a4a; border-radius: 8px; }',
    // ---- podmenu stránky: vodorovně posuvná tlačítka ----
    S + ' #uMenu ul { display: flex; gap: 6px; overflow-x: auto; padding: 8px 0 6px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }',
    S + ' #uMenu ul::-webkit-scrollbar { display: none; }',
    S + ' #uMenu ul li { float: none; flex: none; padding: 0; }',
    S + ' #uMenu ul li a { display: block; padding: 9px 13px; font-size: 14px; white-space: nowrap; border: 1px solid #4a4a4a; border-radius: 18px; background: #222; }',
    S + ' #uMenu ul li a.wgm-zde { border-color: #ff9933; color: #ff9933; }',
    // ---- stavová lišta: kompaktní mřížka ----
    S + ' #uLista, ' + S + ' #uLista > tbody { display: block; width: auto; border-width: 2px; }',
    S + ' #uLista > tbody > tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }',
    S + ' #uLista > tbody > tr > td { display: block; padding: 4px 2px; font-size: 11px; line-height: 1.3; }',
    S + ' #uLista td table, ' + S + ' #uLista td table td { font-size: 11px; }',
    // ---- obsah ----
    S + ' .wgm-obsah table { max-width: 100%; }',
    S + ' .wgm-obsah td, ' + S + ' .wgm-obsah th { font-size: 14px; padding: 5px 3px; }',
    S + ' .wgm-obsah table.wgm-rozvrh, ' + S + ' .wgm-obsah table.wgm-rozvrh > tbody, ' + S + ' .wgm-obsah table.wgm-rozvrh > tbody > tr,',
    S + ' .wgm-obsah table.wgm-rozvrh > tbody > tr > td { display: block; width: auto !important; }',
    S + ' .wgm-obsah table.wgm-rozvrh > tbody > tr > td { padding: 0 0 8px; }',
    S + ' .wgm-obsah table.wgm-pres { width: 100% !important; }',
    S + ' .wgm-obsah table.wgm-siroka { display: block; width: auto !important; overflow-x: auto; -webkit-overflow-scrolling: touch; }',
    S + ' .wgm-obsah table.wgm-siroka td, ' + S + ' .wgm-obsah table.wgm-siroka th { white-space: nowrap; }',
    S + ' .wgm-obsah table.wgm-zalom > tbody > tr, ' + S + ' .wgm-obsah table.wgm-zalom > tr { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; }',
    // karty: řádek tabulky jako blok, popisky ze záhlaví
    S + ' .wgm-obsah table.wgm-karty, ' + S + ' .wgm-obsah table.wgm-karty > * , ' + S + ' .wgm-obsah table.wgm-karty > * > tr,',
    S + ' .wgm-obsah table.wgm-karty > * > tr > * { display: block; width: auto !important; box-sizing: border-box; }',
    S + ' .wgm-obsah table.wgm-karty { background: transparent; border: 0; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-hlav > * { display: none; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-hlav > .wgm-k-titul { display: block; text-align: left; padding: 10px 4px 6px; font-size: 15px; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-sekce > * { text-align: center; padding: 8px 4px; }',
    // karta = mřížka se dvěma údaji vedle sebe; název a dlouhé údaje přes celou šířku
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 14px;',
    '  margin: 0 0 8px; padding: 4px 10px; border: 1px solid #3a3a3a; border-radius: 8px; background: #1d1d1d; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-nazev { order: -1; grid-column: 1 / -1; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-cely { grid-column: 1 / -1; }',
    // buňka: popisek vlevo (float), obsah vpravo; dlouhý obsah se zalomí pod popisek
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > * { padding: 5px 0; border: 0; background: transparent; text-align: right; white-space: normal; overflow: hidden; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > [data-wgm-l]::before { content: attr(data-wgm-l); float: left; margin-right: 10px; padding-top: 2px; text-align: left;',
    '  color: #9a9a9a; font-size: 13px; font-weight: normal; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-nazev { text-align: left; font-weight: 700; font-size: 15px;',
    '  padding: 6px 0; border-bottom: 1px solid #333; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > :empty { display: none; }',
    // formulář, který přetéká jen trochu: menší okraje a políčka
    S + ' .wgm-obsah table.wgm-tesna td, ' + S + ' .wgm-obsah table.wgm-tesna th { padding: 4px 2px; font-size: 13px; }',
    S + ' .wgm-obsah table.wgm-tesna td input[type=text], ' + S + ' .wgm-obsah table.wgm-tesna td input:not([type]) { width: 4.2em; padding: 4px; }',
    S + ' .wgm-obsah table.wgm-tesna input[type=submit], ' + S + ' .wgm-obsah table.wgm-tesna input[type=button] { padding: 6px; font-size: 14px; }',
    // záhlaví přes dva sloupce (Detaily: Obecné | Ekonomika | …) -> bloky pod sebou
    S + ' .wgm-obsah table.wgm-sloupce > tbody { display: grid; grid-template-columns: repeat(var(--wgm-k, 2), minmax(0, 1fr)); }',
    S + ' .wgm-obsah table.wgm-sloupce > tbody > tr { display: contents; }',
    S + ' .wgm-obsah table.wgm-sloupce > tbody > tr > th { grid-column: 1 / -1; }',
    S + ' .wgm-obsah table.wgm-pod, ' + S + ' .wgm-obsah table.wgm-pod > *, ' + S + ' .wgm-obsah table.wgm-pod > * > tr,',
    S + ' .wgm-obsah table.wgm-pod > * > tr > * { display: block; width: auto !important; text-align: left; }',
    S + ' .wgm-obsah table.wgm-pod input[type=text], ' + S + ' .wgm-obsah table.wgm-pod input:not([type]) { width: 100% !important; }',
    S + ' .wgm-obsah img { max-width: 100%; height: auto; }',
    // ---- formuláře: velké a bez zvětšování při psaní (iOS zvětšuje pod 16 px) ----
    S + ' input, ' + S + ' select, ' + S + ' textarea { font-size: 16px; }',
    S + ' input[type=text], ' + S + ' input[type=number], ' + S + ' input[type=password], ' + S + ' input:not([type]), ' + S + ' select {',
    '  min-height: 38px; padding: 4px 6px; box-sizing: border-box; max-width: 100%; }',
    S + ' .wgm-obsah td input[type=text], ' + S + ' .wgm-obsah td input:not([type]), ' + S + ' .wgm-obsah td input[type=number] { width: 5em; }',
    S + ' .wgm-obsah td select { width: auto; max-width: 44vw; }',
    S + ' textarea { width: 100% !important; box-sizing: border-box; }',
    S + ' input[type=submit], ' + S + ' input[type=button], ' + S + ' button { min-height: 42px; padding: 6px 10px; font-size: 15px; }',
    S + ' input[type=checkbox], ' + S + ' input[type=radio] { width: 22px; height: 22px; }',
    '}',
    // přepínač zpět na mobilní vzhled (jen na telefonu, když ho uživatel vypnul). Klasická stránka
    // je 980 px široká a telefon ji zmenší asi na třetinu, proto je tlačítko tak velké.
    'html.wgm-telefon.wgm-hra:not(.wgm) #wgm-mobil { display: block; position: fixed; right: 24px; bottom: 24px; z-index: 10001;',
    '  padding: 22px 32px; font: 700 34px verdana, sans-serif; color: #1b1b1b; background: #ff9933; border: 0; border-radius: 48px;',
    '  box-shadow: 0 4px 20px rgba(0,0,0,.6); }'
  ].join('\n');

  var styl = doc.createElement('style');
  styl.id = 'wgm-css';
  styl.textContent = css;
  (doc.head || html).appendChild(styl);
  if (zapnuto()) html.classList.add('wgm');
  // telefon podle šířky displeje (ne okna: v klasickém vzhledu je okno 980 px)
  if (window.screen && Math.min(screen.width, screen.height) <= SIRKA) html.classList.add('wgm-telefon');
  // stránky hry (s levým menu) poznáme hned z adresy, ať stránka neproblikne
  if (/\/wg\/(index\.php)?$/.test(location.pathname)) html.classList.add('wgm-hra');

  function text(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  // popisek ze záhlaví: innerText, ať <br> v záhlaví udělá mezeru („Produkce<br>příští kolo“)
  function popisek(el) { return (el.innerText || el.textContent).replace(/-\n\s*/g, '').replace(/\s+/g, ' ').trim(); }

  function priprav() {
    var menu = doc.getElementById('left_menu');
    // obsah stránky: většinou #icontent, některé stránky (např. Naše zprávy) ho nemají
    var obsah = doc.getElementById('icontent') || doc.querySelector('#content .container') || doc.getElementById('content');
    if (!menu || !obsah) { html.classList.remove('wgm-hra'); return; }
    obsah.classList.add('wgm-obsah');
    html.classList.add('wgm-hra');
    var body = doc.body;

    // horní lišta: menu, název stránky, kolo a odpočet
    var lista = doc.createElement('div');
    lista.id = 'wgm-bar';
    lista.innerHTML = '<button type="button" aria-label="Menu" aria-expanded="false">☰</button><span class="wgm-t"></span><span class="wgm-k"></span>';
    var tl = lista.querySelector('button');
    body.appendChild(lista);

    var zastena = doc.createElement('div');
    zastena.id = 'wgm-zastena';
    body.appendChild(zastena);

    function otevri(ano) {
      body.classList.toggle('wgm-open', ano);
      tl.setAttribute('aria-expanded', ano ? 'true' : 'false');
    }
    tl.addEventListener('click', function () { otevri(!body.classList.contains('wgm-open')); });
    zastena.addEventListener('click', function () { otevri(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') otevri(false); });

    // odpočet kola zrcadlíme z menu (jen čtení textu na stránce, žádný požadavek)
    var k = lista.querySelector('.wgm-k');
    var kolo = null;
    doc.querySelectorAll('#uLista td').forEach(function (td) { var m = /Kol:\s*(\d+)/.exec(text(td)); if (m) kolo = m[1]; });
    var odpocet = doc.getElementById('clock_remain') || doc.getElementById('menu_turn_countdown');
    function prepis() {
      k.textContent = '';
      if (kolo) { k.appendChild(doc.createTextNode('kolo ' + kolo)); k.appendChild(doc.createElement('br')); }
      if (odpocet) { var b = doc.createElement('b'); b.textContent = text(odpocet); k.appendChild(b); }
    }
    prepis();
    if (odpocet && window.MutationObserver) new MutationObserver(prepis).observe(odpocet, { childList: true, characterData: true, subtree: true });

    // skupiny menu rozbalit klepnutím; aktuální stránku zvýraznit a její skupinu rozbalit
    var zde = location.search.replace(/^\?/, '');
    var p = /(?:^|&)p=([^&]*)/.exec(zde), s = /(?:^|&)s=([^&]*)/.exec(zde);
    function jeZde(a) {
      var h = a.getAttribute('href') || '';
      if (!p || h.indexOf('index.php?') !== 0) return false;
      var hp = /[?&]p=([^&]*)/.exec(h), hs = /[?&]s=([^&]*)/.exec(h);
      return !!hp && hp[1] === p[1] && (!s || !hs || hs[1] === s[1]);
    }
    menu.querySelectorAll('a').forEach(function (a) {
      if (!a.hasAttribute('href')) {
        a.setAttribute('role', 'button');
        a.addEventListener('click', function (e) {
          if (!html.classList.contains('wgm') || !matchMedia('(max-width: ' + SIRKA + 'px)').matches) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          a.parentElement.classList.toggle('wgm-rozbal');
        }, true);
      } else if (jeZde(a)) {
        a.classList.add('wgm-zde');
        var li = a.closest('ul') && a.closest('ul').parentElement;
        if (li && li.tagName === 'LI') li.classList.add('wgm-rozbal');
      }
    });
    var aktivni = null;
    doc.querySelectorAll('#uMenu a').forEach(function (a) {
      if (!aktivni && jeZde(a)) { aktivni = a; a.classList.add('wgm-zde'); setTimeout(function () { a.scrollIntoView({ block: 'nearest', inline: 'center' }); }, 0); }
    });
    // název v liště: aktivní záložka podmenu, jinak první nadpis (ten se pak skryje)
    var h1 = obsah.querySelector('h1');
    if (!aktivni && h1) h1.classList.add('wgm-h1');
    lista.querySelector('.wgm-t').textContent = text(aktivni) || text(h1) || doc.title;

    // přepínání mobilní / klasický vzhled
    var klasik = doc.createElement('button');
    klasik.type = 'button';
    klasik.id = 'wgm-klasik';
    klasik.textContent = 'Klasický vzhled';
    klasik.addEventListener('click', function () { nastav(false); });
    menu.appendChild(klasik);
    var mobil = doc.createElement('button');
    mobil.type = 'button';
    mobil.id = 'wgm-mobil';
    mobil.textContent = 'Mobilní vzhled';
    mobil.addEventListener('click', function () { nastav(true); });
    body.appendChild(mobil);

    prepocet = function () { uprav(obsah); };
    prepocet();
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(prepocet, 150); });
  }

  // Široká tabulka se záhlavím -> karty: každý řádek samostatný blok,
  // buňky s popiskem ze záhlaví (data-wgm-l). Vrací false, když se nehodí.
  var KARTY_TRIDY = ['wgm-k-hlav', 'wgm-k-titul', 'wgm-k-sekce', 'wgm-k-radek', 'wgm-k-nazev', 'wgm-k-cely'];
  function uklidKarty(t) {
    KARTY_TRIDY.forEach(function (c) {
      t.querySelectorAll('.' + c).forEach(function (el) { el.classList.remove(c); });
    });
  }
  // Popisky sloupců ze záhlaví. Záhlaví přes víc sloupců typu
  // „Aktivní<br>Útok/Obrana/Dotace“ (colspan 3) dá každému sloupci vlastní popisek.
  function popiskySloupcu(b) {
    var out = [], rozdelene = false;
    for (var j = 0; j < b.length; j++) {
      var n = b[j].colSpan;
      var radky = (b[j].innerText || b[j].textContent).split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      var casti = radky.length ? radky[radky.length - 1].split('/') : [];
      if (n > 1 && casti.length === n) {
        var pred = radky.slice(0, -1).join(' ');
        casti.forEach(function (x) { out.push((pred ? pred + ' ' : '') + x.trim().toLowerCase()); });
        if (j === 0) rozdelene = true;
      } else {
        for (var c = 0; c < n; c++) out.push(c === 0 ? popisek(b[j]) : '');
      }
    }
    out.rozdelene = rozdelene;
    return out;
  }
  // název karty: první buňka s textem (aspoň 3 znaky) a bez políček formuláře
  function nazevBunky(b) {
    for (var j = 0; j < b.length && j < 4; j++) {
      if (text(b[j]).length >= 3 && !b[j].querySelector('input, select, textarea')) return j;
    }
    return -1;
  }
  function karty(t) {
    var hlav = null, dat = 0, c;
    var radky = t.rows;
    for (var i = 0; i < radky.length; i++) {
      var r = radky[i], b = r.cells;
      var jenTh = b.length > 1;
      for (var j = 0; j < b.length; j++) if (b[j].tagName !== 'TH') { jenTh = false; break; }
      if (jenTh) {
        hlav = popiskySloupcu(b);
        r.classList.add('wgm-k-hlav');
        if (!hlav.rozdelene && hlav[0].length >= 3) b[0].classList.add('wgm-k-titul');
        continue;
      }
      if (!hlav || b.length === 1) { r.classList.add('wgm-k-sekce'); continue; }
      r.classList.add('wgm-k-radek');
      dat++;
      var nazev = nazevBunky(b);
      for (j = 0, c = 0; j < b.length; c += b[j].colSpan, j++) {
        if (j === nazev) b[j].classList.add('wgm-k-nazev');
        else {
          if (hlav[c]) b[j].setAttribute('data-wgm-l', hlav[c]);
          if (text(b[j]).length + (hlav[c] || '').length > 28) b[j].classList.add('wgm-k-cely');
        }
      }
    }
    if (dat < 2) { uklidKarty(t); return false; }
    return true;
  }

  // Dva řádky: záhlaví se skupinami přes víc sloupců a pod nimi data (Detaily).
  // Pořadí v mřížce přes CSS order: skupina, pod ní její buňky.
  function sloupce(t) {
    var r = t.rows;
    if (r.length !== 2 || t.tBodies.length !== 1) return false;
    var h = r[0].cells, d = r[1].cells, k = 0, celkem = 0, i, j;
    for (i = 0; i < h.length; i++) {
      if (h[i].tagName !== 'TH' || h[i].colSpan < 2) return false;
      k = Math.max(k, h[i].colSpan); celkem += h[i].colSpan;
    }
    if (celkem !== d.length || h.length < 2) return false;
    for (i = 0, j = 0; i < h.length; i++) {
      h[i].style.order = i * 100;
      for (var c = 0; c < h[i].colSpan; c++, j++) d[j].style.order = i * 100 + 1 + c;
    }
    t.style.setProperty('--wgm-k', k);
    return true;
  }
  function uklidSloupce(t) {
    if (!t.classList.contains('wgm-sloupce')) return;
    for (var i = 0; i < t.rows.length; i++) for (var j = 0; j < t.rows[i].cells.length; j++) t.rows[i].cells[j].style.removeProperty('order');
    t.style.removeProperty('--wgm-k');
  }
  // formulář v tabulce (popisek | políčko), který se nevejde -> buňky pod sebe
  function formular(t) {
    if (!t.querySelector('input, select, textarea')) return false;
    for (var i = 0; i < t.rows.length; i++) if (t.rows[i].cells.length > 3) return false;
    return true;
  }

  // Tabulky v obsahu: rozvrh (tabulka s tabulkami vedle sebe) dát pod sebe,
  // široké datové tabulky převést na karty, jinak posouvat vodorovně.
  // Jen třídy a atributy, nic se nepřesouvá.
  function uprav(obsah) {
    var tabulky = obsah.querySelectorAll('table');
    tabulky.forEach(function (t) {
      uklidSloupce(t);
      t.classList.remove('wgm-rozvrh', 'wgm-siroka', 'wgm-pres', 'wgm-zalom', 'wgm-karty', 'wgm-pod', 'wgm-tesna', 'wgm-sloupce');
      uklidKarty(t);
    });
    if (!html.classList.contains('wgm') || !matchMedia('(max-width: ' + SIRKA + 'px)').matches) return;
    var sirka = obsah.clientWidth;
    tabulky.forEach(function (t) {
      var radky = t.tBodies.length ? t.tBodies[0].rows : t.rows;
      var vnorene = false;
      for (var i = 0; i < radky.length && !vnorene; i++) {
        var bunky = radky[i].cells;
        var sTab = 0;
        for (var j = 0; j < bunky.length; j++) if (bunky[j].querySelector('table')) sTab++;
        if (sTab >= 2 || (sTab === 1 && bunky.length >= 2 && t.offsetWidth > sirka)) vnorene = true;
      }
      if (vnorene) t.classList.add('wgm-rozvrh');
    });
    tabulky.forEach(function (t) {
      if (t.classList.contains('wgm-rozvrh')) return;
      if (t.getAttribute('width') || t.style.width) t.classList.add('wgm-pres');
    });
    tabulky.forEach(function (t) {
      if (t.classList.contains('wgm-rozvrh') || t.querySelector('table')) return;
      if (t.scrollWidth <= t.parentElement.clientWidth + 2) return;
      // jeden řádek tlačítek/odkazů (např. 1–10 kol kolonizace) zalomit, jinak posouvat
      if (t.rows.length === 1 && t.rows[0].cells.length >= 5) t.classList.add('wgm-zalom');
      else if (sloupce(t)) t.classList.add('wgm-sloupce');
      else if (karty(t)) t.classList.add('wgm-karty');
      else if (formular(t)) {
        t.classList.add('wgm-tesna');
        if (t.scrollWidth > t.parentElement.clientWidth + 2) { t.classList.remove('wgm-tesna'); t.classList.add('wgm-pod'); }
      } else t.classList.add('wgm-siroka');
    });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', priprav);
  else priprav();
})();
