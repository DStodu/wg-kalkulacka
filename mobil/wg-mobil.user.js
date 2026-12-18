// ==UserScript==
// @name         WG mobil
// @namespace    https://dstodu.github.io/wg-kalkulacka/
// @version      0.4.0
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
  var KLIC_MAX = 'wgm-max-kol';     // největší počet kol ke hraní (přečtený z Pracovny)
  var KLIC_POSLEDNI = 'wgm-posledni'; // naposledy otevřené stránky z menu (jen adresy)
  var SIRKA = 820;                  // do této šířky okna platí mobilní vzhled
  var doc = document, html = doc.documentElement;
  // V Android aplikaci WG kalkulačka: odkazy na vestavěnou kalkulačku a nastavení aplikace (jinak null)
  var APP = (typeof window !== 'undefined' && window.WGM_APP) || null;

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
  var O = S + ' .wgm-obsah';
  // původní stránky v novém vzhledu (jen tam, kde nová obrazovka není nebo je vypnutá)
  var T = S + '.wgm-nz-styl:not(.wgm-nz-zap) .wgm-obsah';
  var css = [
    // přidané prvky jsou mimo mobilní vzhled skryté (na počítači se nic nemění)
    '#wgm-bar, #wgm-zastena, #wgm-nav, #wgm-dole, #wgm-stav, #wgm-mobil { display: none; }',
    '#wgm-cipy, #wgm-stz, #wgm-soucet { display: none; }',
    '#wgm-nz, #wgm-nz-prep, #wgm-nz-konec { display: none; }',
    'tr.wgm-sz-tr { display: none; }',
    'tr.wgm-psani-tl, .wgm-max { display: none; }',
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
    // nadpis, ve kterém je tlačítko Spočítat (rozšíření ho vkládá do „Zpráva tajné služby“): jen zmizí text,
    // tlačítko zůstane vykreslené a v mobilním vzhledu plave nad spodní lištou
    S + ' .wgm-h1:has(button[title^="WG bojová kalkulačka"]) { display: block; height: 0; margin: 0; padding: 0; border: 0; overflow: visible; font-size: 0; line-height: 0; }',
    S + ' .wgm-h1 button[title^="WG bojová kalkulačka"] { position: fixed; right: 14px; bottom: calc(74px + env(safe-area-inset-bottom)); z-index: 10003; margin: 0; padding: 13px 22px; font: bold 16px verdana, arial, sans-serif; border-radius: 26px; }',
    // přidané prvky se nekopírují s textem stránky („Vybrat vše“ → Kopírovat), ať se do zprávy nedostanou dlaždice surovin
    '#wgm-bar, #wgm-stav, #wgm-nav, #wgm-dole, #wgm-mobil, #wgm-zastena, #wgm-cipy, #wgm-stz, #wgm-soucet { -webkit-user-select: none; user-select: none; }',
    // ---- horní lišta ----
    S + ' #wgm-bar { display: flex; }',
    '#wgm-bar { display: none; position: fixed; top: 0; left: 0; right: 0; height: 54px; z-index: 10001; align-items: center; gap: 10px;',
    '  padding: 0 8px; padding-left: max(8px, env(safe-area-inset-left)); background: #1b1b1b; border-bottom: 1px solid #3a3a3a;',
    '  font: 15px/1.2 verdana, arial, sans-serif; color: #fff; box-sizing: border-box; }',
    '#wgm-bar button { flex: none; width: 46px; height: 42px; font-size: 22px; line-height: 1; color: #d5e396; background: #2a2a2a;',
    '  border: 1px solid #4a4a4a; border-radius: 8px; padding: 0; min-height: 0; }',
    '#wgm-bar .wgm-t { flex: 1; min-width: 0; align-self: center; padding: 13px 0; line-height: 1.2; font-weight: 700; color: #ff9933; text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '#wgm-bar .wgm-k { flex: none; text-align: right; font-size: 13px; color: #aaa; line-height: 1.25; }',
    '#wgm-bar .wgm-k b { color: #ffe900; font-size: 15px; }',
    '#wgm-bar .wgm-k b.wgm-plna { color: #ff9933; }',
    '#wgm-bar .wgm-k .wgm-k-o { font-size: 12px; }',
    // tečka u menu, když je ve hře něco nového (odznak u položky menu)
    '#wgm-bar button { position: relative; }',
    '#wgm-bar button.wgm-tecka::after, #wgm-dole button.wgm-tecka::after { content: ""; position: absolute; top: 5px; right: 5px; width: 8px; height: 8px; border-radius: 50%; background: #7cc7ff; }',
    '#wgm-dole button.wgm-tecka::after { right: calc(50% - 20px); }',
    // ---- původní levé menu se skryje, místo něj vlastní panel (#wgm-nav) a spodní lišta (#wgm-dole) ----
    S + ' #left_menu { display: none !important; }',
    S + ' #content { padding-bottom: calc(84px + env(safe-area-inset-bottom)); }',
    S + ' #wgm-zastena { display: block; }',
    '#wgm-zastena { display: none; position: fixed; inset: 54px 0 0 0; z-index: 9999; background: rgba(0,0,0,.55); opacity: 0; pointer-events: none; transition: opacity .18s; }',
    'body.wgm-open #wgm-zastena { opacity: 1; pointer-events: auto; }',
    S + ' #wgm-nav { display: block; }',
    '#wgm-nav { display: none; position: fixed; top: 54px; left: 0; bottom: 0; width: min(88vw, 360px); z-index: 10000; overflow-y: auto;',
    '  -webkit-overflow-scrolling: touch; overscroll-behavior: contain; background: #151515; border-right: 1px solid #333;',
    '  transform: translateX(-102%); transition: transform .18s ease-out; box-shadow: 6px 0 24px rgba(0,0,0,.7);',
    '  font: 15px/1.25 verdana, arial, sans-serif; padding-bottom: calc(72px + env(safe-area-inset-bottom)); box-sizing: border-box; }',
    'body.wgm-open #wgm-nav { transform: none; }',
    '#wgm-nav .wgm-skryt { display: none !important; }',
    '#wgm-nav .wgm-n-hledat { position: sticky; top: 0; z-index: 1; padding: 10px 12px; background: #151515; border-bottom: 1px solid #2a2a2a; }',
    '#wgm-nav .wgm-n-hledat input { width: 100%; box-sizing: border-box; min-height: 44px; padding: 8px 12px; font-size: 16px; color: #eee;',
    '  background: #222; border: 1px solid #444; border-radius: 10px; }',
    '#wgm-nav .wgm-n-info { display: none; position: sticky; top: 65px; z-index: 1; align-items: center; gap: 10px; padding: 8px 12px 8px 14px; font-size: 13px; color: #ffcc33; background: #262010; border-bottom: 1px solid #3a3320; }',
    '#wgm-nav .wgm-n-info .wgm-n-it { flex: 1; min-width: 0; }',
    '#wgm-nav .wgm-n-info button { flex: none; min-height: 44px; padding: 6px 16px; font: 700 15px verdana, arial, sans-serif; color: #1b1b1b; background: #ff9933; border: 0; border-radius: 8px; }',
    '#wgm-nav.wgm-upravy .wgm-n-info { display: flex; }',
    '#wgm-nav .wgm-n-posl { padding: 8px 12px 10px; border-bottom: 1px solid #222; }',
    '#wgm-nav .wgm-n-posl:empty, #wgm-nav.wgm-hleda .wgm-n-posl, #wgm-nav.wgm-upravy .wgm-n-posl { display: none; }',
    '#wgm-nav .wgm-n-posl .wgm-n-pl { margin-bottom: 6px; font-size: 12px; color: #999; }',
    '#wgm-nav .wgm-n-posl .wgm-n-pol { display: grid; padding: 0; background: none; border: 0; }',
    '#wgm-nav .wgm-n-zeme { display: flex; align-items: center; gap: 8px; padding: 10px 14px; color: #999; font-size: 13px; border-bottom: 1px solid #222; }',
    '#wgm-nav .wgm-n-zeme:empty, #wgm-nav.wgm-hleda .wgm-n-zeme, #wgm-nav.wgm-upravy .wgm-n-zeme { display: none; }',
    '#wgm-nav .wgm-n-zeme a, #wgm-nav .wgm-n-zeme b { min-width: 44px; padding: 9px 0; text-align: center; border: 1px solid #444; border-radius: 8px;',
    '  font-size: 15px; color: #d5e396; text-decoration: none; }',
    '#wgm-nav .wgm-n-zeme b { color: #1b1b1b; background: #8fd16a; border-color: #8fd16a; }',
    '#wgm-nav .wgm-n-blok + .wgm-n-blok { border-top: 8px solid #0c0c0c; }',
    '#wgm-nav .wgm-n-radek { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 50px; margin: 0; padding: 0 14px; box-sizing: border-box;',
    '  font: inherit; font-size: 16px; color: #e6e6e6; text-align: left; background: none; border: 0; border-bottom: 1px solid #222; border-radius: 0; text-decoration: none; }',
    '#wgm-nav .wgm-n-ikona, #wgm-dole .wgm-n-ikona { width: 26px; flex: none; text-align: center; font-size: 19px; line-height: 1; }',
    '#wgm-nav .wgm-n-text { flex: 1; min-width: 0; }',
    '#wgm-nav .wgm-n-znacka { flex: none; padding: 2px 8px; border-radius: 10px; background: #2d3540; color: #7cc7ff; font-size: 12px; }',
    '#wgm-nav button.wgm-n-radek::after { content: "\\25B8"; color: #777; }',
    '#wgm-nav .wgm-otevrena > button.wgm-n-radek::after, #wgm-nav.wgm-hleda button.wgm-n-radek::after { content: "\\25BE"; }',
    '#wgm-nav .wgm-zde > button.wgm-n-radek, #wgm-nav a.wgm-n-radek.wgm-zde { color: #ff9933; }',
    '#wgm-nav .wgm-n-pol { display: none; grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px 12px 12px 50px; background: #1a1a1a; border-bottom: 1px solid #222; }',
    '#wgm-nav .wgm-otevrena > .wgm-n-pol, #wgm-nav.wgm-hleda .wgm-n-pol, #wgm-nav.wgm-upravy .wgm-n-pol { display: grid; }',
    '#wgm-nav .wgm-n-pol a { display: flex; align-items: center; min-height: 44px; padding: 6px 10px; box-sizing: border-box; font-size: 14px; color: #d5e396;',
    '  background: #262626; border: 1px solid #343434; border-radius: 8px; text-decoration: none; overflow-wrap: anywhere; }',
    '#wgm-nav .wgm-n-pol a.wgm-zde { color: #ff9933; border-color: #ff9933; }',
    '#wgm-nav.wgm-upravy a[data-wgm-h] { position: relative; padding-right: 22px; }',
    '#wgm-nav.wgm-upravy a[data-wgm-h]::after { content: "\\2606"; position: absolute; right: 6px; top: 50%; transform: translateY(-50%); color: #888; font-size: 16px; }',
    '#wgm-nav.wgm-upravy a[data-wgm-h].wgm-pin::after { content: "\\2605"; color: #ffcc33; }',
    '#wgm-nav .wgm-n-pata { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 14px 12px; border-top: 8px solid #0c0c0c; }',
    '#wgm-nav .wgm-n-pata button, #wgm-nav .wgm-n-pata a { display: block; box-sizing: border-box; text-align: center; text-decoration: none; width: 100%; min-height: 44px; margin: 0; padding: 6px; font: 14px verdana, arial, sans-serif; color: #ccc;',
    '  background: #2a2a2a; border: 1px solid #4a4a4a; border-radius: 8px; }',
    '#wgm-nav .wgm-n-pata a.wgm-n-odhl { grid-column: 1 / -1; margin-top: 8px; color: #ff6b6b; border-color: #5a3a3a; }',
    // spodní lišta: oblíbené stránky (volí si hráč) a menu, na dosah palce
    S + ' #wgm-dole { display: flex; }',
    '#wgm-dole { display: none; position: fixed; left: 0; right: 0; bottom: 0; z-index: 10002; min-height: calc(60px + env(safe-area-inset-bottom));',
    '  padding-bottom: env(safe-area-inset-bottom); box-sizing: border-box; background: #1b1b1b; border-top: 1px solid #3a3a3a;',
    '  font: 12px/1.15 verdana, arial, sans-serif; }',
    '#wgm-dole a, #wgm-dole button { position: relative; flex: 1 1 auto; min-width: min-content; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;',
    '  margin: 0; padding: 4px 2px; color: #bbb; background: none; border: 0; border-radius: 0; text-decoration: none; font: inherit; min-height: 0; }',
    // při větším písmu se popisek raději zalomí (dvě řádky), než by se zkrátil
    '#wgm-dole .wgm-d-t { max-width: 100%; text-align: center; line-height: 1.1; overflow-wrap: break-word; }',
    '#wgm-dole .wgm-zde { color: #ff9933; }',
    '#wgm-dole .wgm-d-znacka { position: absolute; top: 2px; left: calc(50% + 6px); min-width: 16px; padding: 0 4px; box-sizing: border-box; border-radius: 8px; background: #2d3540; color: #7cc7ff; font-size: 12px; line-height: 16px; text-align: center; }',
    // přehled surovin místo stavové tabulky (hodnoty opsané z #uLista)
    S + '.wgm-ma-stav #uLista { display: none; }',
    S + ' #wgm-stav { display: grid; }',
    '#wgm-stav { display: none; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin: 2px 0 8px; font-family: verdana, arial, sans-serif; text-align: left; cursor: pointer; }',
    '#wgm-stav > div { min-width: 0; padding: 5px 5px; background: #1d1d1d; border: 1px solid #333; border-radius: 8px; }',
    '#wgm-stav .wgm-s-l { font-size: 12px; color: #999; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '#wgm-stav .wgm-s-j { display: none; color: #777; }',
    '#wgm-stav.wgm-s-vse .wgm-s-j { display: inline; }',
    '#wgm-stav .wgm-s-v { font-size: 14px; font-weight: 700; color: #eee; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '#wgm-stav .wgm-s-z { display: none; font-size: 12px; color: #aaa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    // klepnutí na přehled ukáže i změnu za kolo (2 sloupce)
    '#wgm-stav > div:last-child .wgm-s-l::after { content: " \\25BE"; }',
    '#wgm-stav.wgm-s-vse { grid-template-columns: 1fr 1fr; gap: 6px; }',
    '#wgm-stav.wgm-s-vse .wgm-s-z { display: block; }',
    '#wgm-stav.wgm-s-vse .wgm-s-v { font-size: 15px; }',
    '#wgm-stav.wgm-s-vse > div:last-child .wgm-s-l::after { content: " \\25B4"; }',
    '#wgm-stav .plus { color: #55dd55; } #wgm-stav .minus { color: #ff5555; }',
    // ---- podmenu stránky: vodorovně posuvná tlačítka ----
    S + ' #uMenu ul { display: flex; gap: 6px; overflow-x: auto; padding: 8px 0 6px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }',
    S + ' #uMenu ul::-webkit-scrollbar { display: none; }',
    S + ' #uMenu ul li { float: none; flex: none; padding: 0; }',
    S + ' #uMenu ul li a { display: block; padding: 9px 13px; font-size: 14px; white-space: nowrap; border: 1px solid #4a4a4a; border-radius: 18px; background: #222; }',
    S + ' #uMenu ul li a.wgm-zde { border-color: #ff9933; color: #ff9933; }',
    // prázdné záložky (hra má v HTML prázdné odkazy) nemají být vidět
    S + ' #uMenu a.wgm-prazdny, ' + S + ' #uMenu ul li:not(:has(a:not(.wgm-prazdny))) { display: none; }',
    // řádek čipů (skok na sekci / stav pokroku) pod záložkami
    S + ' #wgm-cipy { display: flex; gap: 6px; overflow-x: auto; margin: 0 0 8px; padding: 2px 0; scrollbar-width: none; font-family: verdana, arial, sans-serif; }',
    S + ' #wgm-cipy::-webkit-scrollbar { display: none; }',
    S + ' #wgm-cipy button { flex: none; min-height: 40px; padding: 6px 14px; font-size: 14px; white-space: nowrap; color: #d5e396; background: #222; border: 1px solid #4a4a4a; border-radius: 20px; }',
    S + ' .wgm-cil { scroll-margin-top: 64px; }',
    // karta „Stav země“ na Pracovně
    S + ' #wgm-stz { display: block; margin: 0 0 8px; padding: 2px 12px 4px; background: #1d1d1d; border: 1px solid #333; border-radius: 8px; font-family: verdana, arial, sans-serif; text-align: left; }',
    S + ' #wgm-stz .wgm-stz-h { padding: 8px 0 4px; font-size: 14px; font-weight: 700; color: #ff9933; }',
    S + ' #wgm-stz .wgm-stz-r { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 7px 0; border-top: 1px solid #2c2c2c; font-size: 14px; line-height: 1.3; }',
    S + ' #wgm-stz .wgm-stz-l { color: #bdbdbd; }',
    S + ' #wgm-stz .wgm-stz-v { text-align: right; font-weight: 700; color: #eee; }',
    // plovoucí součet procent (Výzkum, Továrny)
    S + ' #wgm-soucet { display: flex; }',
    S + ' #wgm-soucet[hidden] { display: none; }',
    S + '.wgm-ma-soucet #content { padding-bottom: calc(150px + env(safe-area-inset-bottom)); }',
    '#wgm-soucet { position: fixed; left: 8px; right: 8px; bottom: calc(68px + env(safe-area-inset-bottom)); z-index: 9998; align-items: center; justify-content: space-between; gap: 10px;',
    '  padding: 6px 8px 6px 14px; box-sizing: border-box; background: #1b1b1b; border: 1px solid #4a4a4a; border-radius: 12px; box-shadow: 0 2px 14px rgba(0,0,0,.6);',
    '  font: 15px verdana, arial, sans-serif; color: #eee; }',
    '#wgm-soucet b { font-size: 17px; }',
    '#wgm-soucet.wgm-ok b { color: #55dd55; }',
    '#wgm-soucet.wgm-moc b { color: #ff5555; }',
    '#wgm-soucet.wgm-malo b { color: #ff9933; }',
    '#wgm-soucet button { flex: none; min-height: 44px; padding: 6px 14px; font: 700 14px verdana, arial, sans-serif; color: #d5e396; background: #2a2a2a; border: 1px solid #4a4a4a; border-radius: 8px; }',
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
    S + ' .wgm-obsah table.wgm-rozvrh > tbody > tr > td:empty { display: none; }',
    // pevná výška z hry (např. Pracovna: height 230px) by poskládaný obsah ořízla
    S + ' .wgm-obsah table.wgm-rozvrh, ' + S + ' .wgm-obsah table.wgm-karty, ' + S + ' .wgm-obsah table.wgm-pod, ' + S + ' .wgm-obsah table.wgm-siroka { height: auto !important; }',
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
    // karta: název nahoře, pod ním řádky „popisek … hodnota“ (sloupec, ať se nic nezalamuje)
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek { display: flex; flex-flow: row wrap;',
    '  margin: 0 0 8px; padding: 2px 12px; border: 1px solid #3a3a3a; border-radius: 8px; background: #1d1d1d; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-nazev { order: -1; }',
    // buňka: popisek vlevo (float), hodnota vpravo; dlouhý obsah pod popiskem
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > * { padding: 7px 0; border: 0; border-top: 1px solid #2b2b2b; background: transparent;',
    '  text-align: right; white-space: normal; overflow: hidden; flex: 1 1 100%; box-sizing: border-box; }',
    // akce bez popisku (Zobrazit, zaškrtávátko) vedle sebe vpravo
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-akce { flex: 0 0 auto; margin-left: 16px; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-akce:not(.wgm-k-akce + .wgm-k-akce) { margin-left: auto; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > [data-wgm-l]::before { content: attr(data-wgm-l); float: left; margin-right: 12px; padding-top: 1px; text-align: left;',
    '  color: #9a9a9a; font-size: 13px; font-weight: normal; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-cely { text-align: left; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-cely::before { float: none; display: block; margin: 0 0 3px; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-nazev { text-align: left; font-weight: 700; font-size: 15px; padding: 8px 0 7px; border-top: 0; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > :empty { display: none; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek > .wgm-k-pul { flex: 1 1 calc(50% - 8px); min-width: 0; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-k-radek:has(> .wgm-k-pul) { column-gap: 16px; }',
    // Pokroky: Vynaleznout jako tlačítko; „Máme“ a „Nejsou splněny podmínky“ sbalené na řádek
    S + ' .wgm-obsah tr.wgm-k-radek a[href*="&pokrok="] { display: inline-block; box-sizing: border-box; min-height: 44px; margin: 4px 0; padding: 10px 18px; border: 1px solid #ff9933; border-radius: 22px; color: #ff9933; font-weight: 700; text-decoration: none; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-pk-zb:not(.wgm-pk-o) > :not(.wgm-k-nazev) { display: none; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-pk-zb { cursor: pointer; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-pk-zb > .wgm-k-nazev { padding: 12px 0; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-pk-zb > .wgm-k-nazev p { display: inline-block; margin: 0 8px 0 0; font-size: 12px; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-pk-zb > .wgm-k-nazev::after { content: "\\25BE"; float: right; color: #888; }',
    S + ' .wgm-obsah table.wgm-karty tr.wgm-pk-zb.wgm-pk-o > .wgm-k-nazev::after { content: "\\25B4"; }',
    S + ' .wgm-obsah tr.wgm-pk-vyn, ' + S + ' .wgm-obsah tr.wgm-pk-chybi, ' + S + ' .wgm-obsah tr.wgm-pk-mame, ' + S + ' .wgm-obsah tr.wgm-pk-nespl { scroll-margin-top: 64px; }',
    S + ' .wgm-obsah img.tbl_sim_pokroky:not(.wgm-rozbaleny) { display: none; }',
    // Dotace: celý řádek se dá trefit, vybraný je zvýrazněný
    S + ' .wgm-obsah table:has(input[name=typdotaci]) { width: 100% !important; }',
    S + ' .wgm-obsah table:has(input[name=typdotaci]) td { height: 48px; padding-top: 0; padding-bottom: 0; }',
    S + ' .wgm-obsah table:has(input[name=typdotaci]) tr { cursor: pointer; }',
    S + ' .wgm-obsah table:has(input[name=typdotaci]) tr:has(input:checked) > td { background: #2b2112; border-top: 1px solid #ff9933; border-bottom: 1px solid #ff9933; }',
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
    S + ' .wgm-obsah img { max-width: 100%; }',
    S + ' .wgm-obsah img:not([height]) { height: auto; }',
    // texty: malé písmo větší, dlouhé texty čitelněji, návody sbalené, řádky odkazů jako tlačítka
    S + ' .wgm-obsah .wgm-min { font-size: 12px !important; }',
    S + ' .wgm-obsah .wgm-cislo { white-space: nowrap; }',
    S + ' .wgm-obsah .wgm-vysledek { font-size: 14px !important; font-weight: 700; }',
    S + ' .wgm-obsah .wgm-cti { font-size: 15px !important; line-height: 1.45 !important; }',
    S + ' .wgm-obsah .wgm-text, ' + S + ' .wgm-obsah .wgm-dlouhy { text-align: left !important; line-height: 1.45; }',
    S + ' .wgm-obsah .wgm-dlouhy:not(.wgm-rozbaleny) { position: relative; max-height: 6.6em; overflow: hidden; cursor: pointer; }',
    S + ' .wgm-obsah .wgm-dlouhy:not(.wgm-rozbaleny)::after { content: "Zobrazit celé \\25BE"; position: absolute; left: 0; right: 0; bottom: 0;',
    '  padding: 22px 0 2px; text-align: center; font-size: 13px; font-weight: 700; color: #ff9933; background: linear-gradient(rgba(12,12,12,0), #0c0c0c 65%); }',
    S + ' .wgm-obsah table.wgm-dlouhy { display: block; width: auto !important; }',
    S + ' .wgm-obsah .wgm-odkazy { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 6px 0; font-size: 0 !important; line-height: 0; }',
    S + ' .wgm-obsah .wgm-odkazy > a { font-size: 14px; line-height: 1.25; padding: 8px 12px; border: 1px solid #4a4a4a; border-radius: 16px; background: #222; text-decoration: none; }',
    S + ' .wgm-obsah .wgm-odkazy > br { display: none; }',
    // seznam z tabulky, kde jsou popisky i hodnoty pod sebou v jedné buňce (Pracovna, Detaily)
    S + ' .wgm-obsah table.wgm-seznam-t { width: 100% !important; height: auto !important; }',
    S + ' .wgm-obsah table.wgm-seznam-t > * > tr { display: none; }',
    S + ' .wgm-obsah table.wgm-seznam-t > * > tr.wgm-sz-tr { display: table-row; }',
    S + ' .wgm-obsah tr.wgm-sz-tr > td { padding: 0 4px 4px; text-align: left; }',
    S + ' .wgm-obsah .wgm-sz-h { padding: 10px 6px 6px; font-weight: 700; font-size: 14px; color: #ff9933; text-align: center; }',
    S + ' .wgm-obsah .wgm-sz-r { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 6px;',
    '  border-bottom: 1px solid #2c2c2c; font-size: 14px; line-height: 1.3; }',
    S + ' .wgm-obsah .wgm-sz-l { color: #bdbdbd; }',
    S + ' .wgm-obsah .wgm-sz-v { text-align: right; }',
    S + ' .wgm-obsah .wgm-sz-odd { height: 10px; }',
    // tabulka „popisek | hodnota“ (zprávy tajné služby, umístění…): vzdušnější řádky
    S + ' .wgm-obsah table.wgm-kv { width: 100% !important; border-collapse: collapse; }',
    S + ' .wgm-obsah table.wgm-kv > * > tr > td { padding: 7px 6px; border-bottom: 1px solid #2c2c2c; font-size: 14px; line-height: 1.3; }',
    S + ' .wgm-obsah table.wgm-kv > * > tr > td:last-child { text-align: right; }',
    // ---- formuláře: velké a bez zvětšování při psaní (iOS zvětšuje pod 16 px) ----
    S + ' input, ' + S + ' select, ' + S + ' textarea { font-size: 16px; }',
    S + ' input[type=text], ' + S + ' input[type=number], ' + S + ' input[type=password], ' + S + ' input:not([type]), ' + S + ' select {',
    '  min-height: 38px; padding: 4px 6px; box-sizing: border-box; max-width: 100%; }',
    S + ' .wgm-obsah td input[type=text], ' + S + ' .wgm-obsah td input:not([type]), ' + S + ' .wgm-obsah td input[type=number] { width: 5em; }',
    // číselná políčka hry (třídy short / ushort): tmavá, 44 px vysoká
    S + ' .wgm-obsah input.short, ' + S + ' .wgm-obsah input.ushort { min-height: 44px; color: #fff; background: #262626; border: 1px solid #555; border-radius: 8px; }',
    S + ' .wgm-obsah td select { width: auto; max-width: 44vw; }',
    S + ' textarea { width: 100% !important; box-sizing: border-box; }',
    S + ' input[type=submit], ' + S + ' input[type=button], ' + S + ' button { min-height: 42px; padding: 6px 10px; font-size: 15px; }',
    S + ' input[type=checkbox], ' + S + ' input[type=radio] { width: 22px; height: 22px; }',
    // ---- Válka: tlačítka útoku pod sebou, „vším“ a „zničit“ červeně (potvrzení je v posluchači), tlačítko max ----
    O + ' #war-summary tr:last-child { display: flex; flex-direction: column; gap: 14px; padding: 6px 0; }',
    O + ' #war-summary tr:last-child > td { display: block; width: auto; padding: 0; border: 0; text-align: center; }',
    O + ' #war-summary tr:last-child input[type=submit] { width: 100%; min-height: 48px; }',
    O + ' input[value="Zaútočit vším"], ' + O + ' input[value="Zničit raketu"] { color: #ff6b6b; border: 2px solid #ff6b6b; }',
    // sloupce s názvem a počtem jednotek na nejmenší šířku, ať se „max“ vejde vedle políčka
    O + ' #war-summary td.rname, ' + O + ' #war-summary td.rdata { width: 1%; white-space: nowrap; }',
    // „z N“ a max zůstanou u sebe a při větším písmu se zalomí pod políčko (jinak by přetekly přes displej)
    O + ' #war-summary td:has(> .wgm-max) { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; white-space: nowrap; width: auto; }',
    O + ' #war-summary td:has(> .wgm-max) input[type=text] { flex: 0 1 4em; min-width: 0; width: 4em; }',
    O + ' #war-summary td:has(> .wgm-max) > .wgm-max { margin-left: 0; }',
    // pevná šířka z hry (legenda Žebříčku 600 px, rámeček zprávy 400 px) nesmí přetékat displej
    O + ' div[style*="width:600px"] { width: auto !important; max-width: 100%; box-sizing: border-box; }',
    O + ' .tbl_sim { max-width: 100%; box-sizing: border-box; }',
    O + ' #war-summary select { width: 100%; max-width: 100%; box-sizing: border-box; }',   // výběr typu útoku se při větším písmu zúží, ne přeteče
    S + ' .wgm-max { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: 44px; min-height: 44px; margin-left: 6px; padding: 4px 8px;',
    '  font: 14px verdana, arial, sans-serif; color: #d5e396; background: #222; border: 1px solid #4a4a4a; border-radius: 16px; vertical-align: middle; }',
    // karty: řádek jen s tlačítky (bez popisku ze záhlaví)
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-tlac { justify-content: center; gap: 12px; padding: 8px 12px; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-tlac > * { flex: 0 0 auto; margin: 0; padding: 4px 0; border: 0; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-tlac input[type=submit], ' + O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-tlac input[type=button] { min-height: 44px; padding: 8px 18px; }',
    // tabulka s dlouhými hodnotami: vlevo; deník (Archiv): řádek = čas nad zprávou
    O + ' table.wgm-kv.wgm-kv-text > * > tr > td:last-child { text-align: left; }',
    O + ' table.wgm-kv.wgm-kv-text > * > tr > td:first-child { width: 35%; vertical-align: top; }',
    O + ' table.wgm-log, ' + O + ' table.wgm-log > tbody { display: block; width: 100% !important; }',
    O + ' table.wgm-log tr { display: block; padding: 8px 6px; border-bottom: 1px solid #2c2c2c; }',
    O + ' table.wgm-log tr:has(> th) { display: none; }',
    O + ' table.wgm-log td { display: block; padding: 0; border: 0; text-align: left; font-size: 14px; line-height: 1.4; }',
    O + ' table.wgm-log td:first-child { margin-bottom: 2px; font-size: 13px; color: #9a9a9a; white-space: nowrap; }',
    O + ' a[href*="limit="] { display: inline-block; box-sizing: border-box; min-height: 44px; padding: 12px 16px; border: 1px solid #4a4a4a; border-radius: 22px; background: #222; text-decoration: none; }',
    // Generálové: tři přepínače jako pilulky, schopnosti hned pod názvem
    O + ' table.wgm-gen tr.wgm-k-radek > [data-wgm-l="Schopnosti"] { order: -1; padding: 0 0 8px; border-top: 0; font-size: 14px; line-height: 1.4; text-align: left; }',
    O + ' table.wgm-gen tr.wgm-k-radek > [data-wgm-l="Schopnosti"]::before { display: none; }',
    O + ' table.wgm-gen tr.wgm-k-radek > .wgm-k-pilulka { flex: 1 1 30%; min-width: 0; min-height: 52px; margin: 4px 3px; padding: 6px 4px; box-sizing: border-box; text-align: center; cursor: pointer;',
    '  border: 1px solid #3a3a3a; border-radius: 10px; }',
    O + ' table.wgm-gen tr.wgm-k-radek > .wgm-k-pilulka::before { float: none; display: block; margin: 0 0 4px; font-size: 12px; text-align: center; }',
    O + ' table.wgm-gen tr.wgm-k-radek > .wgm-k-pilulka input { display: block; margin: 0 auto; }',
    O + ' table.wgm-gen tr.wgm-k-radek > .wgm-k-pilulka:has(input:checked) { background: #2b2112; border-color: #ff9933; }',
    O + ' table.wgm-gen tr.wgm-k-radek > [data-wgm-l="Úroveň"], ' + O + ' table.wgm-gen tr.wgm-k-radek > [data-wgm-l="Zkušenosti"] { flex: 1 1 calc(50% - 8px); }',
    O + ' table.wgm-gen tr.wgm-k-radek { column-gap: 16px; }',
    O + ' table.wgm-gen tr.wgm-k-radek > .wgm-k-vyber { min-height: 44px; cursor: pointer; }',
    // Konflikty: rychlé volby jako pilulky, ostatní volby pod sebou na celou šířku
    O + ' #konfliktyup:has(input[name=spec]), ' + O + ' #konfliktyup:has(input[name=spec]) > tbody, ' + O + ' #konfliktyup:has(input[name=spec]) > tbody > tr,',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr > td { display: block; width: auto !important; box-sizing: border-box; }',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr:first-child { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr:first-child > td { position: relative; padding: 0; border: 0; }',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr:first-child input[type=radio] { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr:first-child label { display: inline-block; padding: 10px 14px; font-size: 14px; background: #222; border: 1px solid #4a4a4a; border-radius: 18px; }',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr:first-child > td:has(input:checked) label { color: #ff9933; border-color: #ff9933; }',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr:not(:first-child) > td { padding: 8px 4px; border-top: 1px solid #2c2c2c; line-height: 2.5; text-align: left; }',
    O + ' #konfliktyup:has(input[name=spec]) > tbody > tr:last-child > td { text-align: center; line-height: normal; }',
    O + ' #konfliktyup:has(input[name=spec]) input[type=submit] { width: 100%; min-height: 48px; }',
    // Naše zprávy a Zprávy spojenců: celý řádek / karta otevře zprávu (odkaz Zobrazit se natáhne přes řádek)
    O + ' tr:has(a[href*="s=viewspye"]) { position: relative; }',
    O + ' a[href*="s=viewspye"]::after { content: ""; position: absolute; top: 0; right: 0; bottom: 0; left: 0; }',
    O + ' tr:has(a[href*="s=viewspye"]) a:not([href*="s=viewspye"]), ' + O + ' tr:has(a[href*="s=viewspye"]) input { position: relative; z-index: 1; }',
    O + ' tr:has(a[href*="s=viewspye"]) td:has(> input[type=checkbox]) { padding-left: 14px; }',
    O + ' .wgm-vlada { color: #ff9933; font-weight: 700; }',
    O + ' tr.wgm-k-radek > .wgm-vlada { padding: 4px 10px; border: 1px solid #ff9933 !important; border-radius: 12px; }',
    // ikony u země (Pošta, Konflikty, Útok, Rozvědka, Rakety) větší na klepnutí
    O + ' #spy-message-summary a:has(> img:only-child) { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: 44px; min-height: 44px; margin: 0 4px 4px 0; border: 1px solid #3a3a3a; border-radius: 8px; }',
    O + ' #spy-message-summary a:has(> img:only-child) > img { width: 22px; height: 22px; }',
    O + ' td a:has(> img:only-child), ' + O + ' .forum_head a:has(> img:only-child) { display: inline-block; vertical-align: middle; padding: 6px; margin: 0 2px 4px 0; }',
    // zprávy spojenců: krátké hodnoty (datum, typ, prestiž) v jednom řádku
    O + ' table.wgm-karty tr.wgm-k-radek > .wgm-k-kratka { flex: 0 0 auto; margin-right: 14px; border-top: 0; text-align: left; }',
    O + ' table.wgm-karty tr.wgm-k-radek > .wgm-k-kratka::before { display: none; }',
    O + ' table.wgm-karty tr.wgm-k-radek:has(> .wgm-k-kratka) { align-items: center; }',
    O + ' table.wgm-karty tr.wgm-k-radek:has(> .wgm-k-kratka) > [data-wgm-l="Od"] { flex: 1 1 calc(100% - 100px); min-width: 0; font-size: 13px; }',
    O + ' table.wgm-karty tr.wgm-k-radek:has(> .wgm-k-kratka) > [data-wgm-l="Od"] a:has(> img:only-child) { display: none; }',
    // husté karty (Žebříček, Aliance): název s pořadím, pod ním hodnoty „popisek hodnota“ vedle sebe
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek { padding: 2px 10px 8px; margin-bottom: 6px; align-items: baseline; }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > * { flex: 0 0 auto; margin: 0 14px 0 0; padding: 3px 0; border: 0; text-align: left; }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > [data-wgm-l]::before { float: none; display: inline; margin: 0 5px 0 0; font-size: 13px; }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > .wgm-k-poradi { order: -2; flex: 0 0 36px; margin: 0; padding: 8px 0 7px; font-size: 15px; font-weight: 700; color: #ff9933; }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > .wgm-k-nazev { order: -1; flex: 1 1 100%; margin: 0; padding: 8px 0 7px; }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > .wgm-k-poradi + .wgm-k-nazev { flex-basis: calc(100% - 36px); }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > .wgm-k-prazdna { display: none; }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > .wgm-k-pruh { order: 5; flex: 1 1 100%; height: 5px; margin: 4px 0 0; padding: 0; font-size: 0; border-radius: 3px; }',
    O + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > .wgm-k-pruh::before { display: none; }',
    // trh: karta jako mřížka (název a cena nahoře, tři čísla, políčko)
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 8px; padding: 2px 12px 10px; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > * { flex: none; padding: 5px 0; border: 0; text-align: left; font-size: 15px; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l]::before { float: none; display: block; margin: 0 0 2px; font-size: 12px; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > .wgm-k-nazev { grid-column: 1 / 3; grid-row: 1; order: 0; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Cena/kus"], ' + O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Tržní cena"] { grid-column: 3; grid-row: 1; justify-self: end; align-self: center; padding: 3px 10px; font-weight: 700; color: #ff9933; border: 1px solid #ff9933; border-radius: 14px; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Cena/kus"]::before, ' + O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Tržní cena"]::before { display: none; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Cena/kus"]::after { content: " $"; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Můžeme koupit"], ' + O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Máme na"] { cursor: pointer; color: #d5e396; border: 1px dashed #5a5a5a; border-radius: 8px; padding: 4px 6px; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Koupit kusů"] { grid-column: 1 / 3; }',
    O + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > [data-wgm-l="Na ceně nezáleží"] { grid-column: 3; }',
    // řádek čipů: řazení (Žebříček)
    S + ' #wgm-cipy a { flex: none; display: flex; align-items: center; min-height: 40px; padding: 6px 14px; box-sizing: border-box; font-size: 14px; white-space: nowrap; color: #d5e396; background: #222; border: 1px solid #4a4a4a; border-radius: 20px; text-decoration: none; }',
    S + ' #wgm-cipy .wgm-cipy-n { flex: none; align-self: center; font-size: 14px; color: #999; }',
    // záložky Světového trhu: tři odkazy v jedné položce vedle sebe, „Nákup“ podle toho, co se nakupuje
    S + ' #uMenu ul li:has(> a ~ a) { display: flex; gap: 6px; font-size: 0; }',
    S + ' #uMenu ul li:has(> a ~ a) a[href$="s=trhkoupit"]::after { content: " zboží"; }',
    S + ' #uMenu ul li:has(> a ~ a) a[href$="s=techkoupit"]::after { content: " technologií"; }',
    S + ' #uMenu ul li:has(> a ~ a) a[href$="s=trhgrafzbozi"], ' + S + ' #uMenu ul li:has(> a ~ a) a[href$="s=trhgraftechy"] { font-size: 0; }',
    S + ' #uMenu ul li:has(> a ~ a) a[href$="s=trhgrafzbozi"]::before, ' + S + ' #uMenu ul li:has(> a ~ a) a[href$="s=trhgraftechy"]::before { content: "Graf"; font-size: 14px; }',
    // Pošta a fóra: formulář psaní sbalený, tlačítko „Napsat“ ho rozbalí; Odpovědět s popiskem
    O + ' table.wgm-psani { width: 100% !important; }',
    O + ' table.wgm-psani > tbody { display: flex; flex-direction: column; }',
    O + ' table.wgm-psani > tbody > tr.wgm-psani-tl { display: block; order: -1; }',
    O + ' table.wgm-psani > tbody > tr.wgm-psani-tl > td { display: block; padding: 0 0 8px; }',
    O + ' table.wgm-psani > tbody > tr.wgm-psani-tl button { width: 100%; min-height: 48px; font-size: 16px; color: #d5e396; background: #222; border: 1px solid #4a4a4a; border-radius: 24px; }',
    O + ' table.wgm-psani:not(.wgm-psani-otevrene) > tbody > tr:not(.wgm-psani-tl) { display: none; }',
    O + ' .zpravahead a[href="#top"], ' + O + ' .zpravahead a[href*="filtrid="] { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 10px; margin: 0 6px 4px 0; border: 1px solid #4a4a4a; border-radius: 18px; text-decoration: none; }',
    O + ' .zpravahead a[href="#top"]::after { content: "Odpovědět"; font-size: 14px; color: #d5e396; }',
    O + ' .zpravahead a[href*="filtrid="]::after { content: "Jen s ním"; font-size: 14px; color: #d5e396; }',
    // ---- nové obrazovky (Výzkum, Žebříček): vlastní zobrazení, původní obsah jen skrytý ----
    S + '.wgm-nz-zap .wgm-obsah > *:not(#wgm-nz):not(.wgm-nz-ponech):not(#wgm-nz-konec) { display: none !important; }',
    // prvky, které nová obrazovka nechává (zprávy na Poště, nástěnka aliance), jdou pod ni (jen pořadí v CSS, nic se nepřesouvá)
    S + '.wgm-nz-zap .wgm-obsah.wgm-nz-flex { display: flex; flex-direction: column; }',
    S + '.wgm-nz-zap .wgm-obsah.wgm-nz-flex > #wgm-nz { order: -1; }',
    S + '.wgm-nz-zap .wgm-nz-ponech { font-size: 14px; }',
    S + '.wgm-nz-zap #wgm-soucet, ' + S + '.wgm-nz-zap #wgm-cipy { display: none !important; }',
    S + '.wgm-nz-zap.wgm-ma-soucet #content { padding-bottom: 24px; }',
    S + '.wgm-nz-zap #wgm-nz { display: block; }',
    S + '.wgm-nz-zap #wgm-nz-konec { display: block; padding: 0 2px 10px; font: 14px system-ui, sans-serif; }',
    S + '.wgm-nz-zap .wgm-obsah { font-size: 0; overflow: visible; }',   // overflow kvůli lepící liště dole (sticky)   // samotné texty mezi prvky (oddělovače „|“) nejsou prvky, display je neskryje
    S + ':not(.wgm-nz-zap) #wgm-nz-prep { display: block; }',
    '#wgm-nz { font: 15px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #e8e8e8; text-align: left; padding: 4px 10px 10px;',
    '  background: #141414; border: 1px solid #262626; border-radius: 14px; }',
    '#wgm-nz * { box-sizing: border-box; }',
    '#wgm-nz button, #wgm-nz input { font-family: inherit; }',
    '#wgm-nz .nz-sek { margin: 16px 2px 2px; font-size: 13px; color: #9a9a9a; }',
    '#wgm-nz .nz-r { display: flex; align-items: center; gap: 10px; padding: 10px 2px; border-bottom: 1px solid #262626; }',
    '#wgm-nz .nz-r-t { flex: 1; min-width: 0; }',
    '#wgm-nz .nz-n { font-size: 15px; color: #f2f2f2; }',
    '#wgm-nz .nz-m { font-size: 12.5px; color: #9a9a9a; }',
    '#wgm-nz .nz-plus { margin-left: 6px; font-size: 12.5px; color: #8fd16a; }',
    '#wgm-nz .nz-bar { height: 4px; margin: 6px 0 4px; background: #2a2a2a; border-radius: 2px; overflow: hidden; }',
    '#wgm-nz .nz-bar i { display: block; height: 100%; background: #ff9933; border-radius: 2px; }',
    '#wgm-nz .nz-bar.nz-plny i { background: #8fd16a; }',
    '#wgm-nz .nz-st { flex: none; display: flex; height: 42px; border: 1px solid #3a3a3a; border-radius: 10px; overflow: hidden; }',
    '#wgm-nz .nz-st button { width: 38px; padding: 0; font-size: 22px; line-height: 1; color: #d5e396; background: #1d1d1d; border: 0; border-radius: 0; }',
    '#wgm-nz .nz-st input { width: 46px; height: 100%; margin: 0; padding: 0; text-align: center; font-size: 16px; font-weight: 600; color: #fff; background: #111;',
    '  border: 0; border-left: 1px solid #3a3a3a; border-right: 1px solid #3a3a3a; border-radius: 0; }',
    '#wgm-nz .nz-st.nz-nula input { color: #6f6f6f; font-weight: 400; }',
    '#wgm-nz .nz-pata { position: sticky; bottom: calc(60px + env(safe-area-inset-bottom)); z-index: 5; display: flex; align-items: center; gap: 10px;',
    '  margin: 14px -10px -10px; padding: 10px 12px; background: #181818; border-radius: 0 0 14px 14px; border-top: 1px solid #2e2e2e; }',
    '#wgm-nz .nz-pata .nz-m { flex: 1; }',
    '#wgm-nz .nz-btn { flex: none; min-height: 44px; padding: 0 18px; font-size: 15px; font-weight: 600; color: #1b1b1b; background: #ff9933; border: 0; border-radius: 10px; }',
    '#wgm-nz .nz-soucet { font-size: 16px; font-weight: 600; }',
    '#wgm-nz .nz-ok { color: #8fd16a; } #wgm-nz .nz-moc { color: #ff6b6b; } #wgm-nz .nz-malo { color: #ffb347; }',
    '#wgm-nz .nz-cipy { display: flex; gap: 6px; overflow-x: auto; padding: 6px 2px; scrollbar-width: none; }',
    '#wgm-nz .nz-cipy::-webkit-scrollbar { display: none; }',
    '#wgm-nz .nz-chip { flex: none; display: inline-flex; align-items: center; min-height: 36px; padding: 0 13px; font-size: 13.5px; color: #d5d5d5;',
    '  background: #222; border: 1px solid #343434; border-radius: 18px; text-decoration: none; white-space: nowrap; }',
    '#wgm-nz .nz-chip.nz-on { color: #1b1b1b; background: #ff9933; border-color: #ff9933; }',
    '#wgm-nz .nz-odkazy { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 2px; }',
    '#wgm-nz .nz-puv, #wgm-nz-konec .nz-puv { display: block; width: 100%; min-height: 44px; margin-top: 18px; font-size: 14px; color: #9a9a9a; background: none; border: 1px dashed #3a3a3a; border-radius: 10px; }',
    '#wgm-nz-prep { position: fixed; left: 10px; bottom: calc(70px + env(safe-area-inset-bottom)); z-index: 9997; min-height: 44px; padding: 0 16px;',
    '  font: 600 14px system-ui, sans-serif; color: #1b1b1b; background: #ff9933; border: 0; border-radius: 22px; box-shadow: 0 2px 12px rgba(0,0,0,.6); }',
    // Žebříček
    '#wgm-nz .nz-hledat { display: flex; gap: 6px; align-items: stretch; margin: 4px 0; }',
    '#wgm-nz .nz-hledat input { flex: 1; min-width: 0; height: 44px; margin: 0; padding: 0 12px; font-size: 16px; color: #fff; background: #111; border: 1px solid #3a3a3a; border-radius: 10px; }',
    '#wgm-nz .nz-prep2 { flex: none; display: flex; border: 1px solid #3a3a3a; border-radius: 10px; overflow: hidden; }',
    '#wgm-nz .nz-prep2 button { padding: 0 10px; font-size: 13px; color: #bdbdbd; background: #1d1d1d; border: 0; border-radius: 0; }',
    '#wgm-nz .nz-prep2 button.nz-on { color: #1b1b1b; background: #ff9933; }',
    // záznam seznamu (země, aliance, zpráva, útok) jako samostatný rámeček, ať řádky nesplývají
    '#wgm-nz .nz-z, #wgm-nz .nz-r.nz-karta { margin: 0 0 6px; padding: 0 10px; background: #1c1c1c; border: 1px solid #2e2e2e; border-radius: 12px; }',
    '#wgm-nz .nz-z-h { display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 7px 2px; cursor: pointer; }',
    '#wgm-nz .nz-z.nz-o { background: #212121; border-color: #3a3a3a; }',
    '#wgm-nz .nz-r.nz-karta { padding: 8px 10px; }',
    '#wgm-nz .nz-r.nz-karta.nz-souc { background: #232323; }',
    '#wgm-nz .nz-por { flex: none; width: 30px; text-align: right; font-size: 14px; color: #9a9a9a; font-variant-numeric: tabular-nums; }',
    '#wgm-nz .nz-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: #55dd55; }',
    '#wgm-nz .nz-dot.nz-off { background: transparent; }',
    '#wgm-nz .nz-n .nz-m { margin-left: 4px; }',
    '#wgm-nz .nz-n, #wgm-nz .nz-z .nz-m { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '#wgm-nz .nz-pr { flex: none; text-align: right; font-size: 15px; font-variant-numeric: tabular-nums; }',
    '#wgm-nz .nz-akce { display: none; flex-wrap: wrap; gap: 6px; padding: 2px 2px 12px 50px; }',
    '#wgm-nz .nz-z.nz-o .nz-akce { display: flex; }',
    '#wgm-nz .nz-vl { width: 100%; font-size: 12.5px; color: #9a9a9a; }',
    '#wgm-nz .nz-oddel { margin: 10px 2px 0; padding-bottom: 4px; font-size: 12px; color: #777; border-bottom: 1px solid #3a3a3a; }',
    '#wgm-nz .nz-stranky { display: flex; justify-content: space-between; gap: 8px; margin-top: 12px; }',
    '#wgm-nz button:disabled { opacity: .45; }',
    '#wgm-nz .nz-btn-2 { color: #e8e8e8; background: #2a2a2a; border: 1px solid #3a3a3a; }',
    '#wgm-nz .nz-btn-smaz { color: #fff; background: #c0392b; }',
    // trh
    '#wgm-nz .nz-r-sl { flex-wrap: wrap; row-gap: 6px; }',
    '#wgm-nz .nz-r-sl .nz-r-t { flex: 1 1 100%; }',
    '#wgm-nz .nz-pocet { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; }',
    '#wgm-nz .nz-pocet input { flex: none; width: 112px; height: 40px; margin: 0; padding: 0 10px; text-align: right; font-size: 16px; font-weight: 600; color: #fff;',
    '  background: #111; border: 1px solid #3a3a3a; border-radius: 10px; }',
    '#wgm-nz .nz-pocet input::placeholder { color: #555; font-weight: 400; }',
    '#wgm-nz .nz-cipy-male { flex: 1; min-width: 0; padding: 0; }',
    '#wgm-nz .nz-cipy-male .nz-chip { min-height: 36px; padding: 0 10px; font-size: 13px; }',
    '#wgm-nz .nz-zaskrt { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #9a9a9a; }',
    '#wgm-nz .nz-zaskrt input { width: 18px; height: 18px; margin: 0; }',
    // zprávy
    '#wgm-nz .nz-zp .nz-z-h { gap: 6px; }',
    '#wgm-nz .nz-zp-a { flex: 1; min-width: 0; display: block; color: inherit; text-decoration: none; }',
    '#wgm-nz .nz-typ { display: inline-block; margin-right: 4px; padding: 1px 7px; font-size: 11.5px; color: #bdbdbd; background: #262626; border-radius: 9px; vertical-align: 1px; }',
    '#wgm-nz .nz-typ-v { color: #1b1b1b; background: #8fd16a; }',
    '#wgm-nz .nz-vic { flex: none; width: 40px; height: 40px; font-size: 20px; color: #bdbdbd; background: none; border: 0; }',
    '#wgm-nz .nz-vyber { display: none; flex: none; padding: 8px; }',
    '#wgm-nz .nz-vyber input { width: 22px; height: 22px; margin: 0; }',
    '#wgm-nz.nz-vybirani .nz-vyber, #wgm-nz .nz-vybirani .nz-vyber { display: block; }',
    '#wgm-nz .nz-zp .nz-akce { padding-left: 2px; }',
    '#wgm-nz .nz-pata-vyber { display: none; }',
    '#wgm-nz .nz-vybirani .nz-pata-vyber, #wgm-nz .nz-vybirani + .nz-pata-vyber { display: flex; }',
    // aliance
    '#wgm-nz .nz-nadpis { margin: 6px 2px 8px; font-size: 18px; font-weight: 600; color: #ff9933; }',
    '#wgm-nz .nz-dlazdice { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }',
    '#wgm-nz .nz-dl { padding: 8px 10px; background: #1e1e1e; border-radius: 10px; }',
    '#wgm-nz .nz-dl b { display: block; font-size: 17px; font-weight: 600; }',
    '#wgm-nz .nz-armada { display: flex; gap: 8px; width: 100%; }',
    '#wgm-nz .nz-arm { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 11px; color: #9a9a9a; }',
    '#wgm-nz .nz-arm::before { content: ""; display: block; width: 100%; height: 0; }',
    '#wgm-nz .nz-arm i { display: block; width: 14px; min-height: 2px; background: #ff9933; border-radius: 2px; }',
    '#wgm-nz .nz-arm { height: 52px; justify-content: flex-end; }',
    '#wgm-nz .nz-arm i { max-height: 32px; }',
    // pokroky, budovy, útok, generálové
    '#wgm-nz a.nz-btn { display: inline-flex; align-items: center; justify-content: center; text-decoration: none; }',
    '#wgm-nz .nz-btn-mini { min-height: 38px; padding: 0 14px; font-size: 14px; }',
    '#wgm-nz .nz-n .nz-typ { margin-left: 6px; }',
    '#wgm-nz .nz-pk .nz-akce { padding-left: 2px; }',
    '#wgm-nz .nz-pk-nespl .nz-z-h .nz-n { color: #a8a8a8; }',
    '#wgm-nz .nz-pk-chybi .nz-z-h .nz-m { color: #ffb347; }',
    '#wgm-nz .nz-popis { font-size: 14px; color: #dcdcdc; }',
    '#wgm-nz .nz-stavba { flex: none; display: flex; align-items: center; gap: 6px; }',
    '#wgm-nz .nz-stavba input { width: 76px; height: 40px; margin: 0; padding: 0 8px; text-align: right; font-size: 16px; font-weight: 600; color: #fff;',
    '  background: #111; border: 1px solid #3a3a3a; border-radius: 10px; }',
    '#wgm-nz .nz-stavba input::placeholder { color: #555; font-weight: 400; }',
    '#wgm-nz .nz-stavba .nz-chip { min-height: 40px; min-width: 64px; justify-content: center; padding: 0 8px; font-size: 13px; }',
    '#wgm-nz .nz-pata-mid { margin: 14px -10px 6px; border-radius: 0; border-bottom: 1px solid #2e2e2e; }',
    '#wgm-nz .nz-r-konec { justify-content: flex-end; border-bottom: 0; }',
    '#wgm-nz .nz-volby { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 0 2px; }',
    '#wgm-nz .nz-dlazdice + .nz-det, #wgm-nz .nz-dlazdice + .nz-sek { margin-top: 8px; }',
    '#wgm-nz .nz-det { margin-top: 8px; border-bottom: 1px solid #262626; }',
    '#wgm-nz .nz-det summary { min-height: 40px; display: flex; align-items: center; gap: 4px; padding: 0 2px; font-size: 14px; color: #d5d5d5; cursor: pointer; list-style: none; }',
    '#wgm-nz .nz-det summary::-webkit-details-marker { display: none; }',
    '#wgm-nz .nz-det summary::before { content: "▸"; width: 14px; color: #9a9a9a; }',
    '#wgm-nz .nz-det[open] summary::before { content: "▾"; }',
    '#wgm-nz .nz-kv { display: flex; justify-content: space-between; gap: 10px; padding: 6px 2px; font-size: 13.5px; color: #9a9a9a; border-top: 1px solid #222; }',
    '#wgm-nz .nz-kv span:last-child { flex: none; color: #f2f2f2; font-variant-numeric: tabular-nums; }',
    '#wgm-nz .nz-kv span.nz-moc { color: #ff6b6b; }',
    '#wgm-nz .nz-gen { padding: 12px 2px; border-bottom: 1px solid #262626; }',
    '#wgm-nz .nz-sch { margin-top: 6px; font-size: 13px; color: #9a9a9a; }',
    '#wgm-nz .nz-sch b { color: #f2f2f2; font-weight: 600; }',
    '#wgm-nz .nz-role { display: flex; margin-top: 10px; border: 1px solid #3a3a3a; border-radius: 10px; overflow: hidden; }',
    '#wgm-nz .nz-role button { flex: 1; min-height: 42px; font-size: 14px; color: #bdbdbd; background: #1d1d1d; border: 0; border-radius: 0; border-right: 1px solid #3a3a3a; }',
    '#wgm-nz .nz-role button:last-child { border-right: 0; }',
    '#wgm-nz .nz-role button.nz-on { color: #1b1b1b; background: #ff9933; font-weight: 600; }',
    '#wgm-nz .nz-gen .nz-odkazy { margin-top: 8px; }',
    '#wgm-nz .nz-chip-smaz { color: #ff8a80; border-color: #5a2a26; }',
    '#wgm-nz .nz-pata .nz-m.nz-malo { color: #ffb347; }',
    // operace, rakety, továrny, konflikty
    S + '.wgm-nz-zap .nz-skryt { display: none !important; }',
    S + '.wgm-nz-zap form.wgm-nz-tlform { margin-top: 8px; padding: 10px; font-size: 0; text-align: center; background: #141414; border: 1px solid #262626; border-radius: 14px; }',
    S + '.wgm-nz-zap form.wgm-nz-tlform :is(table, tbody, tr, td, div, p, ul, li, center):not(.passive-rules):not(.passive-rules *) { display: block; width: auto !important; min-width: 0; margin: 0; padding: 0; border: 0; background: none; box-shadow: none; }',
    S + '.wgm-nz-zap form.wgm-nz-tlform .passive-rules { width: 100% !important; margin-bottom: 10px; font-size: 14px; }',
    S + '.wgm-nz-zap form.wgm-nz-tlform input.nz-tl-puv { display: block; width: 100% !important; min-height: 48px; margin: 4px 0 !important; padding: 0 16px; font: 600 16px system-ui, sans-serif !important; color: #1b1b1b !important; background: #ff9933 !important; border: 0 !important; border-radius: 10px !important; }',
    S + '.wgm-nz-zap form.wgm-nz-tlform input.nz-tl-puv[value="Zničit raketu"] { color: #e8e8e8 !important; background: #2a2a2a !important; border: 1px solid #3a3a3a !important; }',
    '#wgm-nz .nz-souhrn { margin-top: 14px; padding: 10px 12px; font-size: 14px; color: #e8e8e8; background: #1e1e1e; border-radius: 10px; }',
    '#wgm-nz .nz-pozn { margin-top: 8px; }',
    '#wgm-nz .nz-neb { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; margin-left: 6px; font-size: 11px; font-weight: 700; color: #1b1b1b; background: #8fd16a; border-radius: 50%; }',
    '#wgm-nz .nz-neb-3 { background: #ffd35c; } #wgm-nz .nz-neb-4 { background: #ffb347; } #wgm-nz .nz-neb-5, #wgm-nz .nz-neb-6 { background: #ff6b6b; }',
    '#wgm-nz .nz-chip.nz-on .nz-neb { box-shadow: 0 0 0 2px #1b1b1b; }',
    '#wgm-nz .nz-raketa { display: block; width: 100%; margin: 0 0 6px; padding: 10px 12px; text-align: left; color: inherit; font: inherit; background: #1e1e1e; border: 1px solid #2a2a2a; border-radius: 10px; }',
    '#wgm-nz .nz-raketa.nz-on { background: #2a2014; border-color: #ff9933; }',
    '#wgm-nz .nz-vys { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; font-size: 14px; font-weight: 700; border-radius: 50%; }',
    '#wgm-nz .nz-vys-ok { color: #1b1b1b; background: #8fd16a; } #wgm-nz .nz-vys-ne { color: #fff; background: #c0392b; }',
    '#wgm-nz .nz-kf .nz-akce { padding-left: 2px; }',
    '#wgm-nz .nz-hledat input.nz-hod { flex: none; width: 56px; text-align: right; }',
    '#wgm-nz .nz-hledat .nz-h { align-self: center; }',
    '#wgm-nz .nz-det .nz-hledat { margin: 4px 0 8px; }',
    // archiv, fórum, spojenectví, detaily
    S + '.wgm-nz-zap table.wgm-nz-archiv, ' + S + '.wgm-nz-zap table.wgm-nz-archiv > tbody { display: block; width: auto !important; margin: 0; border: 0; background: none; }',
    S + '.wgm-nz-zap table.wgm-nz-archiv tr:first-child { display: none; }',
    S + '.wgm-nz-zap table.wgm-nz-archiv tr { display: block; margin: 0 0 8px; padding: 8px 12px; background: #1e1e1e; border: 1px solid #2a2a2a; border-radius: 12px; }',
    S + '.wgm-nz-zap table.wgm-nz-archiv td { display: block; width: auto !important; padding: 0 !important; text-align: left !important; border: 0 !important; background: none !important; font: 14.5px/1.45 system-ui, sans-serif; }',
    S + '.wgm-nz-zap table.wgm-nz-archiv td.datum { margin-bottom: 4px; font-size: 12px; color: #9a9a9a; }',
    S + '.wgm-nz-zap table.wgm-nz-archiv td p { margin: 0; text-align: left; }',
    S + '.wgm-nz-zap .wgm-nz-stranky { margin: 4px 0 10px; text-align: center; font: 14px system-ui, sans-serif; }',
    S + '.wgm-nz-zap .wgm-nz-stranky a { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; color: #d5d5d5; background: #222; border: 1px solid #343434; border-radius: 20px; text-decoration: none; }',
    S + '.wgm-nz-zap form.wgm-nz-forum > :not(#forum) { display: none !important; }',
    S + '.wgm-nz-zap form.wgm-nz-forum { margin-top: 10px; }',
    S + '.wgm-nz-zap form.wgm-nz-forum #forum { display: block; width: auto !important; margin: 0; padding: 0; background: none; border: 0; }',
    S + '.wgm-nz-zap form.wgm-nz-forum #forum > div { margin: 0 0 10px; padding: 8px 12px; background: #1e1e1e; border: 1px solid #2a2a2a; border-radius: 14px; font-family: system-ui, sans-serif; }',
    S + '.wgm-nz-zap form.wgm-nz-forum #forum > div[class*="fromme"]:not([class*="notfromme"]) { margin-left: 14%; background: #1d2a1a; border-color: #2f4a2a; }',
    S + '.wgm-nz-zap form.wgm-nz-forum .forum_head { font-size: 13px; }',
    S + '.wgm-nz-zap form.wgm-nz-forum .forum_name, ' + S + '.wgm-nz-zap form.wgm-nz-forum .forum_time { float: none; width: auto; text-align: left; }',
    S + '.wgm-nz-zap form.wgm-nz-forum .forum_time { color: #9a9a9a; }',
    S + '.wgm-nz-zap form.wgm-nz-forum .eraser, ' + S + '.wgm-nz-zap form.wgm-nz-forum img[onclick*="appendText"] { display: none; }',
    S + '.wgm-nz-zap form.wgm-nz-forum .forum_text { margin-top: 6px; font-size: 15px; line-height: 1.45; }',
    S + '.wgm-nz-zap form.wgm-nz-forum .nz-odp { min-height: 32px; margin-top: 4px; font: 13px system-ui, sans-serif; color: #d5e396; background: #222; border: 1px solid #343434; border-radius: 16px; padding: 0 12px; }',
    // trh: jeden řádek na položku (popis vlevo, ovládání vpravo), menší políčka, důležité údaje tučně
    '#wgm-nz .nz-r-trh { flex-wrap: wrap; gap: 8px; padding: 8px 2px; }',
    '#wgm-nz .nz-r-trh .nz-r-t { flex: 1 1 110px; }',
    '#wgm-nz .nz-r-trh .nz-n { font-weight: 600; }',
    '#wgm-nz .nz-r-trh .nz-m { line-height: 1.35; }',
    '#wgm-nz .nz-r-nic .nz-n { color: #8a8a8a; font-weight: 400; }',
    '#wgm-nz .nz-dul { font-weight: 600; color: #f2f2f2; }',
    '#wgm-nz .nz-r-trh .nz-dul { font-size: 14px; }',
    '#wgm-nz .nz-trh-ovl { flex: none; display: flex; align-items: center; gap: 6px; margin-left: auto; }',
    '#wgm-nz .nz-trh-ovl .nz-pocet { width: auto; }',
    '#wgm-nz .nz-trh-ovl .nz-pocet input, #wgm-nz .nz-pole-p input { width: 72px; height: 36px; padding: 0 8px; font-size: 15px; }',
    '#wgm-nz .nz-trh-ovl .nz-cipy-male { flex: none; }',
    '#wgm-nz .nz-trh-ovl .nz-chip { min-height: 36px; padding: 0 10px; font-size: 13px; }',
    '#wgm-nz .nz-r-dom .nz-trh-ovl .nz-cipy-male { flex-direction: column; align-items: stretch; gap: 4px; overflow: visible; }',
    '#wgm-nz .nz-r-dom .nz-trh-ovl .nz-chip { min-height: 32px; justify-content: center; }',
    '#wgm-nz .nz-pole-p { display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: #8a8a8a; text-align: right; }',
    '#wgm-nz .nz-pole-p input { margin: 0; text-align: right; font-weight: 600; color: #fff; background: #111; border: 1px solid #3a3a3a; border-radius: 10px; }',
    '#wgm-nz label.nz-pole-p input { width: 58px; }',
    '#wgm-nz .nz-trh-ovl .nz-prep { align-self: flex-end; }',
    '#wgm-nz .nz-pocet.nz-vse input { color: #6f6f6f; }',
    // bourání, prodej, dotace, pomoc, žebříček aliancí, war view, spojenci, zprávy
    '#wgm-nz .nz-cena { width: auto; flex: none; }',
    '#wgm-nz .nz-cena input { width: 80px; }',
    '#wgm-nz .nz-dot { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; }',
    '#wgm-nz .nz-dot .nz-pr { color: #8fd16a; }',
    '#wgm-nz .nz-souc .nz-n { font-weight: 600; }',
    '#wgm-nz .nz-souc { background: #1a1a1a; }',
    '#wgm-nz .nz-pozn.nz-ok { color: #8fd16a; } #wgm-nz .nz-pozn.nz-moc { color: #ff6b6b; }',
    // pošta: psaní nahoře, zprávy (původní prvky) jako bubliny pod tím
    '#wgm-nz .nz-psani { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 4px; }',
    '#wgm-nz .nz-psani-r { display: flex; gap: 6px; align-items: flex-end; }',
    '#wgm-nz .nz-psani input, #wgm-nz .nz-psani textarea { flex: 1; min-width: 0; margin: 0; padding: 9px 12px; font-size: 16px; color: #fff; background: #111;',
    '  border: 1px solid #3a3a3a; border-radius: 10px; resize: vertical; }',
    '#wgm-nz .nz-psani input { flex: none; width: 100%; height: 44px; }',
    S + '.wgm-nz-zap form.wgm-nz-posta > :not(#posta) { display: none !important; }',
    S + '.wgm-nz-zap form.wgm-nz-posta { margin-top: 10px; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zprava { margin: 0 0 10px; padding: 8px 12px; background: #1e1e1e; border: 1px solid #2a2a2a; border-radius: 14px; font-family: system-ui, sans-serif; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zprava.fromme { margin-left: 14%; background: #1d2a1a; border-color: #2f4a2a; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zprava.notfromme { margin-right: 6%; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zprava.nz-vybrana { border-color: #c0392b; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zpravahead { font-size: 13px; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zpravahead a[href="#top"] { display: none; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zpravahead .disabled { display: none; }',
    S + '.wgm-nz-zap .wgm-nz-posta.nz-vybirani .zpravahead .disabled { display: inline; }',
    S + '.wgm-nz-zap .wgm-nz-posta .zpravabody { font-size: 15px; line-height: 1.45; }',
    // ---- původní stránky v novém vzhledu: barvy, písmo, políčka a tlačítka jako nové obrazovky; rozložení zůstává ----
    T + ' { padding: 6px 10px 12px; color: #e8e8e8; background: #141414; border: 1px solid #262626; border-radius: 14px; box-sizing: border-box; }',
    T + ', ' + T + ' * { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif !important; font-variant: normal !important; text-transform: none !important; letter-spacing: normal; }',
    T + ' :is(table.vis_tbl, div.tbl_sim, ul.tbl_sim, div.tbl_sim2, td.rname, tr.rname td, td.atwar, td.gsale, td.warsig, .imprname, p.imprp, .pname, .mailtype, .mailtype2, .neutrmsg, .ali, .style1) { color: #e8e8e8; }',
    // nadpisy
    T + ' h1 { margin: 8px 2px 8px; font-size: 18px; font-weight: 600; color: #ff9933; text-align: left; }',
    T + ' h2 { margin: 16px 2px 6px; font-size: 15px; font-weight: 600; color: #f2f2f2; }',
    T + ' h3 { margin: 14px 2px 4px; font-size: 14px; font-weight: 600; color: #d5d5d5; }',
    T + ' :is(h4, h5) { margin: 12px 2px 4px; font-size: 13px; font-weight: 600; color: #9a9a9a; }',
    T + ' th, ' + T + ' .caption { font-size: 12.5px !important; font-weight: 600; color: #9a9a9a; }',
    T + ' .wgm-sz-h { font-size: 13px; font-weight: 600; color: #9a9a9a; text-align: left; }',
    T + ' table.wgm-karty tr.wgm-k-hlav > .wgm-k-titul { color: #9a9a9a; font-size: 13px; }',
    // texty a čísla
    T + ' .infotext, ' + T + ' p.infotext strong { color: #c8c8c8; }',
    T + ' :is(td.rdata, td.mstore, td.msatur, td.mavailab, td.msaleprice, td.mpurchprice, .descr, .ita, .bll, .lblue, tr.vice, #statszrizeni td, #statvalues td, #atlas table td) { color: #e8e8e8; font-variant-numeric: tabular-nums; }',
    T + ' :is(.goodtext, .goodmsg, p.goodevent, .goodprodmsg, .plus, td.mactprice, td.effect, .gre, .gre2, .top10), ' + T + ' :is(.goodtext, .goodmsg, .plus) :is(strong, b, span) { color: #8fd16a; }',
    T + ' :is(.badtext, .badmsg, p.error, .warn, p.badevent, .badprodmsg, .minus, .red, .znic), ' + T + ' :is(.badtext, .badmsg, .minus) :is(strong, b, span) { color: #ff6b6b; }',
    T + ' :is(.neutrtext, td.neutr, span.neutr, p.neutrevent, p.infomsg, .yel, p.vyhoda) { color: #ffb347; }',
    T + ' :is(p.badtext em, p.goodtext em, p.neutrtext strong) { color: #ffcc80; }',
    T + ' :is(.datum, .disabled, .smlouva, .prot, .gray, .cis, .min, .off, .neutral, .ocas) { color: #9a9a9a; }',
    T + ' .pname { color: #9a9a9a; font-weight: 400; }',
    T + ' .hodnost { color: #7cc7ff; }',
    T + ' .wgm-dlouhy:not(.wgm-rozbaleny)::after { background: linear-gradient(rgba(20,20,20,0), #141414 65%); }',
    // odkazy: oranžově, země a aliance v tabulkách bíle
    T + ' a { color: #ffb366; text-decoration: none; }',
    T + ' td a:is([href*="s=najitzem"], [href*="s=najittag"]):not(.pname), ' + T + ' .wgm-k-nazev a:not(.pname) { color: #f2f2f2; font-weight: 600; }',
    T + ' a.discount { color: #8fd16a; } ' + T + ' a.markup { color: #ffb347; } ' + T + ' a.cancel { color: #ff6b6b; }',
    // tabulky a rámečky: bez herních rámů, řádky oddělené linkou, karty jako na nových obrazovkách
    T + ' :is(table, tbody, tr, td, th) { background-color: transparent; background-image: none; }',
    T + ' table.vis_tbl, ' + T + ' table { border: 0 !important; border-collapse: collapse; }',
    T + ' :is(td, th) { border: 0 !important; border-bottom: 1px solid #262626 !important; }',
    T + ' :is(div.tbl_sim, ul.tbl_sim, div.tbl_sim2) { margin: 8px 0; padding: 4px 8px; background: #1e1e1e; background-image: none; border: 1px solid #2a2a2a; border-radius: 12px; }',
    T + ' .td_sim { border: 0 !important; background: none; }',
    T + ' td.self, ' + T + ' tr.self > td { background: #2b2112 !important; }',
    T + ' table.wgm-karty tr.wgm-k-radek { background: #1c1c1c !important; border: 1px solid #2e2e2e !important; border-radius: 12px; }',
    // seznamy: deník (Aktivní hráči) jako rámečky, ostatní seznamové tabulky se střídavým podkladem řádků
    T + ' table.wgm-log tr { margin: 0 0 6px; padding: 8px 10px !important; background: #1c1c1c; border: 1px solid #2e2e2e !important; border-radius: 12px; }',
    T + ' table:not(.wgm-karty):not(.wgm-log):not(:has(input[type=text], input:not([type]), input[type=number], select, textarea)) > tbody > tr:nth-child(even) > td { background-color: #222 !important; }',
    T + ' table.wgm-karty tr.wgm-k-radek > * { border: 0 !important; border-top: 1px solid #262626 !important; }',
    T + ' table.wgm-karty tr.wgm-k-radek > .wgm-k-nazev, ' + T + ' table.wgm-karty.wgm-k-husta tr.wgm-k-radek > *, ' + T + ' table.wgm-karty tr.wgm-k-radek.wgm-k-trh > * { border-top: 0 !important; }',
    T + ' :is(.wgm-sz-r, table.wgm-kv > * > tr > td, table.wgm-log tr) { border-color: #262626 !important; }',
    // políčka
    T + ' :is(input[type=text], input[type=number], input[type=password], input[type=email], input:not([type]), select, textarea) {',
    '  min-height: 42px; padding: 6px 10px; color: #fff; background: #111; border: 1px solid #3a3a3a; border-radius: 10px; box-shadow: none; }',
    T + ' textarea { line-height: 1.4; }',
    T + ' :is(input, select, textarea):focus { outline: none; border-color: #ff9933; }',
    T + ' :is(input[type=checkbox], input[type=radio]) { accent-color: #ff9933; }',
    // tlačítka: odeslání oranžově, ostatní tmavě, mazání a odmítnutí tmavě s červeným textem
    T + ' :is(input[type=submit], button.submit, button[type=submit], input.submit, input.submit2) { min-height: 44px; padding: 0 18px; font-size: 15px; font-weight: 600;',
    '  color: #1b1b1b; background: #ff9933; background-image: none; border: 0; border-radius: 10px; box-shadow: none; text-shadow: none; }',
    T + ' input[type=button]:not(.submit) { min-height: 42px; padding: 0 14px; font-size: 14px; color: #d5d5d5; background: #222; border: 1px solid #343434; border-radius: 10px; }',
    T + ' :is(input, button).wgm-tl-zrus {',
    '  color: #ff6b6b; background: #222; border: 1px solid #4a2b2b; }',
    // řádky odkazů a stránkování jako čipy
    T + ' .wgm-odkazy > a, ' + T + ' a[href*="limit="] { display: inline-flex; align-items: center; min-height: 36px; padding: 0 13px; font-size: 13.5px; color: #d5d5d5; background: #222; border: 1px solid #343434; border-radius: 18px; }',
    T + ' div[style*="background-color:red"] { padding: 8px 10px !important; font-size: 13px; color: #ffb347; background: #2b2112 !important; border: 1px solid #4a3a1a; border-radius: 10px; }',
    T + ' .wgm-max { font-family: inherit; color: #d5d5d5; border-color: #343434; }',
    // „Čas provádění“ pod obsahem
    S + '.wgm-nz-styl #content > .container > div:not(.wgm-obsah) > p.infomsg { font: 12px system-ui, sans-serif; font-style: normal; color: #6f6f6f; }',
    S + '.wgm-nz-zap .wgm-nz-posta .nz-odp { min-height: 32px; margin-top: 4px; font: 13px system-ui, sans-serif; color: #d5e396; background: #222; border: 1px solid #343434; border-radius: 16px; padding: 0 12px; }',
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
    lista.innerHTML = '<button type="button" aria-label="Menu" aria-expanded="false">☰</button><a class="wgm-t"></a><span class="wgm-k"></span>';
    var tl = lista.querySelector('button');
    body.appendChild(lista);

    var zastena = doc.createElement('div');
    zastena.id = 'wgm-zastena';
    body.appendChild(zastena);

    var m = null;
    function otevri(ano) {
      body.classList.toggle('wgm-open', ano);
      tl.setAttribute('aria-expanded', ano ? 'true' : 'false');
      if (!ano && m) m.konecUprav();   // režim úprav lišty nezůstane zapnutý po zavření menu
    }
    tl.addEventListener('click', function () { otevri(!body.classList.contains('wgm-open')); });
    zastena.addEventListener('click', function () { otevri(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') otevri(false); });

    // odpočet kola zrcadlíme z menu (jen čtení textu na stránce, žádný požadavek)
    var k = lista.querySelector('.wgm-k');
    var kolo = null, max = null;
    try { max = localStorage.getItem(KLIC_MAX); } catch (e) { /* nic */ }
    doc.querySelectorAll('#uLista td').forEach(function (td) { var x = /Kol:\s*(\d+)/.exec(text(td)); if (x) kolo = x[1]; });
    var odpocet = doc.getElementById('clock_remain') || doc.getElementById('menu_turn_countdown');
    // „140 kol“ (počet kol ke hraní) a pod tím čas do dalšího kola; při plných kolech oranžově „140/140“
    function prepis() {
      k.textContent = '';
      if (kolo) {
        var plna = max && +kolo >= +max;
        k.appendChild(novy('b', plna ? 'wgm-plna' : '', plna ? kolo + '/' + max : kolo));
        k.appendChild(doc.createTextNode(' kol'));
        k.appendChild(doc.createElement('br'));
      }
      if (odpocet) { var o = text(odpocet); k.appendChild(novy('span', 'wgm-k-o', /^\d/.test(o) ? '+1 za ' + o : o)); }
    }
    prepis();
    if (odpocet && window.MutationObserver) new MutationObserver(prepis).observe(odpocet, { childList: true, characterData: true, subtree: true });

    // největší počet kol z Pracovny („Kola ke hraní 140 (max. 140)“): jen čtení stránky, uloží se pro ostatní stránky
    function ctiMax() {
      var nove = null;
      doc.querySelectorAll('.wgm-sz-r').forEach(function (r) {
        var l = r.querySelector('.wgm-sz-l'), v = r.querySelector('.wgm-sz-v');
        if (nove || !l || !v || !/^Kola ke hraní/.test(text(l))) return;
        var x = /\(max\.\s*(\d+)\)/.exec(text(v));
        if (x) nove = x[1];
      });
      if (!nove) return;
      try { localStorage.setItem(KLIC_MAX, nove); } catch (e) { /* soukromý režim */ }
      max = nove;
      prepis();
    }
    // Pracovna: karta „Stav země“ nahoře (hodnoty opsané z tabulky Informace o zemi)
    function stavZeme() {
      if (p && (p[1] !== 'pracovna' || (s && s[1] !== 'menu'))) return;
      var kam = doc.getElementById('uMenu');
      if (!kam || doc.getElementById('wgm-stz')) return;
      var radky = {};
      doc.querySelectorAll('.wgm-sz-r').forEach(function (r) {
        var l = r.querySelector('.wgm-sz-l'), v = r.querySelector('.wgm-sz-v');
        if (l && v) radky[text(l)] = v;
      });
      var kar = novy('div');
      kar.id = 'wgm-stz';
      kar.appendChild(novy('div', 'wgm-stz-h', 'Stav země'));
      ['Kola ke hraní', 'Nepřístupná kola', 'Čas doplnění kol', 'Další operace', 'Spokojenost'].forEach(function (nazev) {
        var v = radky[nazev];
        if (!v) return;
        var r = novy('div', 'wgm-stz-r'), h = novy('div', 'wgm-stz-v');
        r.appendChild(novy('div', 'wgm-stz-l', nazev));
        [].forEach.call(v.childNodes, function (n) { h.appendChild(klon(n)); });
        r.appendChild(h);
        kar.appendChild(r);
      });
      if (kar.children.length < 3) return;
      kam.appendChild(kar);
    }
    // řádek čipů pod záložkami: Detaily (skok na sekci) a Pokroky (stav pokroku)
    function cipyStranky(obsah) {
      var kam = doc.getElementById('uMenu');
      if (!kam || !p || doc.getElementById('wgm-cipy')) return;
      var radek = novy('div');
      radek.id = 'wgm-cipy';
      function cip(popis, akce) {
        var b = novy('button', null, popis);
        b.type = 'button';
        b.addEventListener('click', akce);
        radek.appendChild(b);
      }
      function skok(el) { return function () { el.scrollIntoView({ block: 'start' }); }; }
      if (p[1] === 'detaily') {
        var cile = [], prvni = null;
        obsah.querySelectorAll('.wgm-sz-h, h2, table.wgm-kv th[colspan]').forEach(function (el) {
          var t = text(el);
          if (!t || !el.getClientRects().length) return;
          el.classList.add('wgm-cil');
          if (/^Útok a obrana/.test(t)) prvni = { t: t, el: el }; else cile.push({ t: t, el: el });
        });
        if (prvni) cile.unshift(prvni);
        if (cile.length < 4) return;
        cile.forEach(function (c) { cip(c.t, skok(c.el)); });
      } else if (p[1] === 'technologie') {
        var skupiny = [['wgm-pk-vyn', 'Vynalézt'], ['wgm-pk-chybi', 'Chybí prostředky'], ['wgm-pk-mame', 'Máme'], ['wgm-pk-nespl', 'Nesplněno']];
        skupiny.forEach(function (g) {
          var n = obsah.querySelectorAll('tr.' + g[0]).length;
          if (n) cip(g[1] + ' ' + n, function () { var r = obsah.querySelector('tr.' + g[0]); if (r) r.scrollIntoView({ block: 'start' }); });
        });
        var strom = obsah.querySelector('img.tbl_sim_pokroky');
        if (strom) strom.classList.add('wgm-cil');
        if (strom) cip('Strom pokroků \u25BE', function () { strom.classList.toggle('wgm-rozbaleny'); if (strom.classList.contains('wgm-rozbaleny')) strom.scrollIntoView({ block: 'start' }); });
      }
      // tabulky převedené na karty: odkazy na řazení ze skrytého záhlaví (Žebříček: rozloha, prestiž)
      var razeni = obsah.querySelectorAll('table.wgm-karty tr.wgm-k-hlav a[href*="sort="]');
      if (razeni.length) {
        radek.appendChild(novy('span', 'wgm-cipy-n', 'Řadit:'));
        [].forEach.call(razeni, function (a) { radek.appendChild(klon(a)); });
      }
      if (radek.children.length) kam.appendChild(radek);
    }
    // Výzkum a Továrny: plovoucí součet procent a tlačítko, které jen posune stránku k Nastavit
    function soucet(obsah) {
      var pole = obsah.querySelectorAll('td.tdinput input[type=text]');
      if (pole.length < 3) return;
      var form = pole[0].form;
      if (!form || ![].some.call(form.querySelectorAll('th'), function (th) { return /vynalézají|Rozdělení/.test(text(th)); })) return;
      var odesl = form.querySelector('input[type=submit]');
      var bar = novy('div'), t = novy('span');
      bar.id = 'wgm-soucet';
      bar.appendChild(t);
      if (odesl) {
        var tl = novy('button', null, 'K Nastavit \u2193');
        tl.type = 'button';
        tl.addEventListener('click', function () { odesl.scrollIntoView({ block: 'center' }); });
        bar.appendChild(tl);
      }
      function pocitej() {
        var sum = 0;
        [].forEach.call(pole, function (i) { var n = parseFloat(String(i.value).replace(',', '.')); if (n > 0) sum += n; });
        sum = Math.round(sum * 100) / 100;
        t.textContent = '';
        t.appendChild(doc.createTextNode('Součet: '));
        t.appendChild(novy('b', null, sum + ' %' + (sum === 100 ? ' \u2713' : sum > 100 ? ' \u2717' : '')));
        bar.className = sum === 100 ? 'wgm-ok' : sum > 100 ? 'wgm-moc' : 'wgm-malo';
      }
      form.addEventListener('input', pocitej);
      form.addEventListener('change', pocitej);
      pocitej();
      body.appendChild(bar);
      html.classList.add('wgm-ma-soucet');
    }

    // Válka: potvrzení „Zaútočit vším“ a „Zničit raketu“. Jen reakce na klepnutí hráče: zrušení zastaví odeslání,
    // po potvrzení proběhne původní akce hry beze změny (nic se neodesílá samo)
    function potvrzeni() {
      obsah.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('input[type=submit]');
        if (!b || !b.form || !html.classList.contains('wgm')) return;
        var zprava = null;
        if (b.value === 'Zaútočit vším') {
          var cil = b.form.elements.target;
          zprava = 'Zaútočit vším na zemi ' + (cil && cil.value ? cil.value : '(cíl není vyplněný)') + '?';
        } else if (b.value === 'Zničit raketu') {
          var rb = b.form.querySelector('input[name=druh]:checked'), tr = rb && rb.closest('tr'), nz = tr && tr.querySelector('td.l');
          zprava = 'Zničit 1 raketu' + (nz ? ' (' + text(nz).replace(/\s*\(.*$/, '') + ')' : '') + '?';
        }
        if (zprava && !confirm(zprava)) e.preventDefault();
      });
    }
    // Útok: tlačítko „max“ vedle počtu jednotek vloží číslo z textu „z 250 000“ do políčka (jen klepnutí, nic se neodešle)
    function maxTlacitka() {
      obsah.querySelectorAll('#war-summary td').forEach(function (td) {
        var pole = td.querySelector('input[type=text]');
        var m = pole && /(?:^|\s)z\s+([\d\s\u00a0]+)$/.exec(td.textContent.trim());
        if (!m || td.querySelector('.wgm-max')) return;
        var n = m[1].replace(/\D/g, '');
        var tl = novy('button', 'wgm-max', 'max');
        tl.type = 'button';
        tl.setAttribute('aria-label', 'Vložit všechny jednotky');
        tl.addEventListener('click', function () {
          var vse = pole.value !== n;
          pole.value = vse ? n : '0';
          tl.textContent = vse ? 'nula' : 'max';
        });
        td.appendChild(tl);
      });
    }
    // Pošta a fóra: formulář psaní sbalený za tlačítko „Napsat“ (jen třída; formulář se nepřesouvá, tlačítko je nový řádek v jeho tabulce)
    function psani() {
      if (!p || !/^(mail|posta|forum)$/.test(p[1])) return;
      var pole = obsah.querySelector('form[name=enter] textarea[name=message]');
      var tab = pole && pole.closest('table');
      if (!tab || tab.classList.contains('wgm-psani')) return;
      tab.classList.add('wgm-psani');
      var komu = tab.querySelector('input[name=to_id]');
      if (/[?&]to_id=/.test(location.search) || pole.value || (komu && komu.value)) tab.classList.add('wgm-psani-otevrene');
      var tr = novy('tr', 'wgm-psani-tl'), td = novy('td'), tl = novy('button');
      tl.type = 'button';
      function popis() {
        var o = tab.classList.contains('wgm-psani-otevrene');
        tl.textContent = o ? 'Skrýt formulář' : (p[1] === 'forum' ? '\u270F\uFE0F Napsat příspěvek' : '\u270F\uFE0F Napsat zprávu');
        tl.setAttribute('aria-expanded', o ? 'true' : 'false');
      }
      tl.addEventListener('click', function () { tab.classList.toggle('wgm-psani-otevrene'); popis(); });
      // Odpovědět (obálka u zprávy) formulář rozbalí; odkaz dál funguje jako dřív
      obsah.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href="#top"]');
        if (!a) return;
        tab.classList.add('wgm-psani-otevrene'); popis();
        // klepnutí vedle ikonky (na text pilulky): stejně jako ikonka vyplní Komu (onclick hry); jen vyplní políčko
        var im = a.querySelector('img[onclick]');
        if (im && e.target !== im) im.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      popis();
      td.colSpan = 2;
      td.appendChild(tl);
      tr.appendChild(td);
      (tab.tBodies[0] || tab).appendChild(tr);
    }
    // Trh: plovoucí součet (cena × kusů z čísel na stránce) a tlačítko, které jen posune stránku ke Koupit
    function trhSoucet() {
      if (!p || !/^(svetovy_trh|domtrh)$/.test(p[1])) return;   // jen stránky trhu (na Útoku se tabulka při velkém písmu taky převede na karty)
      var r0 = obsah.querySelector('tr.wgm-k-trh');
      if (!r0 || doc.getElementById('wgm-soucet')) return;
      var tab = r0.closest('table'), form = tab.closest('form') || tab;
      var odesl = form.querySelector('input[type=submit]');
      var radky = [].slice.call(tab.querySelectorAll('tr.wgm-k-trh'));
      var bar = novy('div'), t = novy('span');
      bar.id = 'wgm-soucet';
      bar.appendChild(t);
      if (odesl) {
        var tl = novy('button', null, 'ke ' + (odesl.value || 'tlačítku') + ' \u2193');
        tl.type = 'button';
        tl.addEventListener('click', function () { odesl.scrollIntoView({ block: 'center' }); });
        bar.appendChild(tl);
      }
      function cislo(el) { return el ? (parseInt(text(el).replace(/\D/g, ''), 10) || 0) : 0; }
      function kc(n) { return Math.round(n).toLocaleString('cs-CZ') + ' $'; }
      function pocitej() {
        var koupit = 0, prodat = 0, domaci = false, zadano = false;
        radky.forEach(function (r) {
          var pole = r.querySelector('input[type=text]');
          if (!pole) return;
          var ks = parseInt(String(pole.value).replace(/\D/g, ''), 10) || 0;
          if (ks > 0) zadano = true;
          var cena = r.querySelector('[data-wgm-l="Cena/kus"]'), nak = r.querySelector('[data-wgm-l="Nákupní cena"]'), prod = r.querySelector('[data-wgm-l="Prod. cena"]');
          if (cena) koupit += ks * cislo(cena);
          if (nak || prod) { domaci = true; koupit += ks * cislo(nak); prodat += ks * cislo(prod); }
        });
        t.textContent = '';
        if (domaci) {
          t.appendChild(doc.createTextNode('Koupit \u2248 '));
          t.appendChild(novy('b', null, kc(koupit)));
          t.appendChild(doc.createTextNode(' \u00b7 Prodat \u2248 '));
          t.appendChild(novy('b', null, kc(prodat)));
        } else {
          t.appendChild(doc.createTextNode('Celkem \u2248 '));
          t.appendChild(novy('b', null, kc(koupit)));
        }
        // pruh jen když je zadaný aspoň 1 kus (součet 0 $ nic neříká)
        bar.hidden = !zadano;
        html.classList.toggle('wgm-ma-soucet', zadano);
      }
      form.addEventListener('input', pocitej);
      form.addEventListener('change', pocitej);
      pocitej();
      body.appendChild(bar);
    }

    // aktuální stránka podle p= a s= v adrese (3 = přesně, 2 = p i s, 1 = jen p, 0.5 = p i s, ale odkaz má navíc parametr,
    // který v adrese není, např. adetaily=true)
    function nadbytek(h) {
      return h.replace(/^[^?]*\?/, '').split('&').some(function (kv) {
        var n = kv.split('=')[0];
        return n !== 'p' && n !== 's' && !new RegExp('(^|&)' + n + '=').test(zde);
      });
    }
    var zde = location.search.replace(/^\?/, '');
    var p = /(?:^|&)p=([^&]*)/.exec(zde), s = /(?:^|&)s=([^&]*)/.exec(zde);
    function skore(h) {
      if (!p || !h || h.indexOf('index.php?') !== 0) return 0;
      if (h === 'index.php' + location.search) return 3;
      var hp = /[?&]p=([^&]*)/.exec(h), hs = /[?&]s=([^&]*)/.exec(h);
      if (!hp || hp[1] !== p[1]) return 0;
      if (s && hs) return hs[1] === s[1] ? (nadbytek(h) ? 0.5 : 2) : 0;
      return 1;
    }
    function jeZde(a) { return skore(a.getAttribute('href') || '') > 0; }

    // vlastní menu a spodní lišta, postavené z odkazů původního menu
    m = postavMenu(menu, skore, otevri, body);
    body.appendChild(m.nav);
    body.appendChild(m.dole);
    if (m.maZnacku) tl.classList.add('wgm-tecka');
    postavStav();
    // prázdné záložky (hra má v HTML prázdné odkazy)
    doc.querySelectorAll('#uMenu a').forEach(function (a) { if (!text(a) && !a.querySelector('img')) a.classList.add('wgm-prazdny'); });

    // záložka s nejlepší shodou (ne první, která sedí jen podle p=)
    var aktivni = null, nejSkore = 0;
    doc.querySelectorAll('#uMenu a').forEach(function (a) {
      var sk = skore(a.getAttribute('href') || '');
      if (sk > nejSkore) { nejSkore = sk; aktivni = a; }
    });
    if (aktivni) { aktivni.classList.add('wgm-zde'); setTimeout(function () { aktivni.scrollIntoView({ block: 'nearest', inline: 'center' }); }, 0); }
    // název v liště: aktivní záložka podmenu, jinak první nadpis (ten se pak skryje)
    var h1 = obsah.querySelector('h1');
    if (!aktivni && h1) h1.classList.add('wgm-h1');
    // když žádná záložka nesedí (např. Výzkum), titulek z menu
    var zdeMenu = m.nav.querySelector('a.wgm-zde');
    var titulek = lista.querySelector('.wgm-t');
    titulek.textContent = text(aktivni) || text(zdeMenu) || text(h1) || doc.title;
    // klepnutí na název stránky vede na Pracovnu (obyčejný odkaz)
    var pr = menu.querySelector('a[href*="p=pracovna&s=menu"]');
    titulek.setAttribute('href', (pr && pr.getAttribute('href')) || 'index.php?p=pracovna&s=menu');

    // zpět na mobilní vzhled (Klasický vzhled je v menu)
    var mobil = doc.createElement('button');
    mobil.type = 'button';
    mobil.id = 'wgm-mobil';
    mobil.textContent = 'Mobilní vzhled';
    mobil.addEventListener('click', function () { nastav(true); });
    body.appendChild(mobil);

    prepocet = function () { uprav(obsah); };
    // sbalený dlouhý text se rozbalí (a zase sbalí) klepnutím; odkazy v něm fungují normálně
    obsah.addEventListener('click', function (e) {
      var d = e.target.closest && e.target.closest('.wgm-dlouhy');
      if (!d || e.target.closest('a, button, input, select, textarea, label')) return;
      d.classList.toggle('wgm-rozbaleny');
    });
    obsah.addEventListener('click', function (e) {
      var c = e.target;
      if (!c.closest || c.closest('a, button, input, select, textarea, label')) return;
      // Pokroky: sbalená karta (Máme, Nejsou splněny podmínky) se rozbalí klepnutím na název
      var kr = c.closest('tr.wgm-pk-zb');
      if (kr) { if (!kr.classList.contains('wgm-pk-o') || c.closest('.wgm-k-nazev')) kr.classList.toggle('wgm-pk-o'); return; }
      // Dotace: klepnutí kamkoli do řádku vybere jeho přepínač (jen zaškrtne, neodesílá)
      // Generálové: klepnutí kamkoli do pilulky / buňky Vybrat zaškrtne její přepínač (jen zaškrtne, neodesílá)
      var pil = c.closest('td.wgm-k-pilulka, td.wgm-k-vyber'), pr = pil && pil.querySelector('input[type=radio]');
      if (pr) { pr.checked = true; return; }
      // Trh: klepnutí na „Můžeme koupit“ / „Máme na“ vloží číslo do políčka v řádku (jen vloží, neodesílá)
      var mx = c.closest('td[data-wgm-l="Můžeme koupit"], td[data-wgm-l="Máme na"]'), mp = mx && mx.parentElement.querySelector('input[type=text]');
      if (mp) {
        var mn = text(mx).replace(/\D/g, '');
        mp.value = mp.value === mn ? '0' : mn;
        mp.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      var rr = c.closest('tr'), rad = rr && rr.querySelector('input[type=radio][name=typdotaci]');
      if (rad) rad.checked = true;
    });
    prepocet();
    ctiMax();
    stavZeme();
    cipyStranky(obsah);
    soucet(obsah);
    potvrzeni();
    maxTlacitka();
    psani();
    trhSoucet();
    ulozProProdukci(obsah, p ? p[1] : '', s ? s[1] : '');
    noveObrazovky(obsah, p ? p[1] : '', s ? s[1] : '');
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(prepocet, 150); });
  }

  // ---- Produkce ----
  // Detaily, Aliance → Přehled a ceny na trhu si skript při prohlížení zapamatuje (jen text stránky, v localStorage hry).
  // Položka menu Produkce je předá stránce produkce na webu kalkulačky za „#“ v adrese, takže neodejdou na žádný server.
  var KLIC_PRODUKCE = 'wgm-produkce';
  var WEB_KALK = 'https://dstodu.github.io/wg-kalkulacka/';
  var BLOKOVE = /^(DIV|P|TABLE|TBODY|THEAD|TFOOT|TR|H[1-6]|UL|OL|LI|FORM|CENTER|FIELDSET|SECTION|ARTICLE|HEADER|FOOTER|NAV|DL|DT|DD|BLOCKQUOTE|PRE|HR|CAPTION)$/;
  // text jako innerText vykreslené stránky, ale bez ohledu na CSS (původní obsah může být skrytý novou obrazovkou):
  // buňky tabulky oddělí tabulátor, řádky a bloky nový řádek
  function textStranky(koren) {
    var out = [];
    (function projdi(el) {
      for (var n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) { out.push(n.nodeValue.replace(/\s+/g, ' ')); continue; }
        if (n.nodeType !== 1) continue;
        var t = n.tagName;
        if (/^(SCRIPT|STYLE|SELECT|TEXTAREA|NOSCRIPT|TEMPLATE)$/.test(t) || (n.id && n.id.indexOf('wgm-') === 0)) continue;
        if (t === 'BR') { out.push('\n'); continue; }
        if (t === 'TD' || t === 'TH') { if (n.previousElementSibling) out.push('\t'); projdi(n); continue; }
        var blok = BLOKOVE.test(t);
        if (blok) out.push('\n');
        projdi(n);
        if (blok) out.push('\n');
      }
    })(koren);
    return out.join('').split('\n').map(function (r) { return r.replace(/ *\t */g, '\t').replace(/^ +| +$/g, ''); })
      .join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function nactiProdukci() {
    try { var x = JSON.parse(localStorage.getItem(KLIC_PRODUKCE)); if (x && typeof x === 'object') return x; } catch (e) { /* nic */ }
    return {};
  }
  function ulozProProdukci(obsah, p, s) {
    var co = null, q = location.search;
    if (p === 'detaily' && (s === 'detaily' || !s) && !/[?&]adetaily=/.test(q)) co = 'detaily';
    else if (p === 'aliance' && (s === 'aliance' || !s)) co = 'aliance';
    else if (p === 'svetovy_trh' && s === 'trhkoupit') co = 'trh';
    else if (p === 'svetovy_trh' && s === 'techkoupit') co = 'techy';
    else if (p === 'domtrh') co = 'dom';
    if (!co) return;
    var t;
    try { t = textStranky(obsah); } catch (e) { return; }
    if (co === 'detaily') {
      // jen vlastní země: číslo v hlavičce stránky musí sedět s číslem v Detailech
      var moje = /Země\s*#\s*(\d+)/.exec(text(doc.body)), zde = /\(#(\d+)\)/.exec(t);
      if (!/Budovy/.test(t) || (moje && zde && moje[1] !== zde[1])) return;
    }
    if (co === 'aliance' && !/Alianční bonusy/.test(t)) return;
    var d = nactiProdukci();
    d[co] = { text: t.slice(0, 60000), cas: Date.now() };
    try { localStorage.setItem(KLIC_PRODUKCE, JSON.stringify(d)); } catch (e) { /* plné úložiště */ }
  }
  function odkazProdukce() {
    var d = nactiProdukci(), zprava = { v: 1, typ: 'produkce', varianta: /^gold\./i.test(location.hostname) ? 'gwg' : 'pub', cas: {} };
    ['detaily', 'aliance', 'trh', 'techy', 'dom'].forEach(function (k) {
      if (d[k] && typeof d[k].text === 'string') { zprava[k] = d[k].text; zprava.cas[k] = d[k].cas; }
    });
    var b64 = btoa(unescape(encodeURIComponent(JSON.stringify(zprava)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return (APP && APP.kalkulacka ? APP.kalkulacka : WEB_KALK) + 'produkce.html#wg=' + b64;
  }

  // ---- nové obrazovky ----
  // Vybrané stránky dostanou vlastní zobrazení postavené z dat na stránce. Původní obsah zůstane v DOM, jen skrytý;
  // vlastní ovládání vyplní původní pole a odesílá se původní formulář tlačítkem, na které hráč klepne
  // (button type=submit s atributem form) — server dostane totéž co z původní stránky. Když se stránku
  // nepodaří přečíst, zůstane původní (přestylovaná) stránka.
  function noveObrazovky(obsah, p, s) {
    if (!html.classList.contains('wgm') || !matchMedia('(max-width: ' + SIRKA + 'px)').matches) return;
    html.classList.add('wgm-nz-styl');   // původní stránky (i „Zobrazit původní stránku“) v barvách nového vzhledu
    // tlačítka, která něco ruší nebo mažou, se odliší od oranžových (jen třída, chování zůstává)
    [].forEach.call(obsah.querySelectorAll('input[type=submit], input[type=button], button'), function (b) {
      if (/^\s*(Odstranit|Smazat|Zrušit|Odmítnout|Zničit|Propustit|Vystoupit|Opustit|Vyhodit|Stáhnout|Vypovědět)/.test(b.tagName === 'BUTTON' ? b.textContent : b.value)) b.classList.add('wgm-tl-zrus');
    });
    var obr = null;
    try {
      if (p === 'technologie' && (s === 'vyzkum' || !s)) obr = nzVyzkum(obsah);
      else if (p === 'zebricek' && (s === 'zebricek' || !s)) obr = nzZebricek(obsah);
      else if (p === 'svetovy_trh' && s === 'trhkoupit') obr = nzSvetovyTrh(obsah);
      else if (p === 'domtrh') obr = nzDomaciTrh(obsah);
      else if (p === 'rozvedka' && s === 'tajnasez') obr = nzNaseZpravy(obsah);
      else if (p === 'aliance' && (s === 'aliance' || !s)) obr = nzAliance(obsah);
      else if (p === 'mail' || (p === 'posta' && (s === 'mail' || !s))) obr = nzPosta(obsah);
      else if (p === 'technologie' && s === 'pokroky') obr = nzPokroky(obsah);
      else if (p === 'budovy' && (s === 'budostav' || !s)) obr = nzBudovy(obsah);
      else if (p === 'valka' && (s === 'utok' || !s)) obr = nzUtok(obsah);
      else if (p === 'valka' && s === 'general') obr = nzGeneralove(obsah);
      else if (p === 'rozvedka' && (s === 'tajsluzba' || !s)) obr = nzOperace(obsah);
      else if (p === 'valka' && s === 'rakety') obr = nzRakety(obsah);
      else if (p === 'dotace' && s === 'tovarny') obr = nzTovarny(obsah);
      else if (p === 'konflikty') obr = nzKonflikty(obsah);
      else if (p === 'archiv') obr = nzArchiv(obsah);
      else if (p === 'forum') obr = nzForum(obsah);
      else if (p === 'spojenectvi') obr = nzSpojenectvi(obsah);
      else if (p === 'budovy' && s === 'budobour') obr = nzBourani(obsah);
      else if (p === 'svetovy_trh' && s === 'techkoupit') obr = nzSvetovyTrh(obsah);
      else if (p === 'svetovy_trh' && (s === 'trhposlat' || s === 'techposlat')) obr = nzProdej(obsah);
      else if (p === 'dotace' && s === 'dotace') obr = nzDotace(obsah);
      else if (p === 'dotace' && s === 'rakety') obr = nzVyvojRaket(obsah);
      else if (p === 'dotace' && (s === 'ehelp' || s === 'hhelp')) obr = nzPomoc(obsah, s === 'hhelp');
      else if (p === 'zebricek' && s === 'aliazebr') obr = nzZebricekAli(obsah);
      else if (p === 'aliance' && s === 'awarview') obr = nzWarView(obsah);
      else if (p === 'valka' && s === 'spojview') obr = nzSpojView(obsah);
      else if (p === 'technologie' && s === 'aliancni-pokroky') obr = nzPokroky(obsah);
      else if (p === 'rozvedka' && s === 'tajobdrz') obr = nzObdrzene(obsah);
      else if (p === 'rozvedka' && s === 'viewspye') obr = nzZprava(obsah);
      else if (p === 'detaily' && (s === 'detaily' || !s) && !/[?&]adetaily=/.test(location.search)) obr = nzDetaily(obsah);
    } catch (e) { obr = null; }
    if (!obr) return;
    if (obr.ponech && obr.ponech.length) {
      obr.ponech.forEach(function (el) { el.classList.add('wgm-nz-ponech'); });
      obsah.classList.add('wgm-nz-flex');
    }
    var kor = novy('div');
    kor.id = 'wgm-nz';
    kor.appendChild(obr);
    var puv = novy('button', 'nz-puv', 'Zobrazit původní stránku');
    puv.type = 'button';
    obsah.appendChild(kor);
    if (obr.ponech && obr.ponech.length) {
      // pod ponechanými prvky (pošta, nástěnka), ať není mezi novou obrazovkou a nimi
      var konec = novy('div');
      konec.id = 'wgm-nz-konec';
      konec.appendChild(puv);
      obsah.appendChild(konec);
    } else kor.appendChild(puv);
    var zpet = novy('button', null, 'Nový vzhled');
    zpet.type = 'button';
    zpet.id = 'wgm-nz-prep';
    doc.body.appendChild(zpet);
    function zap(ano) { html.classList.toggle('wgm-nz-zap', ano); window.scrollTo(0, 0); }
    puv.addEventListener('click', function () { zap(false); });
    zpet.addEventListener('click', function () { zap(true); });
    zap(true);
  }
  function nzId(form, id) { if (!form.id) form.id = id; return form.id; }
  // tlačítko, které odešle původní formulář (hráč na něj klepne); název a hodnota jako původní tlačítko
  function nzOdeslat(form, popis, puvodni) {
    var b = novy('button', 'nz-btn', popis);
    b.type = 'submit';
    b.setAttribute('form', form.id);
    if (puvodni && puvodni.name) { b.name = puvodni.name; b.value = puvodni.value; }
    return b;
  }
  function nzOdkaz(href, popis, trida) {
    var a = novy('a', trida || 'nz-chip', popis);
    a.setAttribute('href', href);
    return a;
  }
  function nzProcenta(t) { var x = /(-?[\d]+(?:[.,]\d+)?)\s*%/.exec(t || ''); return x ? parseFloat(x[1].replace(',', '.')) : null; }

  // Výzkum: 12 políček „Laboratoře vynalézají %“ → řádky se stavem technologie a krokovačem
  function nzVyzkum(obsah) {
    var form = obsah.querySelector('form[name="nastavit"]');
    var odesl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !odesl) return null;
    nzId(form, 'wgm-nz-vyzkum');
    var skupiny = [], g = null;
    [].forEach.call(form.querySelectorAll('tr'), function (tr) {
      var c = tr.cells;
      if (!c.length) return;
      if (c[0].tagName === 'TH') { g = { nazev: text(c[0]).replace(/:$/, ''), radky: [] }; skupiny.push(g); return; }
      var pole = tr.querySelector('input[type=text]');
      if (!g || !pole || c.length < 7) return;
      var v = c.length >= 8;   // vojenské mají navíc „Celkem s v. zákl.“
      var max = text(c[v ? 4 : 3]);
      g.radky.push({ nazev: text(c[0]), body: text(c[1]).replace(/^\*/, ''), efekt: text(c[v ? 3 : 2]), max: max,
        popis: max.replace(/\(.*?\)/g, '').replace(/^\s*/, ''), produkce: text(c[v ? 5 : 4]), pole: pole });
    });
    var pocet = 0;
    skupiny.forEach(function (x) { pocet += x.radky.length; });
    if (pocet < 6) return null;

    var obr = novy('div');
    var odk = novy('div', 'nz-odkazy');
    [].forEach.call(obsah.querySelectorAll(':scope > a[href]'), function (a) { if (text(a)) odk.appendChild(nzOdkaz(a.getAttribute('href'), text(a))); });
    if (odk.children.length) obr.appendChild(odk);

    var soucet = novy('span', 'nz-soucet'), info = novy('span', 'nz-m');
    function hodnota(pole) { return parseInt(String(pole.value).replace(/\D/g, ''), 10) || 0; }
    function prepocti() {
      var sum = 0;
      skupiny.forEach(function (x) { x.radky.forEach(function (r) { sum += hodnota(r.pole); }); });
      soucet.textContent = 'Součet ' + sum + ' %';
      soucet.className = 'nz-soucet ' + (sum === 100 ? 'nz-ok' : sum > 100 ? 'nz-moc' : 'nz-malo');
      info.textContent = sum === 100 ? 'laboratoře rozdělené celé' : sum > 100 ? 'o ' + (sum - 100) + ' % víc, než jde' : 'zbývá ' + (100 - sum) + ' %';
    }
    skupiny.forEach(function (x) {
      if (!x.radky.length) return;
      obr.appendChild(novy('div', 'nz-sek', x.nazev));
      x.radky.forEach(function (r) {
        var radek = novy('div', 'nz-r'), t = novy('div', 'nz-r-t');
        var n = novy('div', 'nz-n', r.nazev);
        var plus = r.produkce.replace(/\s/g, '');
        if (plus && plus !== '0') n.appendChild(novy('span', 'nz-plus', plus + '/kolo'));
        t.appendChild(n);
        var ef = nzProcenta(r.efekt), mx = nzProcenta(r.max);
        if (ef !== null && mx) {
          // Cena na dom. trhu: lepší je nižší číslo, „maximum“ je nejnižší možná cena (80 %)
          var dolu = mx < 100, podil = dolu ? (100 - ef) / (100 - mx) : ef / mx;
          var bar = novy('div', 'nz-bar' + (podil >= 1 ? ' nz-plny' : '')), i = novy('i');
          i.style.width = Math.max(2, Math.min(100, podil * 100)) + '%';
          bar.appendChild(i);
          t.appendChild(bar);
          t.appendChild(nzSlozit('div', 'nz-m', [[ef.toLocaleString('cs-CZ') + ' %'], ' ' + (dolu ? '· nejníž ' : 'z max ') + mx.toLocaleString('cs-CZ') + ' % · ' + r.popis]));
        } else t.appendChild(novy('div', 'nz-m', r.body + ' bodů · ' + r.popis));
        radek.appendChild(t);
        // krokovač po 5 %: píše do původního políčka
        var st = novy('div', 'nz-st'), minus = novy('button', null, '−'), pole = novy('input'), pl = novy('button', null, '+');
        minus.type = pl.type = 'button';
        minus.setAttribute('aria-label', 'Méně: ' + r.nazev);
        pl.setAttribute('aria-label', 'Více: ' + r.nazev);
        pole.type = 'text';
        pole.setAttribute('inputmode', 'numeric');
        pole.setAttribute('aria-label', r.nazev + ' %');
        function nastav(v) {
          v = Math.max(0, Math.min(100, v));
          r.pole.value = String(v);
          r.pole.dispatchEvent(new Event('input', { bubbles: true }));
          pole.value = String(v);
          st.classList.toggle('nz-nula', v === 0);
          prepocti();
        }
        pole.value = String(hodnota(r.pole));
        st.classList.toggle('nz-nula', hodnota(r.pole) === 0);
        minus.addEventListener('click', function () { var v = hodnota(r.pole); nastav(v % 5 ? v - v % 5 : v - 5); });
        pl.addEventListener('click', function () { var v = hodnota(r.pole); nastav(v - v % 5 + 5); });
        pole.addEventListener('input', function () { nastav(parseInt(pole.value.replace(/\D/g, ''), 10) || 0); });
        pole.addEventListener('focus', function () { pole.select(); });
        st.appendChild(minus); st.appendChild(pole); st.appendChild(pl);
        radek.appendChild(st);
        obr.appendChild(radek);
      });
    });
    var pata = novy('div', 'nz-pata'), sl = novy('div', 'nz-m');
    sl.appendChild(soucet);
    sl.appendChild(doc.createElement('br'));
    sl.appendChild(info);
    pata.appendChild(sl);
    pata.appendChild(nzOdeslat(form, 'Uložit rozdělení', odesl));
    obr.appendChild(pata);
    prepocti();
    return obr;
  }

  // Žebříček: hustý řádek na zemi, akce (Pošta, Rozvědka, Útok…) po klepnutí; hledání, řazení a filtr vlády
  var NZ_VLADY = { Feud: 'Feudalismus', Demo: 'Demokracie', Rep: 'Republika', Tech: 'Technokracie', Fund: 'Fundamentalismus', Anar: 'Anarchie',
    Kom: 'Komunismus', Dikt: 'Diktatura', Utop: 'Utopie', Robo: 'Robokracie' };
  function nzPrestiz(t) {
    var x = /^([\d\s ]+)k$/.exec(t.trim());
    if (!x) return t;
    var k = parseInt(x[1].replace(/\D/g, ''), 10);
    return k >= 1000 ? (k / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 2 }) + ' M' : k + ' k';
  }
  function nzZebricek(obsah) {
    var tab = doc.getElementById('zebricek'), form = obsah.querySelector('form[name="form1"]');
    var hledej = form && form.querySelector('input[name="search_id"]'), najit = form && form.querySelector('input[type=submit][name=action]');
    var vyber = form && form.querySelector('select[name="show_gvt"]');
    if (!tab || !form || !hledej || !najit) return null;
    nzId(form, 'wgm-nz-zebricek');
    var obr = novy('div');

    // hledání: vlastní políčko a přepínač se přepíšou do původního formuláře, odešle ho klepnutí na Najít
    var typy = [].slice.call(form.querySelectorAll('input[name="type"]'));
    var hl = novy('div', 'nz-hledat'), vstup = novy('input');
    vstup.type = 'text';
    vstup.setAttribute('inputmode', 'numeric');
    vstup.placeholder = 'Číslo země';
    vstup.setAttribute('aria-label', 'Hledat zemi');
    hl.appendChild(vstup);
    if (typy.length === 2) {
      var prep = novy('div', 'nz-prep2');
      [['1', 'Číslo', 'Číslo země'], ['2', 'Pořadí', 'Pořadí v žebříčku']].forEach(function (x) {
        var b = novy('button', null, x[1]);
        b.type = 'button';
        b.dataset.typ = x[0];
        b.addEventListener('click', function () {
          typy.forEach(function (r) { r.checked = r.value === x[0]; });
          [].forEach.call(prep.children, function (c) { c.classList.toggle('nz-on', c === b); });
          vstup.placeholder = x[2];
        });
        prep.appendChild(b);
      });
      var akt = typy.filter(function (r) { return r.checked; })[0];
      [].forEach.call(prep.children, function (c) { c.classList.toggle('nz-on', !!akt && c.dataset.typ === akt.value); });
      hl.appendChild(prep);
    }
    var tl = nzOdeslat(form, 'Najít', najit);
    tl.addEventListener('click', function () { hledej.value = vstup.value.replace(/\D/g, ''); });
    hl.appendChild(tl);
    obr.appendChild(hl);

    // řazení (odkazy ze záhlaví tabulky) a filtr vlády (klepnutí vybere vládu a odešle původní formulář)
    var cipy = novy('div', 'nz-cipy');
    var razeni = /[?&]sort=(\w+)/.exec(location.search);
    [].forEach.call(tab.rows[0] ? tab.rows[0].querySelectorAll('a[href*="sort="]') : [], function (a) {
      var h = a.getAttribute('href'), sk = /sort=(\w+)/.exec(h);
      var on = razeni ? sk && sk[1] === razeni[1] : sk && sk[1] === 'nworth';
      cipy.appendChild(nzOdkaz(h, 'Podle: ' + text(a).toLowerCase(), 'nz-chip' + (on ? ' nz-on' : '')));
    });
    obr.appendChild(cipy);
    if (vyber) {
      var vl = novy('div', 'nz-cipy');
      [].forEach.call(vyber.options, function (o, i) {
        var b = nzOdeslat(form, i === 0 ? 'Všechny vlády' : (NZ_VLADY[text(o)] || text(o)));
        b.className = 'nz-chip' + (vyber.selectedIndex === i ? ' nz-on' : '');
        b.addEventListener('click', function () { vyber.selectedIndex = i; });
        vl.appendChild(b);
      });
      obr.appendChild(vl);
    }

    // seznam zemí
    var radky = 0;
    [].forEach.call(tab.rows, function (r) {
      var c = r.cells;
      if (!c.length || c[0].tagName === 'TH') return;
      if (c.length < 9) { if (radky) obr.appendChild(novy('div', 'nz-oddel', 'Top ' + radky)); return; }
      var jm = c[2], o = {}, nazev = '', cislo = '', tag = '', hrac = '';
      [].forEach.call(jm.querySelectorAll('a[href]'), function (a) {
        var h = a.getAttribute('href');
        if (/p=mail/.test(h)) o.posta = h;
        else if (/s=utok/.test(h)) o.utok = h;
        else if (/s=rakety/.test(h)) o.rakety = h;
        else if (/s=rozvedka/.test(h)) o.rozvedka = h;
        else if (/p=konflikty/.test(h)) o.konflikty = h;
        else if (/najitzem&hid=/.test(h) && !nazev) { o.zeme = h; var x = /^(.*)\((#\d+)\)\s*$/.exec(text(a)); nazev = x ? x[1].trim() : text(a); cislo = x ? x[2] : ''; }
        else if (/najittag/.test(h) && !tag) { o.aliance = h; tag = text(a).replace(/^\[|\]$/g, ''); }
        else if (/hpid=/.test(h)) { o.hrac = h; hrac = text(a).replace(/^-\s*/, ''); }
      });
      if (!nazev) return;
      radky++;
      var z = novy('div', 'nz-z'), hd = novy('div', 'nz-z-h');
      hd.setAttribute('role', 'button');
      hd.setAttribute('aria-expanded', 'false');
      hd.appendChild(novy('span', 'nz-por', text(c[1]) + '.'));
      hd.appendChild(novy('span', 'nz-dot' + (c[0].querySelector('.on') ? '' : ' nz-off')));
      var t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n', nazev);
      n.appendChild(novy('span', 'nz-m', cislo + (tag ? ' · ' + tag : '')));
      t.appendChild(n);
      var vlada = text(c[7]), hod = text(c[5]).replace(/[()]/g, ''), ochr = text(c[8]);
      var rozl = text(c[3]).replace(/\s*km2?$/, '');
      t.appendChild(novy('div', 'nz-m', [NZ_VLADY[vlada] || vlada, rozl + ' km²', hod ? 'hodnost ' + hod : '', ochr ? 'ochrana' : ''].filter(Boolean).join(' · ')));
      hd.appendChild(t);
      hd.appendChild(novy('span', 'nz-pr', nzPrestiz(text(c[4]))));
      z.appendChild(hd);
      var ak = novy('div', 'nz-akce');
      [['posta', 'Pošta'], ['rozvedka', 'Rozvědka'], ['utok', 'Útok'], ['rakety', 'Rakety'], ['konflikty', 'Konflikty'], ['zeme', 'O zemi'], ['aliance', tag ? 'Aliance ' + tag : ''], ['hrac', hrac ? 'Hráč ' + hrac : '']]
        .forEach(function (x) { if (o[x[0]] && x[1]) ak.appendChild(nzOdkaz(o[x[0]], x[1])); });
      var vlast = [].map.call(c[10] ? c[10].querySelectorAll('img') : [], function (i) { return i.getAttribute('title') || i.getAttribute('alt'); }).filter(Boolean);
      var hv = jm.querySelectorAll('img[src*="hvezda"]').length;
      if (hv) vlast.unshift('vítěz ' + hv + '× věku');
      if (vlast.length) ak.appendChild(novy('div', 'nz-vl', vlast.join(' · ')));
      z.appendChild(ak);
      hd.addEventListener('click', function () {
        var ot = z.classList.toggle('nz-o');
        hd.setAttribute('aria-expanded', ot ? 'true' : 'false');
      });
      obr.appendChild(z);
    });
    if (radky < 5) return null;

    // stránkování: odkazy „předchozí / následující“ ze stránky
    var str = novy('div', 'nz-stranky'), videno = {};
    [].forEach.call(obsah.querySelectorAll('a[href*="p=zebricek"][href*="limit="]'), function (a) {
      var h = a.getAttribute('href');
      if (videno[h] || !text(a)) return;
      videno[h] = 1;
      str.appendChild(nzOdkaz(h, text(a).replace('<', '‹').replace('>', '›')));
    });
    if (str.children.length) obr.appendChild(str);
    return obr;
  }

  function nzCislo(t) { return parseInt(String(t || '').replace(/[^\d-]/g, ''), 10) || 0; }
  function nzKc(n) { return Math.round(n).toLocaleString('cs-CZ') + ' $'; }
  function nzTis(n) { return n.toLocaleString('cs-CZ'); }
  function nzKratce(n) { return n >= 1e6 ? (n / 1e6).toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) + ' M' : n >= 10000 ? Math.round(n / 1000) + ' tis.' : nzTis(n); }
  // buňka se zemí (ikony akcí, název(#číslo), [aliance], - hráč) → odkazy a popisky
  function nzZeme(td) { return nzZemeZ([].slice.call(td.querySelectorAll('a[href]'))); }
  function nzZemeZ(odkazy) {
    var z = { o: {}, nazev: '', cislo: '', tag: '', hrac: '' };
    odkazy.forEach(function (a) {
      var h = a.getAttribute('href');
      if (/p=mail/.test(h) || /p=posta/.test(h)) z.o.posta = z.o.posta || h;
      else if (/s=utok/.test(h)) z.o.utok = h;
      else if (/s=rakety/.test(h)) z.o.rakety = h;
      else if (/s=rozvedka/.test(h)) z.o.rozvedka = h;
      else if (/p=konflikty/.test(h)) z.o.konflikty = h;
      else if (/najitzem&hid=/.test(h) && !z.nazev) { z.o.zeme = h; var x = /^(.*)\((#\d+)\)\s*$/.exec(text(a)); z.nazev = x ? x[1].trim() : text(a); z.cislo = x ? x[2] : ''; }
      else if (/najittag/.test(h) && !z.tag) { z.o.aliance = h; z.tag = text(a).replace(/^\[|\]$/g, ''); }
      else if (/hpid=/.test(h)) { z.o.hrac = h; z.hrac = text(a).replace(/^-\s*/, ''); }
    });
    return z;
  }
  function nzAkce(z, jen) {
    var ak = novy('div', 'nz-akce');
    [['posta', 'Pošta'], ['rozvedka', 'Rozvědka'], ['utok', 'Útok'], ['rakety', 'Rakety'], ['konflikty', 'Konflikty'], ['zeme', 'O zemi'],
      ['aliance', z.tag ? 'Aliance ' + z.tag : ''], ['hrac', z.hrac ? 'Hráč ' + z.hrac : '']]
      .forEach(function (x) { if (z.o[x[0]] && x[1] && (!jen || jen.indexOf(x[0]) >= 0)) ak.appendChild(nzOdkaz(z.o[x[0]], x[1])); });
    return ak;
  }
  // rozbalovací řádek: hlavička (klepnutí rozbalí) + obsah
  function nzRozbal(z, hd) {
    hd.setAttribute('role', 'button');
    hd.setAttribute('aria-expanded', 'false');
    hd.addEventListener('click', function (e) {
      if (e.target.closest('a, button, input, label')) return;
      var ot = z.classList.toggle('nz-o');
      hd.setAttribute('aria-expanded', ot ? 'true' : 'false');
    });
  }
  // políčko počtu kusů: píše do původního políčka; rychlé volby jen vloží číslo
  function nzPocet(puvodni, volby, zmena, bezNuly) {
    var box = novy('div', 'nz-pocet'), vstup = novy('input');
    vstup.type = 'text';
    vstup.setAttribute('inputmode', 'numeric');
    vstup.placeholder = '0';
    var v0 = nzCislo(puvodni.value);
    vstup.value = v0 ? nzTis(v0) : '';
    function nastav(n) {
      n = Math.max(0, n || 0);
      puvodni.value = String(n);
      puvodni.dispatchEvent(new Event('input', { bubbles: true }));
      vstup.value = n ? nzTis(n) : '';
      zmena();
    }
    vstup.addEventListener('input', function () { nastav(nzCislo(vstup.value)); });
    vstup.addEventListener('focus', function () { vstup.select(); });
    box.appendChild(vstup);
    var cipy = novy('div', 'nz-cipy nz-cipy-male');
    volby.forEach(function (v) {
      if (!v || v[1] <= 0) return;
      var b = novy('button', 'nz-chip', v[0]);
      b.type = 'button';
      b.addEventListener('click', function () { nastav(v[1]); });
      cipy.appendChild(b);
    });
    if (!bezNuly) {
      var nula = novy('button', 'nz-chip', '0');
      nula.type = 'button';
      nula.addEventListener('click', function () { nastav(0); });
      cipy.appendChild(nula);
    }
    if (cipy.children.length) box.appendChild(cipy);
    return box;
  }
  // přepínací čip místo zaškrtávátka (zapisuje do původního checkboxu)
  function nzPrepinac(popis, celyPopis, ch, zmena) {
    var b = novy('button', 'nz-chip nz-prep' + (ch.checked ? ' nz-on' : ''), popis);
    b.type = 'button';
    b.title = celyPopis;
    b.setAttribute('aria-label', celyPopis);
    b.setAttribute('aria-pressed', ch.checked ? 'true' : 'false');
    b.addEventListener('click', function () {
      ch.checked = !ch.checked;
      b.classList.toggle('nz-on', ch.checked);
      b.setAttribute('aria-pressed', ch.checked ? 'true' : 'false');
      if (zmena) zmena(ch.checked);
    });
    return b;
  }
  // údaj, který se má přečíst na první pohled (cena za kus, kolik máme)
  function nzDulezite(t) { return novy('b', 'nz-dul', t); }
  // řádek popisu složený z textu a zvýrazněných údajů: casti = ['text', ['tučně'], …]
  function nzSlozit(tag, trida, casti) {
    var el = novy(tag, trida);
    casti.forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? doc.createTextNode(c) : nzDulezite(c[0])); });
    return el;
  }

  // Světový trh – nákup zboží: řádek na zboží, počet kusů s rychlými volbami, dole cena nákupu a Koupit
  function nzSvetovyTrh(obsah) {
    var form = obsah.querySelector('form'), radky = form ? [].slice.call(form.querySelectorAll('tr.wgm-k-trh, tr[id^="wt_row_"]')) : [];
    var odesl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !odesl || radky.length < 4) return null;
    nzId(form, 'wgm-nz-trh');
    var obr = novy('div'), polozky = [], drazsi = false;
    var vysv = novy('div', 'nz-m nz-pozn', 'Cena je za kus. „i dráž“ = koupit, i když je zbylé zboží na trhu dražší.');
    obr.appendChild(vysv);
    var celkem = novy('span', 'nz-soucet'), info = novy('span', 'nz-m');
    function prepocti() {
      var sum = 0, n = 0;
      polozky.forEach(function (x) { var ks = nzCislo(x.pole.value); if (ks > 0) { n++; sum += ks * x.cena; } });
      celkem.textContent = n ? '≈ ' + nzKc(sum) : 'Nic nevybráno';
      info.textContent = n ? n + (n === 1 ? ' položka' : n < 5 ? ' položky' : ' položek') : 'zadej počet kusů';
    }
    radky.forEach(function (tr) {
      var c = tr.cells, pole = tr.querySelector('input[type=text]');
      if (c.length < 6 || !pole) return;
      var x = { nazev: text(c[0]), mame: nzCislo(text(c[1])), trh: nzCislo(text(c[2])), muzeme: nzCislo(text(c[3])), cena: nzCislo(text(c[4])), pole: pole,
        kazda: tr.querySelector('input[type=checkbox]') };
      polozky.push(x);
      // jeden řádek: vlevo název, cena za kus a kolik je na trhu; vpravo počet, „max“ a „i dráž“
      var r = novy('div', 'nz-r nz-r-trh'), t = novy('div', 'nz-r-t');
      t.appendChild(novy('div', 'nz-n', x.nazev));
      var ce = novy('div', 'nz-m');
      if (x.trh) {
        ce.appendChild(nzDulezite(nzTis(x.cena) + ' $'));
        ce.appendChild(doc.createTextNode(' · na trhu ' + nzKratce(x.trh)));
      } else ce.textContent = 'nic na prodej';
      t.appendChild(ce);
      t.appendChild(novy('div', 'nz-m', 'máme ' + nzKratce(x.mame)));
      r.appendChild(t);
      if (x.trh) {
        var ovl = novy('div', 'nz-trh-ovl');
        ovl.appendChild(nzPocet(pole, [['max ' + nzKratce(x.muzeme), x.muzeme]], prepocti, true));
        if (x.kazda) { ovl.appendChild(nzPrepinac('i dráž', 'Koupit i za vyšší cenu: ' + x.nazev, x.kazda)); drazsi = true; }
        r.appendChild(ovl);
      } else r.classList.add('nz-r-nic');
      obr.appendChild(r);
    });
    if (!drazsi) vysv.textContent = 'Cena je za kus.';
    var pata = novy('div', 'nz-pata'), sl = novy('div', 'nz-m');
    sl.appendChild(celkem); sl.appendChild(doc.createElement('br')); sl.appendChild(info);
    pata.appendChild(sl);
    pata.appendChild(nzOdeslat(form, 'Koupit', odesl));
    obr.appendChild(pata);
    prepocti();
    return obr;
  }

  // Domácí trh: jedno políčko na zboží pro Koupit i Prodat (jako ve hře), dole odhad obou cen a dvě tlačítka
  function nzDomaciTrh(obsah) {
    var form = obsah.querySelector('form'), radky = form ? [].slice.call(form.querySelectorAll('tr')) : [];
    var tl = form ? [].slice.call(form.querySelectorAll('input[type=submit][name=action]')) : [];
    var koupit = tl.filter(function (b) { return b.value === 'Koupit'; })[0], prodat = tl.filter(function (b) { return b.value === 'Prodat'; })[0];
    if (!form || !koupit || !prodat) return null;
    nzId(form, 'wgm-nz-domtrh');
    var obr = novy('div'), polozky = [];
    var celkem = novy('span', 'nz-m');
    function prepocti() {
      var k = 0, pr = 0, n = 0;
      polozky.forEach(function (x) { var ks = nzCislo(x.pole.value); if (ks > 0) { n++; k += ks * x.nakup; pr += ks * x.prodej; } });
      celkem.textContent = n ? 'koupit ≈ ' + nzKc(k) + ' · prodat ≈ ' + nzKc(pr) : 'zadej počet kusů';
    }
    radky.forEach(function (tr) {
      var c = tr.cells, pole = tr.querySelector('input[type=text]');
      if (!pole || c.length < 8) return;
      var x = { nazev: text(c[0]), mame: nzCislo(text(c[1])), trh: text(c[2]).replace(/\[.*$/, ''), mameNa: nzCislo(text(c[3])),
        prodej: nzCislo(text(c[4])), nakup: nzCislo(text(c[5])), trzni: text(c[6]), pole: pole };
      polozky.push(x);
      // jeden řádek: vlevo název a ceny, vpravo počet a pod sebou „koupit max“ / „prodat vše“
      var r = novy('div', 'nz-r nz-r-trh nz-r-dom'), t = novy('div', 'nz-r-t');
      t.appendChild(novy('div', 'nz-n', x.nazev));
      var ce = novy('div', 'nz-m');
      ce.appendChild(doc.createTextNode('koupit '));
      ce.appendChild(nzDulezite(x.nakup + ' $'));
      ce.appendChild(doc.createTextNode(' · prodat '));
      ce.appendChild(nzDulezite(x.prodej + ' $'));
      t.appendChild(ce);
      t.appendChild(novy('div', 'nz-m', 'máme ' + nzKratce(x.mame) + ' · na trhu ' + nzKratce(nzCislo(x.trh))));
      r.appendChild(t);
      var ovl = novy('div', 'nz-trh-ovl');
      ovl.appendChild(nzPocet(pole, [['koupit ' + nzKratce(x.mameNa), x.mameNa], ['prodat ' + nzKratce(x.mame), x.mame]], prepocti, true));
      r.appendChild(ovl);
      obr.appendChild(r);
    });
    if (polozky.length < 4) return null;
    var pata = novy('div', 'nz-pata');
    pata.appendChild(celkem);
    var bk = nzOdeslat(form, 'Koupit', koupit), bp = nzOdeslat(form, 'Prodat', prodat);
    bp.classList.add('nz-btn-2');
    // původní tlačítko Prodat se ptá; naše taky (při zrušení se nic neodešle)
    bp.addEventListener('click', function (e) { if (!window.confirm('Opravdu chcete prodat zboží na domácím trhu?')) e.preventDefault(); });
    pata.appendChild(bp);
    pata.appendChild(bk);
    obr.appendChild(pata);
    prepocti();
    return obr;
  }

  // Naše zprávy (tajná služba): zpráva na řádek, klepnutí otevře zprávu; filtr typu jen v telefonu, filtr aliance a mazání přes původní formuláře
  function nzNaseZpravy(obsah) {
    var form = obsah.querySelector('form[action*="tajnasez"]'), smaz = form && form.querySelector('input[type=submit][name=action]');
    var tab = form && form.querySelector('table');
    var filtrPole = obsah.querySelector('input[name="alliance_tag"]'), filtr = filtrPole && filtrPole.form;
    if (!form || !tab || !smaz) return null;
    nzId(form, 'wgm-nz-zpravy');
    var obr = novy('div');

    // řazení: odkazy ze záhlaví
    var raz = novy('div', 'nz-cipy'), ord = /[?&]orderby=(\w+)/.exec(location.search);
    [].forEach.call(tab.rows[0] ? tab.rows[0].querySelectorAll('a[href]') : [], function (a) {
      var h = a.getAttribute('href'), k = /orderby=(\w+)/.exec(h);
      raz.appendChild(nzOdkaz(h, 'Podle: ' + text(a).toLowerCase(), 'nz-chip' + ((ord ? k && k[1] === ord[1] : k && k[1] === 'time') ? ' nz-on' : '')));
    });
    obr.appendChild(raz);

    // filtr aliance (původní formulář)
    if (filtr) {
      nzId(filtr, 'wgm-nz-zpravy-filtr');
      var hl = novy('div', 'nz-hledat'), vstup = novy('input');
      vstup.type = 'text';
      vstup.placeholder = 'Zprávy jedné aliance (tag)';
      vstup.setAttribute('aria-label', 'Tag aliance');
      vstup.value = filtrPole.value;
      hl.appendChild(vstup);
      var fb = filtr.querySelector('input[type=submit][name="filter"]'), zb = filtr.querySelector('input[type=submit][name="cancelFilter"]');
      if (fb) { var b1 = nzOdeslat(filtr, 'Vypsat', fb); b1.addEventListener('click', function () { filtrPole.value = vstup.value.trim(); }); hl.appendChild(b1); }
      if (zb && filtrPole.value) { var b2 = nzOdeslat(filtr, 'Zrušit', zb); b2.classList.add('nz-btn-2'); hl.appendChild(b2); }
      obr.appendChild(hl);
    }

    var typy = {}, zpravy = [];
    var fc = novy('div', 'nz-cipy');   // filtr typu, naplní se po přečtení zpráv
    obr.appendChild(fc);
    var horni = novy('div', 'nz-odkazy');   // tlačítko režimu výběru, doplní se níž
    obr.appendChild(horni);
    [].forEach.call(tab.rows, function (r) {
      var c = r.cells;
      if (c.length < 6 || c[0].tagName === 'TH') return;
      var zob = r.querySelector('a[href*="viewspye"]'), ch = r.querySelector('input[type=checkbox]');
      var z = nzZeme(c[2]);
      if (!zob) return;
      var typ = text(c[1]), datum = text(c[0]).replace(/^(\d+\.\d+\.)\s*/, '$1 ');
      typy[typ] = (typy[typ] || 0) + 1;
      var el = novy('div', 'nz-z nz-zp'), hd = novy('div', 'nz-z-h');
      var a = nzOdkaz(zob.getAttribute('href'), '', 'nz-zp-a');
      var t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n');
      n.appendChild(novy('span', 'nz-typ' + (/vláda/.test(typ) ? ' nz-typ-v' : ''), typ));
      n.appendChild(doc.createTextNode(' ' + (z.nazev || '?')));
      n.appendChild(novy('span', 'nz-m', ' ' + z.cislo + (z.tag ? ' · ' + z.tag : '')));
      t.appendChild(n);
      t.appendChild(novy('div', 'nz-m', datum + ' · prestiž ' + nzTis(nzCislo(text(c[3])))));
      a.appendChild(t);
      hd.appendChild(a);
      if (ch) {
        var l = novy('label', 'nz-vyber'), moje = novy('input');
        moje.type = 'checkbox';
        moje.checked = ch.checked;
        moje.setAttribute('aria-label', 'Vybrat ke smazání');
        moje.addEventListener('change', function () { ch.checked = moje.checked; spocti(); });
        l.appendChild(moje);
        hd.appendChild(l);
      }
      var vic = novy('button', 'nz-vic', '⋯');
      vic.type = 'button';
      vic.setAttribute('aria-label', 'Akce se zemí');
      hd.appendChild(vic);
      el.appendChild(hd);
      el.appendChild(nzAkce(z, ['posta', 'rozvedka', 'utok', 'rakety', 'konflikty', 'zeme', 'aliance']));
      vic.addEventListener('click', function () { el.classList.toggle('nz-o'); });
      el.dataset.typ = typ;
      zpravy.push({ el: el, ch: ch });
      obr.appendChild(el);
    });
    if (!zpravy.length && !tab.rows.length) return null;
    if (!zpravy.length) obr.appendChild(novy('p', 'nz-m', 'Žádné zprávy.'));

    // filtr typu (jen v telefonu, bez požadavku)
    var nazvy = Object.keys(typy);
    if (nazvy.length > 1) {
      function vyber(typ, b) {
        zpravy.forEach(function (x) { x.el.hidden = !!typ && x.el.dataset.typ !== typ; });
        [].forEach.call(fc.children, function (c) { c.classList.toggle('nz-on', c === b); });
      }
      var vse = novy('button', 'nz-chip nz-on', 'Vše ' + zpravy.length);
      vse.type = 'button';
      vse.addEventListener('click', function () { vyber('', vse); });
      fc.appendChild(vse);
      nazvy.forEach(function (typ) {
        var b = novy('button', 'nz-chip', typ + ' ' + typy[typ]);
        b.type = 'button';
        b.addEventListener('click', function () { vyber(typ, b); });
        fc.appendChild(b);
      });
    }

    // mazání: režim výběru, pak původní tlačítko Smazat (s potvrzením)
    var pata = novy('div', 'nz-pata nz-pata-vyber'), pocet = novy('span', 'nz-m');
    function spocti() {
      var n = zpravy.filter(function (x) { return x.ch && x.ch.checked; }).length;
      pocet.textContent = n ? 'Vybráno ' + n : 'Vyber zprávy ke smazání';
      bs.disabled = !n;
    }
    var rezim = novy('button', 'nz-chip', 'Vybrat ke smazání');
    rezim.type = 'button';
    rezim.addEventListener('click', function () {
      var ano = obr.classList.toggle('nz-vybirani');
      rezim.textContent = ano ? 'Hotovo' : 'Vybrat ke smazání';
    });
    var bs = nzOdeslat(form, 'Smazat', smaz);
    bs.classList.add('nz-btn-smaz');
    bs.addEventListener('click', function (e) { if (!window.confirm('Smazat vybrané zprávy?')) e.preventDefault(); });
    pata.appendChild(pocet);
    pata.appendChild(bs);
    horni.appendChild(rezim);
    obr.appendChild(pata);
    spocti();
    return obr;
  }

  // Aliance: souhrn, členové (online, kola, spokojenost, armáda po rozbalení), bonusy; nástěnka a formuláře zůstanou původní pod tím
  var NZ_ARMADA = { tr: 'vojáci', ta: 'tanky', je: 'stíhačky', fo: 'bunkry', me: 'mechové', ag: 'agenti' };
  function nzAliance(obsah) {
    var tab = null;
    [].forEach.call(obsah.querySelectorAll('table'), function (t) { if (!tab && t.rows[0] && /Rozloha/.test(text(t.rows[0])) && /Kol/.test(text(t.rows[0]))) tab = t; });
    if (!tab) return null;
    var obr = novy('div'), clenove = [], rozl = 0, pres = 0, online = 0;
    var h1 = obsah.querySelector('h1');
    [].forEach.call(tab.rows, function (r) {
      var c = r.cells;
      if (c.length < 12 || c[0].tagName === 'TH') return;
      var z = nzZeme(c[2]);
      if (!z.nazev) return;
      var on = c[0].querySelector('.on'), off = c[0].querySelector('.off');
      var x = { z: z, on: !!on, kdy: off ? text(off) : '', rozl: nzCislo(text(c[3]).replace(/km.*$/, '')), pres: nzCislo(text(c[4])),
        hod: text(c[5]).replace(/[()]/g, ''), vlada: text(c[6]), ochr: text(c[7]).replace(/^-$/, ''),
        spok: (c[8].querySelector('img') || {}).title || text(c[8]), kola: text(c[10]),
        armada: [].map.call(c[11].querySelectorAll('img'), function (i) { var k = /img\/(\w+)\.gif/.exec(i.getAttribute('src') || ''); return { k: k ? NZ_ARMADA[k[1]] || k[1] : '', v: +i.getAttribute('height') || 0 }; }),
        op: text(c[12]), ra: text(c[13]) };
      clenove.push(x);
      rozl += x.rozl; pres += x.pres; if (x.on) online++;
    });
    if (clenove.length < 2) return null;
    var dl = novy('div', 'nz-dlazdice');
    [['Členové', clenove.length], ['Online', online], ['Rozloha', nzTis(rozl) + ' km²'], ['Prestiž', nzPrestiz(Math.round(pres / 1000) + 'k')]].forEach(function (d) {
      var k = novy('div', 'nz-dl');
      k.appendChild(novy('span', 'nz-m', d[0]));
      k.appendChild(novy('b', null, String(d[1])));
      dl.appendChild(k);
    });
    if (h1) obr.appendChild(novy('div', 'nz-nadpis', text(h1)));
    obr.appendChild(dl);
    obr.appendChild(novy('div', 'nz-sek', 'Členové'));
    clenove.forEach(function (x) {
      var el = novy('div', 'nz-z'), hd = novy('div', 'nz-z-h');
      hd.appendChild(novy('span', 'nz-dot' + (x.on ? '' : ' nz-off')));
      var t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n', x.z.nazev);
      n.appendChild(novy('span', 'nz-m', x.z.cislo + (x.z.hrac ? ' · ' + x.z.hrac : '')));
      t.appendChild(n);
      t.appendChild(novy('div', 'nz-m', [NZ_VLADY[x.vlada] || x.vlada, nzTis(x.rozl) + ' km²', nzPrestiz(Math.round(x.pres / 1000) + 'k'), x.on ? 'online' : x.kdy ? 'před ' + x.kdy : ''].filter(Boolean).join(' · ')));
      hd.appendChild(t);
      var pr = novy('div', 'nz-pr');
      pr.appendChild(doc.createTextNode(x.kola));
      pr.appendChild(novy('div', 'nz-m', 'spok. ' + x.spok));
      hd.appendChild(pr);
      el.appendChild(hd);
      var ak = nzAkce(x.z, ['posta', 'zeme', 'hrac']);
      var arm = novy('div', 'nz-armada');
      x.armada.forEach(function (a) {
        var s = novy('div', 'nz-arm'), sl = novy('i');
        sl.style.height = Math.round(Math.min(16, a.v) / 16 * 100) + '%';
        s.appendChild(sl);
        s.appendChild(novy('span', null, a.k));
        arm.appendChild(s);
      });
      ak.appendChild(novy('div', 'nz-vl', 'hodnost ' + x.hod + ' · operace ' + x.op + ' · rakety ' + x.ra + (x.ochr ? ' · ochrana ' + x.ochr : '') + ' · armáda (poměr):'));
      ak.appendChild(arm);
      el.appendChild(ak);
      nzRozbal(el, hd);
      obr.appendChild(el);
    });
    var bon = doc.getElementById('alliance-bonuses');
    if (bon) {
      obr.appendChild(novy('div', 'nz-sek', 'Alianční bonusy'));
      [].forEach.call(bon.rows, function (r) {
        if (r.cells.length < 2 || r.cells[0].tagName === 'TH') return;
        var b = novy('div', 'nz-r');
        var t = novy('div', 'nz-r-t');
        t.appendChild(novy('div', 'nz-n', text(r.cells[0])));
        t.appendChild(novy('div', 'nz-m', text(r.cells[1])));
        b.appendChild(t);
        obr.appendChild(b);
      });
    }
    // nástěnka (obsah od hráčů) a formuláře aliance zůstanou původní, pod novou obrazovkou
    var ponech = [], za = false;
    [].forEach.call(obsah.children, function (el) {
      if (el.tagName === 'H2' && /Nástěnka/i.test(text(el))) za = true;
      if (za) ponech.push(el);
    });
    obr.ponech = ponech;
    return obr;
  }

  // Pošta: zprávy zůstanou původní (obsah od hráčů), jen jako bubliny; psaní jako řádek dole, výběr ke smazání
  function nzPosta(obsah) {
    var form = doc.getElementById('enter') || obsah.querySelector('form'), posta = doc.getElementById('posta');
    var komu = form && form.querySelector('input[name="to_id"]'), zprava = form && form.querySelector('textarea[name="message"]');
    var odeslat = form && [].filter.call(form.querySelectorAll('input[type=submit][name=action]'), function (b) { return b.value === 'Odeslat'; })[0];
    var smaz = form && [].filter.call(form.querySelectorAll('input[type=submit][name=action]'), function (b) { return b.value === 'Smazat'; })[0];
    if (!form || !posta || !komu || !zprava || !odeslat || !form.contains(posta)) return null;
    nzId(form, 'enter');
    form.classList.add('wgm-nz-posta');
    var obr = novy('div');
    var filtr = /[?&]filtrid=(\d+)/.exec(location.search);
    var hor = novy('div', 'nz-odkazy');
    if (filtr) hor.appendChild(nzOdkaz('index.php?p=mail', '‹ Všechna pošta'));
    var rezim = novy('button', 'nz-chip', 'Vybrat ke smazání');
    rezim.type = 'button';
    rezim.addEventListener('click', function () {
      var ano = form.classList.toggle('nz-vybirani');
      obr.classList.toggle('nz-vybirani', ano);
      rezim.textContent = ano ? 'Hotovo' : 'Vybrat ke smazání';
    });
    if (smaz) hor.appendChild(rezim);
    obr.appendChild(hor);
    if (filtr) obr.appendChild(novy('div', 'nz-m', 'Jen komunikace se zemí #' + filtr[1]));

    // psaní: vlastní políčka píšou do původních, odesílá původní formulář (Odeslat)
    var ps = novy('div', 'nz-psani'), kv = novy('input'), tx = novy('textarea');
    kv.type = 'text';
    kv.setAttribute('inputmode', 'numeric');
    kv.placeholder = 'Komu (číslo země)';
    kv.setAttribute('aria-label', 'Komu');
    kv.value = komu.value || (filtr ? filtr[1] : '');
    if (!komu.value && filtr) komu.value = filtr[1];
    tx.placeholder = 'Zpráva';
    tx.rows = 2;
    tx.setAttribute('aria-label', 'Text zprávy');
    tx.value = zprava.value;
    kv.addEventListener('input', function () { komu.value = kv.value.trim(); });
    tx.addEventListener('input', function () { zprava.value = tx.value; });
    var bo = nzOdeslat(form, 'Odeslat', odeslat);
    bo.addEventListener('click', function (e) {
      komu.value = kv.value.trim(); zprava.value = tx.value;
      if (!komu.value || !tx.value.trim()) { e.preventDefault(); (komu.value ? tx : kv).focus(); }
    });
    var r1 = novy('div', 'nz-psani-r');
    r1.appendChild(kv);
    ps.appendChild(r1);
    var r2 = novy('div', 'nz-psani-r');
    r2.appendChild(tx);
    r2.appendChild(bo);
    ps.appendChild(r2);
    obr.appendChild(ps);

    // Odpovědět u každé zprávy: vyplní Komu (číslo z odkazu na zemi) a skočí do psaní
    [].forEach.call(posta.querySelectorAll('.zprava'), function (z) {
      var hl = z.querySelector('.zpravahead'), zem = hl && hl.querySelector('a[href*="najitzem&hid="]');
      var id = zem && /hid=(\d+)/.exec(zem.getAttribute('href'));
      if (!hl || !id || z.classList.contains('fromme') || hl.querySelector('.nz-odp')) return;
      var b = novy('button', 'nz-chip nz-odp', 'Odpovědět');
      b.type = 'button';
      b.addEventListener('click', function () { kv.value = komu.value = id[1]; tx.focus(); });
      hl.appendChild(b);
    });

    if (smaz) {
      var pata = novy('div', 'nz-pata nz-pata-vyber'), pocet = novy('span', 'nz-m');
      var bs = nzOdeslat(form, 'Smazat vybrané', smaz);
      bs.classList.add('nz-btn-smaz');
      bs.addEventListener('click', function (e) { if (!window.confirm('Smazat vybrané zprávy?')) e.preventDefault(); });
      function spocti() {
        var n = form.querySelectorAll('#posta input[type=checkbox]:checked').length;
        pocet.textContent = n ? 'Vybráno ' + n : 'Klepni na zprávy ke smazání';
        bs.disabled = !n;
      }
      posta.addEventListener('change', spocti);
      // v režimu výběru klepnutí na zprávu přepne její zaškrtávátko (jen zaškrtne)
      posta.addEventListener('click', function (e) {
        if (!form.classList.contains('nz-vybirani') || e.target.closest('a, button, input, label')) return;
        var z = e.target.closest('.zprava'), ch = z && z.querySelector('input[type=checkbox]');
        if (ch) { ch.checked = !ch.checked; spocti(); z.classList.toggle('nz-vybrana', ch.checked); }
      });
      pata.appendChild(pocet);
      pata.appendChild(bs);
      obr.appendChild(pata);
      spocti();
    }
    obr.ponech = [form];
    return obr;
  }

  // Pokroky: seznam podle stavu (lze vynalézt / chybí prostředky / máme / nesplněné), popis a cena po klepnutí
  var NZ_PK_TYP = { T: 'technologický', K: 'konstrukční', 'K-': 'konstrukční', S: 'společenský' };
  function nzCena(t) { return t.replace(/^(\d+)/, function (x) { return nzTis(parseInt(x, 10)); }); }
  function nzPokroky(obsah) {
    var tab = [].filter.call(obsah.querySelectorAll('table'), function (t) { var h = t.rows[0]; return h && /Pokrok/.test(text(h)) && /Aktuální cena/.test(text(h)); })[0];
    if (!tab) return null;
    var ali = /Aliance/.test(text(tab.rows[0]));   // Alianční pokroky: Pokrok | Aliance | Má členů | Popis | Podmínky
    var SK = [['vyn', 'Lze vynalézt'], ['chybi', 'Chybí prostředky'], ['mame', 'Máme'], ['nespl', 'Nesplněné podmínky']];
    var sk = { vyn: [], chybi: [], mame: [], nespl: [] }, vse = 0;
    [].forEach.call(tab.rows, function (tr) {
      var c = tr.cells;
      if (c.length < 5 || c[0].tagName === 'TH') return;
      var stav = c[0].querySelector('p, a'), st = text(stav), odkaz = c[0].querySelector('a[href*="pokrok="]');
      var druh = odkaz ? 'vyn' : /^Máme/.test(st) ? 'mame' : /Nedostatek/.test(st) ? 'chybi' : 'nespl';
      var cele = text(c[0]), nazev = st ? cele.slice(cele.indexOf(st) + st.length).trim() : cele;
      var typ = /\(([A-Z]-?)\)\s*$/.exec(nazev);
      if (typ) nazev = nazev.slice(0, typ.index).trim();
      var chybi = /\((Chybí[^)]*)\)/.exec(st);
      if (ali) sk[druh].push({ nazev: nazev, typ: '', popis: text(c[3]), cena: [].map.call(c[4].querySelectorAll('.imprp'), text).join(' · ') || text(c[4]),
        pozn: '', zemi: '', clenu: text(c[2]), aliance: text(c[1]), prvni: null, odkaz: odkaz, chybi: chybi ? chybi[1] : '' });
      else sk[druh].push({ nazev: nazev, typ: typ ? typ[1] : '', popis: text(c[1]), cena: nzCena(text(c[2].querySelector('.imprp') || c[2])),
        pozn: text(c[2].querySelector('.neutrtext')), zemi: text(c[3]), prvni: c[4].querySelector('a[href]'), odkaz: odkaz, chybi: chybi ? chybi[1] : '' });
      vse++;
    });
    if (vse < 5) return null;
    var obr = novy('div');
    var odk = novy('div', 'nz-odkazy');
    [].forEach.call(obsah.querySelectorAll(':scope > a[href^="index.php"]'), function (a) { if (text(a)) odk.appendChild(nzOdkaz(a.getAttribute('href'), text(a))); });
    if (odk.children.length) obr.appendChild(odk);
    var nar = /Náročnost pokroků je ([\d.,]+)/.exec(text(obsah));
    if (nar) obr.appendChild(novy('div', 'nz-m', 'Náročnost pokroků ' + nar[1].replace('.', ',') + ' (cena = základ z helpu × náročnost)'));

    // filtr podle stavu (jen v telefonu, nic se neodesílá)
    var cipy = novy('div', 'nz-cipy'), sekce = {};
    function filtr(k) {
      [].forEach.call(cipy.children, function (b) { b.classList.toggle('nz-on', b.dataset.k === k); });
      SK.forEach(function (x) { if (sekce[x[0]]) sekce[x[0]].hidden = k !== 'vse' && k !== x[0]; });
    }
    [['vse', 'Vše']].concat(SK).forEach(function (x) {
      var n = x[0] === 'vse' ? vse : sk[x[0]].length;
      if (!n) return;
      var b = novy('button', 'nz-chip', x[1] + ' ' + n);
      b.type = 'button';
      b.dataset.k = x[0];
      b.addEventListener('click', function () { filtr(x[0]); });
      cipy.appendChild(b);
    });
    obr.appendChild(cipy);
    SK.forEach(function (x) {
      if (!sk[x[0]].length) return;
      var box = novy('div');
      sekce[x[0]] = box;
      box.appendChild(novy('div', 'nz-sek', x[1]));
      sk[x[0]].forEach(function (p) {
        var z = novy('div', 'nz-z nz-pk nz-pk-' + x[0]), hd = novy('div', 'nz-z-h'), t = novy('div', 'nz-r-t');
        var n = novy('div', 'nz-n', p.nazev);
        if (p.typ) n.appendChild(novy('span', 'nz-typ', NZ_PK_TYP[p.typ] || p.typ));
        t.appendChild(n);
        t.appendChild(p.chybi ? novy('div', 'nz-m', p.chybi.replace(/^Chybí/, 'chybí'))
          : ali ? nzSlozit('div', 'nz-m', [p.aliance ? p.aliance + ' · ' : '', 'má ', [p.clenu + ' členů']])
          : nzSlozit('div', 'nz-m', [[p.cena], p.zemi ? ' · má ' + p.zemi + ' zemí' : '']));
        hd.appendChild(t);
        if (p.odkaz) {
          // původní odkaz se ptá; náš taky (při zrušení se nic neotevře)
          var a = nzOdkaz(p.odkaz.getAttribute('href'), 'Vynaleznout', 'nz-btn nz-btn-mini');
          var otazka = 'Opravdu chcete aktivovat pokrok ' + p.nazev + (p.typ ? ' (' + p.typ + ')' : '') + '?';
          a.addEventListener('click', function (e) { if (!window.confirm(otazka)) e.preventDefault(); });
          hd.appendChild(a);
        }
        z.appendChild(hd);
        var ak = novy('div', 'nz-akce');
        ak.appendChild(novy('div', 'nz-vl nz-popis', p.popis));
        ak.appendChild(novy('div', 'nz-vl', (ali ? '' : 'Cena ') + p.cena + (p.pozn ? ' ' + p.pozn : '') + (p.zemi ? ' · má ' + p.zemi + ' zemí' : '')));
        if (p.prvni) ak.appendChild(nzOdkaz(p.prvni.getAttribute('href'), 'První vynalezl ' + text(p.prvni)));
        z.appendChild(ak);
        nzRozbal(z, hd);
        box.appendChild(z);
      });
      obr.appendChild(box);
    });
    filtr('vse');
    // rušení pokroků zůstane původní (pod novou obrazovkou)
    var zrus = obsah.querySelector('select[name="zruspokroky"]'), zf = zrus && zrus.form;
    if (zf && zf.parentNode === obsah) {
      obr.ponech = [zf];
      var pz = zf.nextElementSibling;
      if (pz && /Rušení pokroků/.test(text(pz))) obr.ponech.push(pz);
    }
    return obr;
  }

  // Budovy: řádek na typ budovy (počet, podíl rozlohy), políčko „postavit“ s volbou na celé kolo; kolonizace pod tím
  function nzBudovy(obsah) {
    var form = obsah.querySelector('form.budostav');
    var post = form && [].filter.call(form.querySelectorAll('input[type=submit][name=action]'), function (b) { return b.value === 'Postavit'; })[0];
    if (!form || !post) return null;
    nzId(form, 'wgm-nz-budovy');
    var info = [].map.call(obsah.querySelectorAll(':scope > p'), text).join(' ');
    function cislo(re) { var x = re.exec(info); return x ? nzCislo(x[1]) : null; }
    var cena = cislo(/stojí\s*([\d\s ]+)\s*\$/), zaKolo = cislo(/kolo postavíš\s*([\d\s ]+)\s*budov/), naPenize = cislo(/postavení\s*([\d\s ]+)\s*budov/);
    var rozl = cislo(/rozlohu\s*([\d\s ]+)\s*km/), ruiny = cislo(/([\d\s ]+)\s*km\s*2?\s*ruin/), volne = cislo(/ruin a\s*([\d\s ]+)\s*km/);
    var obr = novy('div');
    var dl = novy('div', 'nz-dlazdice');
    function dlazdice(popis, hodnota) {
      if (hodnota === null || hodnota === undefined) return;
      var d = novy('div', 'nz-dl nz-m', popis);
      d.appendChild(novy('b', null, hodnota));
      dl.appendChild(d);
    }
    dlazdice('Cena budovy', cena !== null ? nzKc(cena) : null);
    dlazdice('Postavíš za kolo', zaKolo !== null ? nzTis(zaKolo) : null);
    dlazdice('Peníze na budovy', naPenize !== null ? nzTis(naPenize) : null);
    dlazdice('Volné území', volne !== null ? nzTis(volne) + ' km²' + (ruiny ? ' + ' + nzTis(ruiny) + ' ruin' : '') : null);
    if (dl.children.length) obr.appendChild(dl);
    if (rozl) obr.appendChild(novy('div', 'nz-sek', 'Budovy na ' + nzTis(rozl) + ' km²'));

    var pole = [], souhrn = novy('span', 'nz-m');
    function kusy(v) {
      var x = /^\s*(\d+)\s*[x*]\s*$/i.exec(v);
      return x ? parseInt(x[1], 10) * (zaKolo || 0) : nzCislo(v);
    }
    function prepocti() {
      var n = 0;
      pole.forEach(function (p) { n += kusy(p.value); });
      souhrn.textContent = n ? nzTis(n) + ' budov' + (cena ? ' ≈ ' + nzKc(n * cena) : '') + (zaKolo ? ' · ' + Math.ceil(n / zaKolo) + ' kol' : '') : 'zadej počet budov';
    }
    [].forEach.call(form.querySelectorAll('tr'), function (tr) {
      var c = tr.cells;
      if (c.length < 4 || c[0].tagName === 'TH') return;
      var nazev = text(c[1]), pozn = /\(([^)]*)\)\s*$/.exec(nazev), proc = nzProcenta(text(c[0])), puv = tr.querySelector('input[type=text]');
      var r = novy('div', 'nz-r'), t = novy('div', 'nz-r-t');
      t.appendChild(novy('div', 'nz-n', pozn ? nazev.slice(0, pozn.index).trim() : nazev));
      t.appendChild(nzSlozit('div', 'nz-m', [[nzTis(nzCislo(text(c[2])))], (proc !== null ? ' · ' + proc + ' % rozlohy' : '') + (pozn ? ' · ' + pozn[1] : '')]));
      r.appendChild(t);
      if (puv) {
        pole.push(puv);
        var st = novy('div', 'nz-stavba'), vstup = novy('input'), kolo = novy('button', 'nz-chip', 'kolo');
        vstup.type = 'text';
        vstup.placeholder = '0';
        vstup.setAttribute('aria-label', 'Postavit: ' + nazev);
        vstup.value = puv.value;
        kolo.type = 'button';
        kolo.setAttribute('aria-label', 'Stavět celé kolo: ' + nazev);
        function nastav(v) {
          puv.value = v;
          puv.dispatchEvent(new Event('input', { bubbles: true }));
          vstup.value = v;
          var k = /^(\d+)\*$/.exec(v);
          kolo.textContent = k ? k[1] + '× kolo' : 'kolo';
          kolo.classList.toggle('nz-on', !!k);
          prepocti();
        }
        vstup.addEventListener('input', function () { nastav(vstup.value.trim()); });
        vstup.addEventListener('focus', function () { vstup.select(); });
        // klepnutí: celé kolo stavebních firem (hra zná zápis „1*“), další klepnutí přidá kolo
        kolo.addEventListener('click', function () { var k = /^(\d+)\*$/.exec(puv.value); nastav((k ? parseInt(k[1], 10) + 1 : 1) + '*'); });
        st.appendChild(vstup);
        st.appendChild(kolo);
        r.appendChild(st);
      }
      obr.appendChild(r);
    });
    if (pole.length < 6) return null;
    var pata = novy('div', 'nz-pata');
    pata.appendChild(souhrn);
    pata.appendChild(nzOdeslat(form, 'Postavit', post));
    obr.appendChild(pata);
    prepocti();

    // kolonizace: počet kol volbou, odesílá původní formulář (ten se u víc než 7 kol sám zeptá)
    var fk = obsah.querySelector('form[name="prozkoumat"]'), kola = fk && fk.querySelector('input[name="kola"]');
    var vysl = fk && fk.querySelector('input[type=submit][name=action]');
    if (fk && kola && vysl) {
      pata.classList.add('nz-pata-mid');
      nzId(fk, 'wgm-nz-kolonizace');
      obr.appendChild(novy('div', 'nz-sek', 'Kolonizace'));
      var km = /objeví přibližně\s*([\d\s ,.]+)\s*km/.exec(info);
      if (km) obr.appendChild(novy('div', 'nz-m', 'Osadníci objeví asi ' + km[1].trim() + ' km² za kolo.'));
      var rk = novy('div', 'nz-r'), volby = novy('div', 'nz-volby');
      function oznac() { [].forEach.call(volby.children, function (b) { b.classList.toggle('nz-on', b.dataset.k === String(nzCislo(kola.value))); }); }
      [1, 2, 3, 5, 7, 10].forEach(function (k) {
        var b = novy('button', 'nz-chip', k + (k === 1 ? ' kolo' : k < 5 ? ' kola' : ' kol'));
        b.type = 'button';
        b.dataset.k = String(k);
        b.addEventListener('click', function () { kola.value = String(k); oznac(); });
        volby.appendChild(b);
      });
      rk.appendChild(volby);
      obr.appendChild(rk);
      var rv = novy('div', 'nz-r nz-r-konec');
      rv.appendChild(nzOdeslat(fk, 'Vyslat osadníky', vysl));
      obr.appendChild(rv);
      oznac();
    }
    return obr;
  }

  // Útok: cíl, typ útoku a generál volbami, jednotky s „vše“, síla armády nahoře; zbytek (bonusy) rozbalovací
  var NZ_UTOK = { su: 'Dobyvačný', tu: 'Dobyvačný totální', sr: 'Loupeživý', tr: 'Loupeživý totální', sn: 'Vyhlazovací', tn: 'Vyhlazovací totální',
    vp: 'Partyzánský', vb: 'Do bunkrů', zt: 'Na týl', bm: 'Bombardovat města', bt: 'Taktický nálet', nt: 'Noční tažení' };
  function nzUtok(obsah) {
    var form = obsah.querySelector('form[action*="s=strike"]'), cil = form && form.querySelector('input[name="target"]'), typ = form && form.querySelector('select[name="typ"]');
    var tl = form ? [].slice.call(form.querySelectorAll('input[type=submit][name=action]')) : [];
    var vybr = tl.filter(function (b) { return /vybran/.test(b.value); })[0], vsim = tl.filter(function (b) { return /vším/.test(b.value); })[0];
    if (!form || !cil || !typ || !vybr) return null;
    // přehled válek a smluv zatím nová obrazovka neumí: když v něm něco je, zůstane původní stránka
    var valky = doc.getElementById('war-treaties-wars');
    if (valky && valky.rows.length > 1) return null;
    nzId(form, 'wgm-nz-utok');
    var obr = novy('div');
    var odk = novy('div', 'nz-odkazy');
    [].forEach.call(obsah.querySelectorAll(':scope > a[href^="index.php"]'), function (a) { if (text(a)) odk.appendChild(nzOdkaz(a.getAttribute('href'), text(a).replace(/^Nastavení produkce /, 'Produkce ').replace(/^Nákup zboží na světovém trhu$/, 'Světový trh'))); });
    if (odk.children.length) obr.appendChild(odk);

    // síla armády
    function radek(id, re) {
      var t = doc.getElementById(id), r = t && [].filter.call(t.rows, function (tr) { return tr.cells.length > 1 && re.test(text(tr.cells[0])); })[0];
      return r ? text(r.cells[1]) : '';
    }
    var dl = novy('div', 'nz-dlazdice');
    [['Útok s bonusy', radek('war-attack-defence', /^Útok s bonusy/)], ['Obrana s bonusy', radek('war-attack-defence', /^Obrana s bonusy/)]].forEach(function (x) {
      if (!x[1]) return;
      var d = novy('div', 'nz-dl nz-m', x[0]);
      d.appendChild(novy('b', null, x[1]));
      dl.appendChild(d);
    });
    if (dl.children.length) obr.appendChild(dl);
    var bon = doc.getElementById('war-bonuses');
    if (bon) {
      var det = novy('details', 'nz-det'), sum = novy('summary', null, 'Bonusy armády');
      var celk = radek('war-bonuses', /^Celkový bonus/);
      if (celk) sum.appendChild(novy('span', 'nz-m', ' · celkem ' + celk));
      det.appendChild(sum);
      [bon, doc.getElementById('war-attack-defence')].forEach(function (t) {
        if (!t) return;
        [].forEach.call(t.rows, function (tr) {
          if (tr.cells.length < 2) return;
          var kv = novy('div', 'nz-kv');
          kv.appendChild(novy('span', null, text(tr.cells[0])));
          var minus = /minus/.test(tr.cells[1].className) || (tr.cells[1].querySelector('.minus') && !tr.cells[1].querySelector('.plus'));
          kv.appendChild(novy('span', minus ? 'nz-moc' : null, text(tr.cells[1])));
          det.appendChild(kv);
        });
      });
      obr.appendChild(det);
    }

    // cíl
    obr.appendChild(novy('div', 'nz-sek', 'Cíl'));
    var hl = novy('div', 'nz-hledat'), vstup = novy('input');
    vstup.type = 'text';
    vstup.setAttribute('inputmode', 'numeric');
    vstup.placeholder = 'Číslo země';
    vstup.setAttribute('aria-label', 'Číslo napadené země');
    vstup.value = cil.value;
    vstup.addEventListener('input', function () { cil.value = vstup.value.replace(/\D/g, ''); souhrn(); });
    hl.appendChild(vstup);
    obr.appendChild(hl);

    // typ útoku
    obr.appendChild(novy('div', 'nz-sek', 'Typ útoku'));
    var typy = novy('div', 'nz-volby');
    function oznacTyp() { [].forEach.call(typy.children, function (b) { b.classList.toggle('nz-on', b.dataset.k === typ.value); }); souhrn(); }
    [].forEach.call(typ.options, function (o) {
      var b = novy('button', 'nz-chip', NZ_UTOK[o.value] || text(o));
      b.type = 'button';
      b.dataset.k = o.value;
      b.title = text(o);
      b.addEventListener('click', function () { typ.value = o.value; typ.dispatchEvent(new Event('change', { bubbles: true })); oznacTyp(); });
      typy.appendChild(b);
    });
    obr.appendChild(typy);

    // generál (radio mimo formulář; hra ho přepisuje do skrytého pole genatt)
    var genatt = form.querySelector('input[name="genatt"]'), gt = doc.getElementById('war-attack-generals');
    var gr = gt ? [].slice.call(gt.querySelectorAll('input[type=radio][name="general"]')) : [];
    if (genatt && gr.length) {
      obr.appendChild(novy('div', 'nz-sek', 'Útočný generál'));
      var gv = novy('div', 'nz-volby');
      gr.forEach(function (r) {
        var tr = r.closest('tr'), c = tr.cells;
        var jm = [].map.call(tr.querySelectorAll('strong, b'), text).join(' / ');
        var b = novy('button', 'nz-chip', jm + (c[2] ? ' · ' + text(c[2]) : ''));
        b.type = 'button';
        b.dataset.k = r.value;
        b.addEventListener('click', function () { r.checked = true; genatt.value = r.value; oznacGen(); });
        gv.appendChild(b);
      });
      function oznacGen() { [].forEach.call(gv.children, function (b) { b.classList.toggle('nz-on', b.dataset.k === genatt.value); }); }
      obr.appendChild(gv);
      oznacGen();
    }

    // jednotky
    obr.appendChild(novy('div', 'nz-sek', 'Jednotky (síla útok/obrana)'));
    [].forEach.call(form.querySelectorAll('tr'), function (tr) {
      var c = tr.cells, pole = tr.querySelector('input[type=text][name^="a"]');
      if (!pole || c.length < 3) return;
      var max = nzCislo((/z\s*([\d\s ]+)/.exec(text(c[2])) || [])[1]);
      var r = novy('div', 'nz-r nz-r-sl'), t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n', text(c[0]));
      n.appendChild(novy('span', 'nz-m', ' · ' + text(c[1]) + ' · máme ' + nzTis(max)));
      t.appendChild(n);
      r.appendChild(t);
      r.appendChild(nzPocet(pole, [['vše ' + nzTis(max), max]], function () {}));
      obr.appendChild(r);
    });

    var pata = novy('div', 'nz-pata'), popis = novy('span', 'nz-m');
    function souhrn() {
      var t = typ.options[typ.selectedIndex];
      popis.textContent = (cil.value ? 'na #' + cil.value : 'zadej cíl') + ' · ' + (t ? NZ_UTOK[t.value] || text(t) : '');
    }
    function potvrd(e, cim) {
      cil.value = vstup.value.replace(/\D/g, '');
      if (!cil.value) { e.preventDefault(); vstup.focus(); return; }
      var t = typ.options[typ.selectedIndex];
      if (!window.confirm('Zaútočit na zemi #' + cil.value + ' (' + (t ? text(t) : '') + ') ' + cim + '?')) e.preventDefault();
    }
    pata.appendChild(popis);
    if (vsim) {
      var bv = nzOdeslat(form, 'Vším', vsim);
      bv.classList.add('nz-btn-2');
      bv.addEventListener('click', function (e) { potvrd(e, 'všemi jednotkami'); });
      pata.appendChild(bv);
    }
    var bz = nzOdeslat(form, 'Zaútočit', vybr);
    bz.addEventListener('click', function (e) { potvrd(e, 'vybranými jednotkami'); });
    pata.appendChild(bz);
    obr.appendChild(pata);
    oznacTyp();
    return obr;
  }

  // Generálové: karta na generála (schopnosti, úroveň s postupem), úkol Útok / Obrana / Dotace přepínačem
  var NZ_GEN_UR = [0, 5000, 10000, 20000, 50000, 100000, 200000, 400000];
  function nzGeneralove(obsah) {
    var tab = doc.getElementById('war-generals'), form = tab && tab.closest('form');
    if (!form) return null;
    var tl = [].slice.call(form.querySelectorAll('input[type=submit][name=action]'));
    var ukoly = tl.filter(function (b) { return /úkoly/.test(b.value); })[0], prop = tl.filter(function (b) { return b.value === 'Propustit'; })[0];
    var zmena = tl.filter(function (b) { return /schopnost/.test(b.value); })[0];
    if (!ukoly) return null;
    nzId(form, 'wgm-nz-generalove');
    var obr = novy('div'), prep = [], pocet = 0;
    var ROLE = [['utocny', 'Útok'], ['obranny', 'Obrana'], ['dotovany', 'Dotace']];
    var stav = novy('span', 'nz-m'), puvodne = '';
    function klic() { return prep.map(function (x) { return x.r.checked ? 1 : 0; }).join(''); }
    function obnov() {
      prep.forEach(function (x) { x.b.classList.toggle('nz-on', x.r.checked); x.b.setAttribute('aria-pressed', x.r.checked ? 'true' : 'false'); });
      var zm = klic() !== puvodne;
      stav.textContent = zm ? 'Úkoly změněné, ulož je' : 'Úkol vybereš u každého generála';
      stav.classList.toggle('nz-malo', zm);
    }
    [].forEach.call(tab.rows, function (tr) {
      var c = tr.cells, jm = tr.querySelector('a[href*="task=rename"]');
      if (!jm || c.length < 8) return;
      pocet++;
      var ur = nzCislo(text(c[5])), zk = nzCislo(text(c[6])), vyb = tr.querySelector('input[name="vybrany"]');
      var g = novy('div', 'nz-gen'), hd = novy('div', 'nz-r-t'), n = novy('div', 'nz-n', text(jm));
      n.appendChild(novy('span', 'nz-m', ' · úroveň ' + ur));
      hd.appendChild(n);
      var dalsi = NZ_GEN_UR[ur], pred = NZ_GEN_UR[ur - 1] || 0;
      var bar = novy('div', 'nz-bar' + (dalsi ? '' : ' nz-plny')), i = novy('i');
      i.style.width = (dalsi ? Math.max(2, Math.min(100, (zk - pred) / (dalsi - pred) * 100)) : 100) + '%';
      bar.appendChild(i);
      hd.appendChild(bar);
      hd.appendChild(nzSlozit('div', 'nz-m', [[nzTis(zk)], ' zkušeností' + (dalsi ? ' · na ' + (ur + 1) + '. úroveň ' + nzTis(dalsi) : ' · nejvyšší úroveň')]));
      g.appendChild(hd);
      [].forEach.call(c[4].querySelectorAll('b'), function (b) {
        var d = b.nextSibling, s = novy('div', 'nz-sch');
        s.appendChild(novy('b', null, text(b)));
        if (d && d.nodeType === 3 && d.nodeValue.trim()) s.appendChild(novy('span', null, ' ' + d.nodeValue.trim().replace(/^\(|\)$/g, '')));
        g.appendChild(s);
      });
      var role = novy('div', 'nz-role');
      role.setAttribute('role', 'group');
      role.setAttribute('aria-label', 'Úkol generála ' + text(jm));
      ROLE.forEach(function (x) {
        var r = tr.querySelector('input[type=radio][name="' + x[0] + '"]');
        if (!r) return;
        var b = novy('button', null, x[1]);
        b.type = 'button';
        b.addEventListener('click', function () { r.checked = true; obnov(); });
        prep.push({ r: r, b: b });
        role.appendChild(b);
      });
      g.appendChild(role);
      var ak = novy('div', 'nz-odkazy');
      ak.appendChild(nzOdkaz(jm.getAttribute('href'), 'Přejmenovat'));
      if (vyb && zmena) {
        var bz = nzOdeslat(form, 'Změnit schopnost', zmena);
        bz.className = 'nz-chip';
        bz.addEventListener('click', function () { vyb.checked = true; });
        ak.appendChild(bz);
      }
      if (vyb && prop) {
        var bp = nzOdeslat(form, 'Propustit', prop);
        bp.className = 'nz-chip nz-chip-smaz';
        bp.addEventListener('click', function (e) {
          if (!window.confirm('Opravdu propustit generála ' + text(jm) + ' (' + [].map.call(c[4].querySelectorAll('b'), text).join(' / ') + ', úroveň ' + ur + ')?')) { e.preventDefault(); return; }
          vyb.checked = true;
        });
        ak.appendChild(bp);
      }
      g.appendChild(ak);
      obr.appendChild(g);
    });
    if (!pocet) return null;
    puvodne = klic();
    var pata = novy('div', 'nz-pata');
    pata.appendChild(stav);
    pata.appendChild(nzOdeslat(form, 'Uložit úkoly', ukoly));
    obr.appendChild(pata);
    obnov();
    // přehled schopností a nápověda zůstanou původní pod novou obrazovkou
    obr.ponech = [];
    for (var el = form.nextElementSibling; el; el = el.nextElementSibling) if (el.tagName !== 'SCRIPT' && el.tagName !== 'BR') obr.ponech.push(el);
    return obr;
  }

  // Stránky, kde hra při klepnutí na tlačítko nejdřív ověří pravidla aliance (její skript na původním tlačítku,
  // varování ukáže v tabulce .passive-rules): nová obrazovka jen vyplňuje pole, odesílá se původním tlačítkem,
  // které zůstane vidět pod ní (zbytek formuláře se skryje), takže kontrola běží jako dřív.
  function nzPuvodniTlacitka(form, nechat) {
    form.classList.add('wgm-nz-tlform');
    nzJen(form, nechat);
    nechat.forEach(function (n) { if (n && n.matches('input[type=submit]')) n.classList.add('nz-tl-puv'); });
  }
  // v kontejneru skryje vše kromě daných prvků (a cesty k nim); jen třídy, nic se nepřesouvá
  function nzJen(kont, nechat) {
    nechat = nechat.filter(Boolean);
    (function projdi(el) {
      [].forEach.call(el.children, function (c) {
        if (nechat.indexOf(c) >= 0) return;
        if (nechat.some(function (n) { return c.contains(n); })) projdi(c);
        else c.classList.add('nz-skryt');
      });
    })(kont);
  }
  function nzDlazdice(polozky) {
    var dl = novy('div', 'nz-dlazdice');
    polozky.forEach(function (x) {
      if (x[1] === null || x[1] === undefined || x[1] === '') return;
      var d = novy('div', 'nz-dl nz-m', x[0]);
      d.appendChild(novy('b', null, x[1]));
      dl.appendChild(d);
    });
    return dl;
  }
  function nzCilPole(puvodni, zmena) {
    var hl = novy('div', 'nz-hledat'), vstup = novy('input');
    vstup.type = 'text';
    vstup.setAttribute('inputmode', 'numeric');
    vstup.placeholder = 'Číslo země';
    vstup.setAttribute('aria-label', 'Číslo cílové země');
    vstup.value = puvodni.value;
    vstup.addEventListener('input', function () { puvodni.value = vstup.value.replace(/\D/g, ''); zmena(); });
    hl.appendChild(vstup);
    return hl;
  }

  // Operace rozvědky: cíl, počet agentů, operace jako volby se stupněm nebezpečnosti (3 původní rozbalovací seznamy)
  function nzOperace(obsah) {
    var form = obsah.querySelector('form[name="tajsluzba"]'), cil = form && form.querySelector('input[name="target"]');
    var agnt = form && form.querySelector('input[name="vyslatagnt"]'), tl = form && form.querySelector('input[type=submit][name=action]');
    var sel = form ? [['typsp', 'Špionážní'], ['typsa', 'Sabotážní'], ['typlo', 'Loupeživé']].map(function (x) { return { s: form.querySelector('select[name="' + x[0] + '"]'), nazev: x[1] }; }).filter(function (x) { return x.s; }) : [];
    if (!form || !cil || !agnt || !tl || sel.length < 2) return null;
    var t = text(obsah), obr = novy('div');
    function c(re) { var x = re.exec(t); return x ? nzTis(nzCislo(x[1])) : null; }
    var agenti = nzCislo((/Agentů:\s*([\d\s ]+)/.exec(t) || [])[1]);
    obr.appendChild(nzDlazdice([['Operací dnes', c(/uskutečnit\s*([\d\s ]+)\s*operac/)], ['Agentů', c(/Agentů:\s*([\d\s ]+)/)],
      ['Agentů na kartičku', c(/kartičku.*?:\s*([\d\s ]+)/)], ['Síla rozvědky', c(/Síla naší rozvědky.*?:\s*([\d\s ]+)/)]]));
    var souhrn = novy('div', 'nz-souhrn');
    function obnov() {
      var vyb = null;
      sel.forEach(function (x) { if (x.s.value !== '0' && x.s.selectedIndex > 0) vyb = x.s.options[x.s.selectedIndex]; });
      [].forEach.call(obr.querySelectorAll('.nz-op'), function (b) { b.classList.toggle('nz-on', !!vyb && b.dataset.s === vyb.parentNode.name && b.dataset.k === vyb.value); });
      souhrn.textContent = (vyb ? text(vyb).replace(/\s*\(\d\)$/, '') : 'Vyber operaci') + ' · ' + (cil.value ? 'cíl #' + cil.value : 'zadej cíl') + ' · ' + nzTis(nzCislo(agnt.value)) + ' agentů';
    }
    obr.appendChild(novy('div', 'nz-sek', 'Cíl'));
    obr.appendChild(nzCilPole(cil, obnov));
    obr.appendChild(novy('div', 'nz-sek', 'Vyslat agentů'));
    var ra = novy('div', 'nz-r nz-r-sl');
    ra.appendChild(nzPocet(agnt, [['všichni ' + nzTis(agenti), agenti]], obnov));
    obr.appendChild(ra);
    sel.forEach(function (x) {
      obr.appendChild(novy('div', 'nz-sek', x.nazev));
      var v = novy('div', 'nz-volby');
      [].forEach.call(x.s.options, function (o) {
        if (o.value === '0') return;
        var m = /^(.*?)\s*\((\d)\)\s*$/.exec(text(o));
        var b = novy('button', 'nz-chip nz-op', m ? m[1] : text(o));
        b.type = 'button';
        b.dataset.s = x.s.name;
        b.dataset.k = o.value;
        if (m) {
          var n = novy('span', 'nz-neb nz-neb-' + m[2], m[2]);
          n.title = 'Nebezpečnost ' + m[2] + ' z 6';
          b.appendChild(n);
        }
        // vybraná operace: v jejím seznamu se vybere, ostatní seznamy se vrátí na „---------“
        b.addEventListener('click', function () {
          sel.forEach(function (y) { y.s.value = y.s === x.s ? o.value : '0'; y.s.dispatchEvent(new Event('change', { bubbles: true })); });
          obnov();
        });
        v.appendChild(b);
      });
      obr.appendChild(v);
    });
    obr.appendChild(novy('div', 'nz-m nz-pozn', 'Číslo u operace je nebezpečnost (1 až 6); roste s ubývajícími operacemi.'));
    obr.appendChild(souhrn);
    obnov();
    nzPuvodniTlacitka(form, [tl, form.querySelector('.passive-rules')]);
    obr.ponech = [form];
    return obr;
  }

  // Rakety: cíl a druh rakety kartou (počet, účinek); odpálit / zničit původními tlačítky (kontrola pravidel aliance)
  function nzRakety(obsah) {
    var form = obsah.querySelector('form[name="rakety"]'), tab = doc.getElementById('war-rockets'), cil = form && form.querySelector('input[name="target"]');
    var tl = form ? [].slice.call(form.querySelectorAll('input[type=submit][name=action]')) : [];
    if (!form || !tab || !cil || !tl.length) return null;
    var obr = novy('div'), druhy = [], souhrn = novy('div', 'nz-souhrn');
    function obnov() {
      var vyb = druhy.filter(function (d) { return d.r && d.r.checked; })[0];
      druhy.forEach(function (d) { d.b.classList.toggle('nz-on', d === vyb); d.b.setAttribute('aria-pressed', d === vyb ? 'true' : 'false'); });
      souhrn.textContent = (vyb ? vyb.nazev : 'Vyber raketu') + ' · ' + (cil.value ? 'cíl #' + cil.value : 'zadej cíl');
    }
    obr.appendChild(novy('div', 'nz-sek', 'Cíl'));
    obr.appendChild(nzCilPole(cil, obnov));
    obr.appendChild(novy('div', 'nz-sek', 'Raketa'));
    var rows = [].slice.call(tab.rows);
    rows.forEach(function (tr, i) {
      var l = tr.querySelector('td.l:not(.descr)'), kus = l && l.querySelector('strong');
      if (!l || !kus) return;
      var popis = rows[i + 1] ? text(rows[i + 1].querySelector('.descr')).replace(/^\(|\)$/g, '') : '';
      var d = { nazev: text(l).replace(/\s*\(\s*\d+\s*\)\s*$/, ''), pocet: nzCislo(text(kus)), r: tr.querySelector('input[type=radio][name="druh"]') };
      d.b = novy('button', 'nz-raketa');
      d.b.type = 'button';
      var h = novy('div', 'nz-n', d.nazev);
      h.appendChild(nzSlozit('span', 'nz-m', [' · ', [d.pocet + ' ks']]));
      d.b.appendChild(h);
      if (popis) d.b.appendChild(novy('div', 'nz-m', popis));
      d.b.disabled = !d.r;
      d.b.addEventListener('click', function () { if (d.r) { d.r.checked = true; obnov(); } });
      druhy.push(d);
      obr.appendChild(d.b);
    });
    if (!druhy.length) return null;
    obr.appendChild(souhrn);
    obnov();
    nzPuvodniTlacitka(form, tl.concat([form.querySelector('.passive-rules')]));
    obr.ponech = [form];
    return obr;
  }

  // krokovač procent (−/+ po 5) nad původním políčkem
  function nzKrokovac(puvodni, popis, zmena) {
    var st = novy('div', 'nz-st'), minus = novy('button', null, '−'), pole = novy('input'), pl = novy('button', null, '+');
    function hodnota() { return parseInt(String(puvodni.value).replace(/\D/g, ''), 10) || 0; }
    minus.type = pl.type = 'button';
    minus.setAttribute('aria-label', 'Méně: ' + popis);
    pl.setAttribute('aria-label', 'Více: ' + popis);
    pole.type = 'text';
    pole.setAttribute('inputmode', 'numeric');
    pole.setAttribute('aria-label', popis + ' %');
    function nastav(v) {
      v = Math.max(0, Math.min(100, v));
      puvodni.value = String(v);
      puvodni.dispatchEvent(new Event('input', { bubbles: true }));
      pole.value = String(v);
      st.classList.toggle('nz-nula', v === 0);
      zmena();
    }
    pole.value = String(hodnota());
    st.classList.toggle('nz-nula', hodnota() === 0);
    minus.addEventListener('click', function () { var v = hodnota(); nastav(v % 5 ? v - v % 5 : v - 5); });
    pl.addEventListener('click', function () { var v = hodnota(); nastav(v - v % 5 + 5); });
    pole.addEventListener('input', function () { nastav(parseInt(pole.value.replace(/\D/g, ''), 10) || 0); });
    pole.addEventListener('focus', function () { pole.select(); });
    st.appendChild(minus); st.appendChild(pole); st.appendChild(pl);
    return st;
  }

  // Továrny: rozdělení výroby krokovačem, u jednotky máme / cena v dílech / výroba příští kolo; bonusy rozbalovací
  function nzTovarny(obsah) {
    var form = obsah.querySelector('form[name="nastavit"]'), tl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !tl || !/Jednotky/.test(text(form.querySelector('tr')))) return null;
    nzId(form, 'wgm-nz-tovarny');
    var obr = novy('div'), pole = [];
    var info = /Našich\s*([\d\s ]+)\s*továren\s*vyrábí\s*([\d\s ]+)\s*dílů/.exec(text(obsah));
    if (info) obr.appendChild(novy('div', 'nz-m', nzTis(nzCislo(info[1])) + ' továren vyrobí ' + nzTis(nzCislo(info[2])) + ' dílů za kolo'));
    var soucet = novy('span', 'nz-soucet'), zbyva = novy('span', 'nz-m');
    function prepocti() {
      var sum = 0;
      pole.forEach(function (p) { sum += nzCislo(p.value); });
      soucet.textContent = 'Součet ' + sum + ' %';
      soucet.className = 'nz-soucet ' + (sum === 100 ? 'nz-ok' : sum > 100 ? 'nz-moc' : 'nz-malo');
      zbyva.textContent = sum === 100 ? 'továrny rozdělené celé' : sum > 100 ? 'o ' + (sum - 100) + ' % víc, než jde' : 'zbývá ' + (100 - sum) + ' %';
    }
    [].forEach.call(form.querySelectorAll('tr'), function (tr) {
      var c = tr.cells, p = tr.querySelector('input[type=text]');
      if (!p || c.length < 7) return;
      pole.push(p);
      var nazev = text(c[0]), sila = /\(([^)]*)\)\s*$/.exec(nazev);
      var r = novy('div', 'nz-r'), t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n', sila ? nazev.slice(0, sila.index).trim() : nazev);
      var prod = text(c[4]);
      if (/^\+/.test(prod)) n.appendChild(novy('span', 'nz-plus', prod.split('/')[0].trim().replace(/,0$/, '') + '/kolo'));
      t.appendChild(n);
      t.appendChild(nzSlozit('div', 'nz-m', ['máme ', [nzTis(nzCislo(text(c[2])))], ' · ' + text(c[1]) + ' dílů/ks' + (sila ? ' · síla ' + sila[1] : '') + ' · max. zisk ', [text(c[3]).replace('$', ' $')]]));
      r.appendChild(t);
      r.appendChild(nzKrokovac(p, nazev, prepocti));
      obr.appendChild(r);
    });
    if (pole.length < 2) return null;
    var bon = [].filter.call(form.querySelectorAll('table'), function (x) { return /Bonus k produkci/.test(text(x.rows[0])); })[0];
    if (bon) {
      var det = novy('details', 'nz-det');
      det.appendChild(novy('summary', null, 'Bonusy k produkci (továrny vše / mechy / kasárny)'));
      [].forEach.call(bon.rows, function (tr) {
        if (tr.querySelector('th')) return;
        var kv = novy('div', 'nz-kv');
        kv.appendChild(novy('span', null, text(tr.cells[0])));
        kv.appendChild(novy('span', null, [].slice.call(tr.cells, 1).map(text).join(' / ')));
        det.appendChild(kv);
      });
      obr.appendChild(det);
    }
    var pata = novy('div', 'nz-pata'), sl = novy('div', 'nz-m');
    sl.appendChild(soucet);
    sl.appendChild(doc.createElement('br'));
    sl.appendChild(zbyva);
    pata.appendChild(sl);
    pata.appendChild(nzOdeslat(form, 'Uložit rozdělení', tl));
    obr.appendChild(pata);
    prepocti();
    return obr;
  }

  // Konflikty: výběr přehledu volbami, hledání podle země / aliance, útoky jako řádky (kdo → koho, typ, výsledek)
  function nzKonflikty(obsah) {
    var form = [].filter.call(obsah.querySelectorAll('form'), function (f) { return f.querySelector('input[name="spec"]'); })[0];
    var tl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !tl) return null;
    nzId(form, 'wgm-nz-konflikty');
    var obr = novy('div'), spec = {};
    [].forEach.call(form.querySelectorAll('input[name="spec"]'), function (r) { spec[r.value] = r; });
    var zUrl = /[?&]spec=(\d+)/.exec(location.search), akt = zUrl ? zUrl[1] : (form.querySelector('input[name="spec"]:checked') || {}).value;
    var v = novy('div', 'nz-volby');
    ['1', '2', '3', '4', '5'].forEach(function (k) {
      if (!spec[k]) return;
      var l = form.querySelector('label[for="' + spec[k].id + '"]');
      var b = nzOdeslat(form, text(l) || k, tl);
      b.className = 'nz-chip' + (akt === k ? ' nz-on' : '');
      b.addEventListener('click', function () { spec[k].checked = true; });
      v.appendChild(b);
    });
    obr.appendChild(v);
    // hledání podle země a aliance (spec 6 a 8); vlastní políčka píšou do původních
    var det = novy('details', 'nz-det');
    det.appendChild(novy('summary', null, 'Konflikty země nebo aliance'));
    [['6', 'land_6', 'hours_6', 'Číslo země'], ['8', 'ali_8', 'hours_8', 'Tag aliance']].forEach(function (x) {
      var co = form.querySelector('input[name="' + x[1] + '"]'), hod = form.querySelector('input[name="' + x[2] + '"]');
      if (!spec[x[0]] || !co || !hod) return;
      var r = novy('div', 'nz-hledat'), a = novy('input'), h = novy('input');
      a.type = h.type = 'text';
      a.placeholder = x[3];
      a.setAttribute('aria-label', x[3]);
      if (x[0] === '6') a.setAttribute('inputmode', 'numeric');
      h.setAttribute('inputmode', 'numeric');
      h.setAttribute('aria-label', 'Za posledních hodin (nejvýš 72)');
      h.className = 'nz-hod';
      a.value = co.value;
      h.value = hod.value;
      a.addEventListener('input', function () { co.value = a.value.trim(); });
      h.addEventListener('input', function () { hod.value = h.value.replace(/\D/g, ''); });
      r.appendChild(a);
      r.appendChild(h);
      r.appendChild(novy('span', 'nz-m nz-h', 'h'));
      var b = nzOdeslat(form, 'Vypsat', tl);
      b.addEventListener('click', function () { spec[x[0]].checked = true; co.value = a.value.trim(); hod.value = h.value.replace(/\D/g, ''); });
      r.appendChild(b);
      det.appendChild(r);
    });
    if (spec['6'] && (akt === '6' || akt === '8')) det.open = true;
    obr.appendChild(det);

    // výsledky
    var tab = [].filter.call(obsah.querySelectorAll('table'), function (x) { return !form.contains(x) && x.rows.length && x.rows[0].cells.length === 4 && x.querySelector('img[alt*="útok"]'); })[0];
    if (!tab) { obr.appendChild(novy('div', 'nz-m nz-pozn', 'Žádné útoky k zobrazení.')); return obr; }
    var typy = {}, radky = [], ok = 0;
    var fc = novy('div', 'nz-cipy');
    var souhrn = novy('div', 'nz-sek');
    obr.appendChild(souhrn);
    obr.appendChild(fc);
    [].forEach.call(tab.rows, function (tr) {
      var c = tr.cells;
      if (c.length !== 4) return;
      var img = c[1].querySelector('img'), usp = !!img && /^Úspěšný/.test(img.alt);
      if (usp) ok++;
      var sip = [].filter.call(c[2].childNodes, function (n) { return n.nodeType === 3 && /--->/.test(n.nodeValue); })[0];
      var odk = [].slice.call(c[2].querySelectorAll('a[href]'));
      var pred = sip ? odk.filter(function (a) { return sip.compareDocumentPosition(a) & 2; }) : odk, po = sip ? odk.filter(function (a) { return sip.compareDocumentPosition(a) & 4; }) : [];
      var u = nzZemeZ(pred), o = nzZemeZ(po), pr = text(c[2]).match(/\d+k pr\./g) || [];
      var typSp = c[3].querySelector('span'), typ = text(typSp), vysl = text(c[3]).slice(typ.length).trim();
      var cas = [].map.call(c[0].childNodes, function (n) { return n.textContent.trim(); }).filter(Boolean).join(' ');
      typy[typ] = (typy[typ] || 0) + 1;
      var z = novy('div', 'nz-z nz-kf'), hd = novy('div', 'nz-z-h'), t = novy('div', 'nz-r-t');
      hd.appendChild(novy('span', 'nz-vys ' + (usp ? 'nz-vys-ok' : 'nz-vys-ne'), usp ? '✓' : '✗'));
      var n = novy('div', 'nz-n', (u.nazev || '?') + ' → ' + (o.nazev || '?'));
      t.appendChild(n);
      t.appendChild(nzSlozit('div', 'nz-m', [[cas, typ].filter(Boolean).join(' · ') + (vysl ? ' · ' : ''), vysl ? [vysl] : '']));
      hd.appendChild(t);
      z.appendChild(hd);
      var ak = novy('div', 'nz-akce');
      [[u, 'Útočník', pr[0]], [o, 'Obránce', pr[1]]].forEach(function (x) {
        if (!x[0].nazev) return;
        ak.appendChild(novy('div', 'nz-vl', x[1] + ': ' + x[0].nazev + ' ' + x[0].cislo + (x[0].tag ? ' [' + x[0].tag + ']' : '') + (x[2] ? ' · ' + x[2].replace('k pr.', ' k prestiže') : '')));
        var a = nzAkce(x[0], ['posta', 'zeme', 'aliance']);
        while (a.firstChild) ak.appendChild(a.firstChild);
      });
      z.appendChild(ak);
      nzRozbal(z, hd);
      z.dataset.typ = typ;
      radky.push(z);
      obr.appendChild(z);
    });
    souhrn.textContent = radky.length + ' útoků · ' + ok + ' úspěšných';
    // filtr podle typu útoku (jen v telefonu)
    var klice = Object.keys(typy);
    if (klice.length > 1) {
      function filtr(k) {
        [].forEach.call(fc.children, function (b) { b.classList.toggle('nz-on', b.dataset.k === k); });
        radky.forEach(function (z) { z.hidden = k !== '' && z.dataset.typ !== k; });
      }
      [['', 'Vše ' + radky.length]].concat(klice.map(function (k) { return [k, k + ' ' + typy[k]]; })).forEach(function (x) {
        var b = novy('button', 'nz-chip', x[1]);
        b.type = 'button';
        b.dataset.k = x[0];
        b.addEventListener('click', function () { filtr(x[0]); });
        fc.appendChild(b);
      });
      filtr('');
    }
    return obr;
  }

  // odkazy jako volby; zvýrazní ten, který odpovídá aktuální adrese (stejné parametry)
  function nzOdkazyVolby(odkazy, popis, ignor) {
    ignor = ['p', 's', 'limit'].concat(ignor || []);
    var v = novy('div', 'nz-cipy'), q = location.search;
    function par(h) { var o = {}; (h.split('?')[1] || '').split('&').forEach(function (x) { var k = x.split('='); if (k[0]) o[k[0]] = decodeURIComponent(k[1] || ''); }); return o; }
    var ted = par(q), nej = null, skore = -1;
    odkazy.forEach(function (a) {
      var h = a.getAttribute('href'), p = par(h), shoda = Object.keys(p).every(function (k) { return ted[k] === p[k]; }) && Object.keys(ted).filter(function (k) { return ignor.indexOf(k) < 0 && !(k in p); }).length === 0;
      var b = nzOdkaz(h, popis ? popis(a) : text(a));
      if (shoda && Object.keys(p).length > skore) { nej = b; skore = Object.keys(p).length; }
      v.appendChild(b);
    });
    if (nej) nej.classList.add('nz-on');
    return v;
  }

  // Archiv: druhy archivu a filtr zpráv jako volby; záznamy (původní prvky) jako karty pod tím
  function nzArchiv(obsah) {
    var tab = obsah.querySelector('table.vis_tbl'), odk = [].slice.call(obsah.querySelectorAll('a[href*="p=archiv"]'));
    if (!tab || !tab.rows.length || !/Čas/.test(text(tab.rows[0]))) return null;
    var obr = novy('div');
    // skupiny odkazů podle rodiče: 1. druh archivu (vlastní, parťáka, alianční), 2. druh zpráv
    var skup = [];
    odk.forEach(function (a) {
      if (/limit=/.test(a.getAttribute('href')) || a.closest('table')) return;
      var g = skup.filter(function (x) { return x.p === a.parentNode; })[0];
      if (!g) { g = { p: a.parentNode, a: [] }; skup.push(g); }
      g.a.push(a);
    });
    skup.forEach(function (g, i) {
      if (g.a.length < 2) return;
      obr.appendChild(i ? nzOdkazyVolby(g.a, function (a) { return text(a) === 'Celý archiv' ? 'Vše' : text(a); }) : nzOdkazyVolby(g.a, null, ['typ']));
    });
    var dalsi = odk.filter(function (a) { return /limit=/.test(a.getAttribute('href')); }).pop();
    tab.classList.add('wgm-nz-archiv');
    var nechat = [tab];
    if (dalsi) { dalsi.parentNode.classList.add('wgm-nz-stranky'); nechat.push(dalsi.parentNode); }
    // tabulka bývá v obalu (div), ten zůstane a v něm jen tabulka a stránkování
    var obal = tab;
    while (obal.parentNode && obal.parentNode !== obsah) obal = obal.parentNode;
    if (obal.parentNode !== obsah) return null;
    if (obal !== tab) nzJen(obal, nechat);
    obr.ponech = obal === tab ? nechat.filter(function (e) { return e.parentNode === obsah; }) : [obal];
    return obr;
  }

  // Fórum: sekce fóra volbami, psaní nahoře (vlastní políčko píše do původního), příspěvky (původní prvky) jako bubliny
  function nzForum(obsah) {
    var form = obsah.querySelector('form[name="enter"]'), forum = doc.getElementById('forum');
    var zprava = form && form.querySelector('textarea[name="message"]');
    var tl = form ? [].slice.call(form.querySelectorAll('input[type=submit][name=action]')) : [];
    var odeslat = tl.filter(function (b) { return b.value === 'Odeslat'; })[0], posledni = tl.filter(function (b) { return /poslední/.test(b.value); })[0];
    if (!form || !forum || !zprava || !odeslat || !form.contains(forum)) return null;
    nzId(form, 'wgm-nz-forum');
    form.classList.add('wgm-nz-forum');
    var obr = novy('div');
    var sekce = [].filter.call(obsah.querySelectorAll(':scope > a[href*="p=forum"][href*="prefix="]'), function (a) { return text(a); });
    if (sekce.length) {
      var sv = nzOdkazyVolby(sekce), pf = form.querySelector('input[name="prefix"]');
      // bez prefixu v adrese poznáme sekci podle skrytého pole formuláře
      if (pf && !sv.querySelector('.nz-on')) [].forEach.call(sv.children, function (a) { a.classList.toggle('nz-on', new RegExp('prefix=' + pf.value + '(&|$)').test(a.getAttribute('href'))); });
      obr.appendChild(sv);
    }
    var nad = [].filter.call(obsah.querySelectorAll(':scope > h1, :scope > .descr'), function (e) { return text(e); });
    if (nad[0]) obr.appendChild(novy('div', 'nz-nadpis', text(nad[0])));
    if (nad[1]) obr.appendChild(novy('div', 'nz-m', text(nad[1])));
    var filtr = /[?&]filtrid=(\d+)/.exec(location.search), pref = /[?&]prefix=([\w-]+)/.exec(location.search);
    var hor = novy('div', 'nz-odkazy');
    if (filtr) hor.appendChild(nzOdkaz('index.php?p=forum' + (pref ? '&prefix=' + pref[1] : ''), '‹ Celé fórum'));
    if (posledni) {
      var bp = nzOdeslat(form, 'Moje poslední zpráva', posledni);
      bp.className = 'nz-chip';
      hor.appendChild(bp);
    }
    if (hor.children.length) obr.appendChild(hor);
    var ps = novy('div', 'nz-psani'), tx = novy('textarea');
    tx.placeholder = 'Napsat příspěvek';
    tx.rows = 2;
    tx.setAttribute('aria-label', 'Text příspěvku');
    tx.value = zprava.value;
    tx.addEventListener('input', function () { zprava.value = tx.value; });
    var bo = nzOdeslat(form, 'Odeslat', odeslat);
    bo.addEventListener('click', function (e) { zprava.value = tx.value; if (!tx.value.trim()) { e.preventDefault(); tx.focus(); } });
    var r = novy('div', 'nz-psani-r');
    r.appendChild(tx);
    r.appendChild(bo);
    ps.appendChild(r);
    obr.appendChild(ps);
    // Citovat u příspěvku: vloží „jméno - datum :“ jako ikonka hry (text z jejího onclick)
    [].forEach.call(forum.querySelectorAll('.forum_head'), function (hl) {
      var ik = hl.querySelector('img[onclick*="appendText"]'), m = ik && /appendText\('(.*)'\)/.exec(ik.getAttribute('onclick'));
      if (!m || hl.querySelector('.nz-odp')) return;
      var b = novy('button', 'nz-chip nz-odp', 'Citovat');
      b.type = 'button';
      b.addEventListener('click', function () {
        tx.value = (tx.value ? tx.value.replace(/\s*$/, '\n') : '') + m[1].replace(/\\'/g, "'") + '\n';
        zprava.value = tx.value;
        tx.focus();
        window.scrollTo(0, 0);
      });
      hl.appendChild(b);
    });
    obr.ponech = [form];
    return obr;
  }

  // Spojenectví: spojenci podle druhu (obsazená a volná místa), nabídnutí volbami, nabídky k přijetí výběrem
  function nzSpojenectvi(obsah) {
    var tab = [].filter.call(obsah.querySelectorAll('table'), function (t) { return t.rows[0] && /Spojenectví/.test(text(t.rows[0])) && /Počet/.test(text(t.rows[0])); })[0];
    var formy = [].slice.call(obsah.querySelectorAll('form[action*="spojenectvi"]'));
    var nab = formy.filter(function (f) { return f.querySelector('input[name="typnabizeneho[]"]'); })[0];
    if (!tab || !nab) return null;
    var obr = novy('div');
    [].forEach.call(obsah.querySelectorAll(':scope > a[href^="index.php"]'), function (a) { obr.appendChild(nzOdkaz(a.getAttribute('href'), 'Fórum: hledání spojenců')); });
    [].forEach.call(tab.rows, function (tr) {
      var c = tr.cells;
      if (c.length < 3 || c[0].tagName === 'TH') return;
      obr.appendChild(novy('div', 'nz-sek', text(c[0]) + ' · ' + text(c[1])));
      [].slice.call(c, 2).forEach(function (td) {
        var zem = td.querySelector('a[href*="najitzem&hid="]'), hr = td.querySelector('a[href*="hpid="]'), zr = td.querySelector('a[href*="zrusit="]');
        var r = novy('div', 'nz-r nz-karta'), t = novy('div', 'nz-r-t');
        if (!zem) {
          // prázdné místo jen tam, kde ho druh spojenectví má (Počet „2/2“ → 2 místa, výjimky vlád 3)
          var max = nzCislo((/\/\s*(\d+)/.exec(text(c[1])) || [])[1]);
          if ([].indexOf.call(c, td) - 2 >= max) return;
          t.appendChild(novy('div', 'nz-m', 'volné místo'));
          r.appendChild(t);
          obr.appendChild(r);
          return;
        }
        var x = /^(.*?)\s*\((\d+)\)\s*$/.exec(text(zem));
        var n = novy('div', 'nz-n', x ? x[1] : text(zem));
        if (x) n.appendChild(novy('span', 'nz-m', ' #' + x[2]));
        t.appendChild(n);
        if (hr) t.appendChild(novy('div', 'nz-m', 'hráč ' + text(hr).replace(/\(\d+\)$/, '').trim()));
        r.appendChild(t);
        r.appendChild(nzOdkaz(zem.getAttribute('href'), 'O zemi'));
        if (zr) {
          // původní odkaz se ptá; náš taky
          var z = nzOdkaz(zr.getAttribute('href'), 'Zrušit', 'nz-chip nz-chip-smaz');
          z.addEventListener('click', function (e) { if (!window.confirm('Opravdu chcete zrušit spojenectví se zemí ' + text(zem) + '?')) e.preventDefault(); });
          r.appendChild(z);
        }
        obr.appendChild(r);
      });
    });

    // nabídnout spojenectví
    nzId(nab, 'wgm-nz-spoj-nab');
    var cil = nab.querySelector('input[name="target"]'), nb = nab.querySelector('input[type=submit][name=action]');
    if (cil && nb) {
      obr.appendChild(novy('div', 'nz-sek', 'Nabídnout spojenectví'));
      obr.appendChild(nzCilPole(cil, function () {}));
      var v = novy('div', 'nz-volby');
      [].forEach.call(nab.querySelectorAll('input[name="typnabizeneho[]"]'), function (ch) {
        var b = novy('button', 'nz-chip' + (ch.checked ? ' nz-on' : ''), nzPopisZaskrt(ch));
        b.type = 'button';
        b.setAttribute('aria-pressed', ch.checked ? 'true' : 'false');
        b.addEventListener('click', function () { ch.checked = !ch.checked; b.classList.toggle('nz-on', ch.checked); b.setAttribute('aria-pressed', ch.checked ? 'true' : 'false'); });
        v.appendChild(b);
      });
      obr.appendChild(v);
      var rn = novy('div', 'nz-r nz-r-konec'), bn = nzOdeslat(nab, 'Nabídnout', nb);
      bn.addEventListener('click', function (e) {
        if (!cil.value) { e.preventDefault(); obr.querySelector('.nz-hledat input').focus(); return; }
        if (!nab.querySelector('input[name="typnabizeneho[]"]:checked')) e.preventDefault();
      });
      rn.appendChild(bn);
      obr.appendChild(rn);
    }
    // nabídky: co nabízíme my (Zrušit) a co nabízejí nám (Přijmout / Odmítnout)
    formy.filter(function (f) { return f !== nab; }).forEach(function (f, i) {
      var nadp = f.querySelector('th') ? nzRadkyBr(f.querySelector('th')).join(' ') : '', tl = [].slice.call(f.querySelectorAll('input[type=submit][name=action]'));
      if (!tl.length) return;
      nzId(f, 'wgm-nz-spoj-' + i);
      obr.appendChild(novy('div', 'nz-sek', nadp));
      var ch = [].slice.call(f.querySelectorAll('input[type=checkbox]'));
      if (!ch.length) { obr.appendChild(novy('div', 'nz-m nz-pozn', 'Žádné nabídky.')); return; }
      var tlac = [];
      function obnov() { var n = ch.filter(function (x) { return x.checked; }).length; tlac.forEach(function (b) { b.disabled = !n; }); }
      ch.forEach(function (x) {
        var b = novy('button', 'nz-raketa' + (x.checked ? ' nz-on' : ''), nzPopisZaskrt(x).replace(/\s*-\s*offer\s*#\d+\s*$/, ''));
        b.type = 'button';
        b.addEventListener('click', function () { x.checked = !x.checked; b.classList.toggle('nz-on', x.checked); obnov(); });
        obr.appendChild(b);
      });
      var rr = novy('div', 'nz-r nz-r-konec');
      tl.forEach(function (t) {
        var b = nzOdeslat(f, t.value, t);
        if (/Zrušit|Odmítnout/.test(t.value)) {
          b.classList.add('nz-btn-2');
          b.addEventListener('click', function (e) { if (!window.confirm(t.value + ' vybrané nabídky spojenectví?')) e.preventDefault(); });
        }
        tlac.push(b);
        rr.appendChild(b);
      });
      obr.appendChild(rr);
      obnov();
    });
    return obr;
  }
  // popisek zaškrtávátka: text za ním do konce řádku (<br>)
  function nzPopisZaskrt(ch) {
    var t = '';
    for (var n = ch.nextSibling; n && n.nodeName !== 'BR' && n.nodeName !== 'INPUT'; n = n.nextSibling) t += n.textContent;
    return t.replace(/\s+/g, ' ').trim() || ch.value;
  }

  // Detaily země: hlavní čísla jako dlaždice, ostatní ve skupinách (Obecné, Ekonomika, … Armáda) k rozbalení
  function nzRadkyBr(td) {
    var out = [''];
    [].forEach.call(td.childNodes, function (n) { if (n.nodeName === 'BR') out.push(''); else out[out.length - 1] += n.textContent; });
    return out.map(function (s) { return s.replace(/\s+/g, ' ').trim(); });
  }
  function nzSkupiny(tab) {
    var hl = tab && tab.rows[0], data = tab && tab.rows[1], out = [];
    if (!hl || !data) return out;
    var nazvy = [].map.call(hl.cells, text);
    for (var i = 0; i + 1 < data.cells.length; i += 2) {
      var l = nzRadkyBr(data.cells[i]), v = nzRadkyBr(data.cells[i + 1]);
      out.push({ nazev: nazvy[i / 2] || '', radky: l.map(function (x, j) { return [x, (v[j] || '').replace(/km2$/, ' km²')]; }).filter(function (r) { return r[0]; }) });
    }
    return out;
  }
  function nzDetaily(obsah) {
    var sk = nzSkupiny(doc.getElementById('tdetail')).concat(nzSkupiny(doc.getElementById('detaily')));
    if (sk.length < 4) return null;
    var hod = {};
    sk.forEach(function (g) { g.radky.forEach(function (r) { hod[r[0]] = r[1]; }); });
    var obr = novy('div');
    var h = [].filter.call(obsah.querySelectorAll(':scope > h1'), function (e) { return /^Detaily:/.test(text(e)); })[0];
    if (h) obr.appendChild(novy('div', 'nz-nadpis', text(h).replace(/^Detaily:\s*/, '')));
    var zt = [].filter.call(obsah.querySelectorAll(':scope > table'), function (t) { return /Státní zřízení/.test(text(t)); })[0];
    if (zt) {
      var vl = /Státní zřízení:\s*(\S+)/.exec(text(zt)), hn = zt.querySelector('.hodnost'), chybi = zt.querySelector('.neutrmsg');
      obr.appendChild(novy('div', 'nz-m', [vl ? vl[1] : '', hn ? 'hodnost ' + text(hn) : '', chybi ? text(chybi).replace(/\.$/, '').replace(/^Pro získání hodnosti /, 'na ').replace(/ schází /, ' chybí ').replace(/(\d+) zkušeností/, function (x, n) { return nzTis(parseInt(n, 10)) + ' zk.'; }) : ''].filter(Boolean).join(' · ')));
    }
    var clen = [].filter.call(obsah.querySelectorAll(':scope > p a[href*="sid="]'), function (a) { return /^\d+$/.test(text(a)); });
    if (clen.length > 1) {
      var cv = nzOdkazyVolby(clen, function (a) { return 'Země ' + text(a); });
      obr.appendChild(cv);
    }
    var zm = hod['Peníze za kolo'] || '';
    obr.appendChild(nzDlazdice([['Prestiž', hod['Prestiž']], ['Peníze za kolo', zm ? (/^-/.test(zm) ? '' : '+') + zm + ' $' : null],
      ['Spokojenost', hod['Spokojenost']], ['Kol k hraní', hod['Kol k hraní']]]));
    var pr = doc.querySelector('#tdetail a[href*="detailyprestiz"]');
    var odk = novy('div', 'nz-odkazy');
    if (pr) odk.appendChild(nzOdkaz(pr.getAttribute('href'), 'Rozpis prestiže'));
    if (odk.children.length) obr.appendChild(odk);
    sk.forEach(function (g, i) {
      if (!g.radky.length) return;
      var det = novy('details', 'nz-det');
      if (i < 3) det.open = true;
      det.appendChild(novy('summary', null, g.nazev));
      g.radky.forEach(function (r) {
        var kv = novy('div', 'nz-kv');
        kv.appendChild(novy('span', null, r[0]));
        kv.appendChild(novy('span', /^-\d/.test(r[1]) ? 'nz-moc' : null, r[1]));
        det.appendChild(kv);
      });
      obr.appendChild(det);
    });
    return obr;
  }

  // Bourání budov: počet ke zbourání u každé budovy, dole cena a tlačítko (vždy se zeptá)
  function nzBourani(obsah) {
    var form = obsah.querySelector('form[action*="budobour"]'), tl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !tl) return null;
    nzId(form, 'wgm-nz-bourani');
    var info = text(obsah);
    function cislo(re) { var x = re.exec(info); return x ? nzCislo(x[1]) : null; }
    var cena = cislo(/budovu teď stojí\s*([\d\s ]+)\s*\$/), muzes = cislo(/prostředky pro\s*zničení\s*([\d\s ]+)\s*budov/), volne = cislo(/je\s*([\d\s ]+)\s*km\s*2?\s*nezastavěných/);
    var obr = novy('div');
    obr.appendChild(nzDlazdice([['Zbourat budovu', cena !== null ? nzKc(cena) : null], ['Peníze na', muzes !== null ? nzTis(muzes) + ' budov' : null], ['Volné území', volne !== null ? nzTis(volne) + ' km²' : null]]));
    var min = /zbýt alespoň\s*([\d\s ]+)\s*km/.exec(info);
    obr.appendChild(novy('div', 'nz-m nz-pozn', 'Bourání nebere kola.' + (min ? ' Musí ti zbýt aspoň ' + nzTis(nzCislo(min[1])) + ' km².' : '') + ' Zbouráním stavebních firem se zpomalí stavění.'));
    var pole = [], souhrn = novy('span', 'nz-m');
    function prepocti() {
      var n = 0;
      pole.forEach(function (p) { n += nzCislo(p.value); });
      souhrn.textContent = n ? nzTis(n) + ' budov' + (cena ? ' ≈ ' + nzKc(n * cena) : '') : 'zadej počet budov';
    }
    [].forEach.call(form.querySelectorAll('tr'), function (tr) {
      var c = tr.cells, p = tr.querySelector('input[type=text]');
      if (c.length < 4 || !p) return;
      pole.push(p);
      var nazev = text(c[1]), pozn = /\(([^)]*)\)\s*$/.exec(nazev), mame = nzCislo(text(c[2]));
      var r = novy('div', 'nz-r nz-r-sl'), t = novy('div', 'nz-r-t');
      var n = novy('div', 'nz-n', pozn ? nazev.slice(0, pozn.index).trim() : nazev);
      n.appendChild(nzSlozit('span', 'nz-m', [' · ', [nzTis(mame)], ' · ' + text(c[0]) + (pozn ? ' · ' + pozn[1] : '')]));
      t.appendChild(n);
      r.appendChild(t);
      if (mame) r.appendChild(nzPocet(p, [['vše ' + nzTis(mame), mame]], prepocti));
      obr.appendChild(r);
    });
    if (pole.length < 6) return null;
    var pata = novy('div', 'nz-pata'), b = nzOdeslat(form, 'Zbourat', tl);
    b.classList.add('nz-btn-smaz');
    b.addEventListener('click', function (e) {
      var n = 0;
      pole.forEach(function (p) { n += nzCislo(p.value); });
      if (!n) { e.preventDefault(); return; }
      var firmy = form.querySelector('input[name="cssc"]');
      if (!window.confirm('Opravdu zbourat ' + nzTis(n) + ' budov' + (firmy && nzCislo(firmy.value) > 0 ? ' (včetně stavebních firem)' : '') + '?')) e.preventDefault();
    });
    pata.appendChild(souhrn);
    pata.appendChild(b);
    obr.appendChild(pata);
    prepocti();
    return obr;
  }

  // Prodej zboží / technologií na světový trh: cena za kus a počet u každé položky, nabídky na trhu pod tím
  function nzProdej(obsah) {
    var form = [].filter.call(obsah.querySelectorAll('form'), function (f) { return /trhposlat|techposlat/.test(f.getAttribute('action') || ''); })[0];
    var tl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !tl) return null;
    nzId(form, 'wgm-nz-prodej');
    var obr = novy('div'), pol = [];
    var celkem = novy('span', 'nz-soucet'), info = novy('span', 'nz-m');
    function prepocti() {
      var sum = 0, n = 0;
      pol.forEach(function (x) {
        var ks = x.vse && x.vse.checked ? nzCislo(x.vse.value) : nzCislo(x.pocet.value);
        if (ks > 0) { n++; sum += ks * nzCislo(x.cena.value); }
      });
      celkem.textContent = n ? '≈ ' + nzKc(sum) : 'Nic nevybráno';
      info.textContent = n ? 'před zdaněním' : 'zadej cenu a počet';
    }
    [].forEach.call(form.querySelectorAll('tr'), function (tr) {
      var c = tr.cells, txt = tr.querySelectorAll('input[type=text]'), vse = tr.querySelector('input[type=checkbox]');
      if (c.length < 5 || txt.length < 2) return;
      var x = { cena: txt[0], pocet: txt[1], vse: vse, mame: nzCislo(text(c[1])) };
      pol.push(x);
      // jeden řádek: vlevo název, kolik máme a rozpětí cen; vpravo cena za kus, počet a „vše“
      var r = novy('div', 'nz-r nz-r-trh'), t = novy('div', 'nz-r-t');
      t.appendChild(novy('div', 'nz-n', text(c[0])));
      var ma = novy('div', 'nz-m');
      ma.appendChild(doc.createTextNode('máme '));
      ma.appendChild(nzDulezite(nzTis(x.mame)));
      t.appendChild(ma);
      t.appendChild(novy('div', 'nz-m', 'cena ' + text(c[2]).replace(/\s*\$/g, '').replace(/\s*-\s*/, '–') + ' $'));
      r.appendChild(t);
      if (x.mame) {
        var ovl = novy('div', 'nz-trh-ovl');
        var cb = novy('label', 'nz-pole-p'), ci = novy('input');
        ci.type = 'text';
        ci.setAttribute('inputmode', 'numeric');
        ci.setAttribute('aria-label', 'Cena za kus: ' + text(c[0]));
        ci.value = x.cena.value;
        ci.addEventListener('input', function () { x.cena.value = ci.value.replace(/\D/g, ''); prepocti(); });
        ci.addEventListener('focus', function () { ci.select(); });
        cb.appendChild(novy('span', null, '$/ks'));
        cb.appendChild(ci);
        ovl.appendChild(cb);
        var pb = novy('div', 'nz-pole-p');
        pb.appendChild(novy('span', null, 'kusů'));
        var pc = nzPocet(x.pocet, [], prepocti, true);
        pb.appendChild(pc);
        ovl.appendChild(pb);
        if (vse) ovl.appendChild(nzPrepinac('vše', 'Prodat všech ' + nzTis(x.mame) + ': ' + text(c[0]), vse, function (zap) { pc.classList.toggle('nz-vse', zap); prepocti(); }));
        r.appendChild(ovl);
      } else r.classList.add('nz-r-nic');
      obr.appendChild(r);
    });
    if (pol.length < 3) return null;
    var pata = novy('div', 'nz-pata'), sl = novy('div', 'nz-m');
    sl.appendChild(celkem); sl.appendChild(doc.createElement('br')); sl.appendChild(info);
    pata.appendChild(sl);
    pata.appendChild(nzOdeslat(form, 'Prodat', tl));
    obr.appendChild(pata);
    prepocti();
    // naše nabídky na trhu (odkazy zlevnit / zdražit / stáhnout jako ve hře)
    var nab = [].filter.call(obsah.querySelectorAll('table'), function (t) { return t.querySelector('a[href*="act=sendback"]'); })[0];
    if (nab) {
      pata.classList.add('nz-pata-mid');
      obr.appendChild(novy('div', 'nz-sek', 'Naše nabídky na trhu'));
      [].forEach.call(nab.rows, function (tr) {
        var c = tr.cells, st = tr.querySelector('a[href*="act=sendback"]');
        if (!st || c.length < 9) return;
        var r = novy('div', 'nz-r nz-r-sl'), t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n', text(c[4]).replace(/:$/, ''));
        n.appendChild(novy('span', 'nz-m', ' · ' + text(c[0])));
        t.appendChild(n);
        t.appendChild(novy('div', 'nz-m', text(c[5]) + ' ks · ' + text(c[6]).replace('$', ' $') + '/ks · celkem ' + text(c[7]).replace('$', ' $') + ' · po zdanění ' + text(c[8]).replace('$', ' $')));
        r.appendChild(t);
        var ak = novy('div', 'nz-odkazy');
        [['a.discount, a[href*="lowerprice"]', 'Zlevnit o 10 %'], ['a.markup, a[href*="riseprice"]', 'Zdražit o 10 %'], ['a[href*="act=sendback"]', 'Stáhnout']].forEach(function (x) {
          var a = tr.querySelector(x[0]);
          if (!a) return;
          var o = nzOdkaz(a.getAttribute('href'), x[1], 'nz-chip' + (/Stáhnout/.test(x[1]) ? ' nz-chip-smaz' : ''));
          var otazka = (a.getAttribute('title') || x[1]).replace(/^./, function (z) { return z.toUpperCase(); }) + '?';
          o.addEventListener('click', function (e) { if (!window.confirm(otazka)) e.preventDefault(); });
          ak.appendChild(o);
        });
        r.appendChild(ak);
        obr.appendChild(r);
      });
    }
    return obr;
  }

  // Dotace: počet kol a odvětví (karta s bonusem); odesílá původní formulář (u víc než 7 kol se hra zeptá)
  function nzDotace(obsah) {
    var form = obsah.querySelector('form[name="dotovat"]'), kol = form && form.querySelector('input[name="kol"]'), tl = form && form.querySelector('input[type=submit][name=action]');
    var radia = form ? [].slice.call(form.querySelectorAll('input[type=radio][name="typdotaci"]')) : [];
    if (!form || !kol || !tl || radia.length < 3) return null;
    nzId(form, 'wgm-nz-dotace');
    var obr = novy('div'), karty = [], souhrn = novy('span', 'nz-m');
    function obnov() {
      var vyb = null;
      karty.forEach(function (k) { k.b.classList.toggle('nz-on', k.r.checked); if (k.r.checked) vyb = k; });
      [].forEach.call(volby.children, function (b) { b.classList.toggle('nz-on', b.dataset.k === String(nzCislo(kol.value))); });
      souhrn.textContent = (vyb ? vyb.nazev + ' ' + vyb.bonus : 'Vyber odvětví') + ' · ' + nzCislo(kol.value) + ' kol';
    }
    obr.appendChild(novy('div', 'nz-sek', 'Počet kol'));
    var volby = novy('div', 'nz-volby');
    [1, 2, 3, 5, 7, 10, 20].forEach(function (k) {
      var b = novy('button', 'nz-chip', String(k));
      b.type = 'button';
      b.dataset.k = String(k);
      b.addEventListener('click', function () { kol.value = String(k); obnov(); });
      volby.appendChild(b);
    });
    obr.appendChild(volby);
    obr.appendChild(novy('div', 'nz-sek', 'Dotovat odvětví'));
    radia.forEach(function (r) {
      var tr = r.closest('tr'), c = tr.cells;
      var k = { r: r, nazev: nzRadkyBr(c[1]).join(' '), bonus: text(c[2]) };
      k.b = novy('button', 'nz-raketa nz-dot');
      k.b.type = 'button';
      k.b.appendChild(novy('span', 'nz-n', k.nazev));
      k.b.appendChild(novy('span', 'nz-pr', k.bonus));
      k.b.addEventListener('click', function () { r.checked = true; obnov(); });
      karty.push(k);
      obr.appendChild(k.b);
    });
    var pata = novy('div', 'nz-pata'), b = nzOdeslat(form, 'Dotovat', tl);
    b.addEventListener('click', function (e) { if (!form.querySelector('input[name="typdotaci"]:checked')) e.preventDefault(); });
    pata.appendChild(souhrn);
    pata.appendChild(b);
    obr.appendChild(pata);
    obnov();
    return obr;
  }

  // Vývoj raket: podíl výroby krokovačem, u rakety rozpracované body
  function nzVyvojRaket(obsah) {
    var form = obsah.querySelector('form[action*="s=rakety"]'), tl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !tl) return null;
    nzId(form, 'wgm-nz-vyvoj');
    var obr = novy('div'), pole = [];
    var bodu = /produkuje\s*([\d.,]+)\s*bodů/.exec(text(obsah));
    if (bodu) obr.appendChild(novy('div', 'nz-m', 'Země vyvine ' + bodu[1].replace('.', ',') + ' bodu za kolo. Konvenční raketa potřebuje 100 bodů, biocidní 250, EMP 300, nukleární 500.'));
    var soucet = novy('span', 'nz-soucet'), zb = novy('span', 'nz-m');
    function prepocti() {
      var s = 0;
      pole.forEach(function (p) { s += nzCislo(p.value); });
      soucet.textContent = 'Součet ' + s + ' %';
      soucet.className = 'nz-soucet ' + (s === 100 ? 'nz-ok' : s > 100 ? 'nz-moc' : 'nz-malo');
      zb.textContent = s === 100 ? 'výroba rozdělená celá' : s > 100 ? 'o ' + (s - 100) + ' % víc, než jde' : 'zbývá ' + (100 - s) + ' %';
    }
    [].forEach.call(form.querySelectorAll('tr'), function (tr) {
      var p = tr.querySelector('input[type=text]'), c = tr.cells;
      if (!p || c.length < 6) return;
      pole.push(p);
      var hot = nzProcenta(text(c[5])) || 0;
      var r = novy('div', 'nz-r'), t = novy('div', 'nz-r-t');
      t.appendChild(novy('div', 'nz-n', text(c[3])));
      var bar = novy('div', 'nz-bar'), i = novy('i');
      i.style.width = Math.max(2, Math.min(100, hot)) + '%';
      bar.appendChild(i);
      t.appendChild(bar);
      t.appendChild(nzSlozit('div', 'nz-m', ['hotovo ', [text(c[5])], ' · ' + text(c[4]) + ' bodů']));
      r.appendChild(t);
      r.appendChild(nzKrokovac(p, text(c[3]), prepocti));
      obr.appendChild(r);
    });
    if (!pole.length) return null;
    var pata = novy('div', 'nz-pata'), sl = novy('div', 'nz-m');
    sl.appendChild(soucet); sl.appendChild(doc.createElement('br')); sl.appendChild(zb);
    pata.appendChild(sl);
    pata.appendChild(nzOdeslat(form, 'Uložit', tl));
    obr.appendChild(pata);
    prepocti();
    return obr;
  }

  // Hospodářská a humanitární pomoc: komu, co (počty s „max“ / druh pomoci kartou), odeslání se ptá
  function nzPomoc(obsah, hum) {
    var form = obsah.querySelector(hum ? 'form[action*="hhelp"]' : 'form[name="ehelp"]'), komu = form && form.querySelector('input[name="to"]');
    var tl = form && form.querySelector('input[type=submit][name=action]');
    if (!form || !komu || !tl) return null;
    nzId(form, hum ? 'wgm-nz-hhelp' : 'wgm-nz-ehelp');
    var obr = novy('div');
    var pozn = hum ? obsah.querySelector(':scope > .goodtext, :scope > .badtext') : null;
    if (pozn) obr.appendChild(novy('div', 'nz-m nz-pozn ' + (/badtext/.test(pozn.className) ? 'nz-moc' : 'nz-ok'), text(pozn)));
    if (!hum) obr.appendChild(novy('div', 'nz-m nz-pozn', 'Nejvýš 10 % zboží a jednotek; jen spojenci z aliance nebo paktu, méně prestižní, 1× za 23 hodin.'));
    else obr.appendChild(novy('div', 'nz-m nz-pozn', 'Jen rozvojové zemi s menší prestiží, 1× za 23 hodin. Objem je daný.'));
    obr.appendChild(novy('div', 'nz-sek', 'Komu'));
    obr.appendChild(nzCilPole(komu, function () {}));
    var co = [];
    if (hum) {
      obr.appendChild(novy('div', 'nz-sek', 'Druh pomoci'));
      [].forEach.call(form.querySelectorAll('tr'), function (tr) {
        var c = tr.cells;
        if (c.length < 3 || tr.querySelector('input[name="to"]')) return;
        var r = tr.querySelector('input[type=radio]');
        var b = novy('button', 'nz-raketa nz-dot');
        b.type = 'button';
        b.appendChild(novy('span', 'nz-n', text(c[0])));
        b.appendChild(novy('span', 'nz-pr', nzTis(nzCislo(text(c[1])))));
        b.disabled = !r;
        b.addEventListener('click', function () { if (r) { r.checked = true; co.forEach(function (x) { x.b.classList.toggle('nz-on', x.r && x.r.checked); }); } });
        co.push({ b: b, r: r });
        obr.appendChild(b);
      });
    } else {
      obr.appendChild(novy('div', 'nz-sek', 'Poslat (nejvýš)'));
      [].forEach.call(form.querySelectorAll('tr'), function (tr) {
        var c = tr.cells, p = tr.querySelector('input[type=text]');
        if (!p || p.name === 'to' || c.length < 3) return;
        var max = nzCislo(text(c[1]));
        var r = novy('div', 'nz-r nz-r-sl'), t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n', text(c[0]));
        n.appendChild(nzSlozit('span', 'nz-m', [' · nejvýš ', [nzTis(max)]]));
        t.appendChild(n);
        r.appendChild(t);
        r.appendChild(nzPocet(p, [['max ' + nzTis(max), max]], function () {}));
        obr.appendChild(r);
      });
    }
    var pata = novy('div', 'nz-pata'), b = nzOdeslat(form, 'Poslat', tl);
    b.addEventListener('click', function (e) {
      if (!komu.value) { e.preventDefault(); obr.querySelector('.nz-hledat input').focus(); return; }
      if (hum && !form.querySelector('input[name="type"]:checked')) { e.preventDefault(); return; }
      if (!window.confirm('Poslat ' + (hum ? 'humanitární' : 'hospodářskou') + ' pomoc zemi #' + komu.value + '?')) e.preventDefault();
    });
    pata.appendChild(novy('span', 'nz-m', hum ? 'humanitární pomoc' : 'hospodářská pomoc'));
    pata.appendChild(b);
    obr.appendChild(pata);
    return obr;
  }

  // Žebříček aliancí: hledání, řazení, řádek na alianci (členové, rozloha, hodnost, prestiž), předseda po klepnutí
  function nzZebricekAli(obsah) {
    var form = obsah.querySelector('form[action*="aliazebr"]'), hl = form && form.querySelector('input[name="search_id"]'), najit = form && form.querySelector('input[type=submit][name=action]');
    var tab = [].filter.call(obsah.querySelectorAll('table'), function (t) { return t.rows[0] && /Aliance/.test(text(t.rows[0])) && /Členů/.test(text(t.rows[0])); })[0];
    if (!form || !hl || !najit || !tab) return null;
    nzId(form, 'wgm-nz-alizeb');
    var obr = novy('div'), h = novy('div', 'nz-hledat'), v = novy('input');
    v.type = 'text';
    v.placeholder = 'Tag aliance (prázdné = moje)';
    v.setAttribute('aria-label', 'Hledat alianci');
    v.value = hl.value;
    h.appendChild(v);
    var b = nzOdeslat(form, 'Najít', najit);
    b.addEventListener('click', function () { hl.value = v.value.trim(); });
    h.appendChild(b);
    obr.appendChild(h);
    var raz = /[?&]sort=(\w+)/.exec(location.search), cipy = novy('div', 'nz-cipy');
    [].forEach.call(tab.rows[0].querySelectorAll('a[href*="sort="]'), function (a) {
      var k = /sort=(\w+)/.exec(a.getAttribute('href'));
      cipy.appendChild(nzOdkaz(a.getAttribute('href'), 'Podle: ' + text(a).toLowerCase().replace(/\.$/, 'nosti'), 'nz-chip' + ((raz ? k && k[1] === raz[1] : k && k[1] === 'nworth') ? ' nz-on' : '')));
    });
    obr.appendChild(cipy);
    var n = 0;
    [].forEach.call(tab.rows, function (tr) {
      var c = tr.cells;
      if (c.length < 7 || c[0].tagName === 'TH') return;
      n++;
      var al = c[1].querySelector('a[href]'), x = /^\[([^\]]*)\]\s*(.*)$/.exec(text(c[1])), p = nzZeme(c[6]);
      var z = novy('div', 'nz-z'), hd = novy('div', 'nz-z-h'), t = novy('div', 'nz-r-t');
      hd.appendChild(novy('span', 'nz-por', text(c[0])));
      var nn = novy('div', 'nz-n', x ? x[2] : text(c[1]));
      if (x) nn.appendChild(novy('span', 'nz-m', ' [' + x[1] + ']'));
      t.appendChild(nn);
      t.appendChild(novy('div', 'nz-m', [text(c[2]) + ' členů', text(c[3]).replace(/km2?$/, ' km²'), 'hodnost ' + text(c[5]).replace(/[()]/g, '')].join(' · ')));
      hd.appendChild(t);
      var pr = nzCislo(text(c[4]));
      hd.appendChild(novy('span', 'nz-pr', pr >= 1e6 ? (pr / 1e6).toLocaleString('cs-CZ', { maximumFractionDigits: 2 }) + ' M' : nzTis(pr)));
      z.appendChild(hd);
      var ak = novy('div', 'nz-akce');
      if (al) ak.appendChild(nzOdkaz(al.getAttribute('href'), 'Aliance'));
      if (p.nazev) ak.appendChild(novy('div', 'nz-vl', 'Předseda: ' + p.nazev + ' ' + p.cislo + (p.hrac ? ' · ' + p.hrac : '')));
      var pa = nzAkce(p, ['posta', 'zeme']);
      while (pa.firstChild) ak.appendChild(pa.firstChild);
      z.appendChild(ak);
      nzRozbal(z, hd);
      obr.appendChild(z);
    });
    if (n < 3) return null;
    var str = novy('div', 'nz-stranky'), vid = {};
    [].forEach.call(obsah.querySelectorAll('a[href*="aliazebr"][href*="limit="]'), function (a) {
      var hr = a.getAttribute('href');
      if (vid[hr] || !text(a)) return;
      vid[hr] = 1;
      str.appendChild(nzOdkaz(hr, text(a).replace('<', '‹').replace('>', '›')));
    });
    if (str.children.length) obr.appendChild(str);
    return obr;
  }

  // War View aliance: karta na člena (útok / obrana bez a se spojenci, jednotky, připravenost, rakety)
  function nzWarView(obsah) {
    var tab = doc.getElementById('warview');
    if (!tab || !tab.rows.length) return null;
    var hl = [].map.call(tab.rows[0].cells, text), obr = novy('div'), n = 0;
    var h1 = obsah.querySelector(':scope > h1');
    if (h1) obr.appendChild(novy('div', 'nz-nadpis', text(h1).replace(/\s*-\s*War View$/, '')));
    obr.appendChild(novy('div', 'nz-m nz-pozn', 'Útok a obrana: bez spojenců / se spojenci. Jednotky jak je ukazuje hra.'));
    var rows = [].slice.call(tab.rows);
    rows.forEach(function (tr, i) {
      var c = tr.cells;
      if (c.length < 15 || c[0].tagName === 'TH') return;
      n++;
      var dal = rows[i + 1] && rows[i + 1].cells.length === 2 ? rows[i + 1].cells : null;
      var z = nzZeme(c[1]), k = novy('div', 'nz-z'), hd = novy('div', 'nz-z-h'), t = novy('div', 'nz-r-t');
      var nn = novy('div', 'nz-n', z.nazev || text(c[1]));
      nn.appendChild(novy('span', 'nz-m', ' ' + z.cislo + (z.hrac ? ' · ' + z.hrac : '')));
      t.appendChild(nn);
      t.appendChild(nzSlozit('div', 'nz-m', ['útok ', [text(c[4]) + (dal ? ' / ' + text(dal[0]) : '')], ' · obrana ', [text(c[5]) + (dal ? ' / ' + text(dal[1]) : '')]]));
      t.appendChild(novy('div', 'nz-m', [6, 7, 8, 9, 10, 11].map(function (j) { return (hl[j] || '').toLowerCase() + ' ' + text(c[j]); }).join(' · ')));
      hd.appendChild(t);
      hd.appendChild(novy('span', 'nz-pr', text(c[12])));
      k.appendChild(hd);
      var ak = novy('div', 'nz-akce');
      ak.appendChild(novy('div', 'nz-vl', ['prestiž ' + text(c[2]), 'rozloha ' + text(c[3]), 'bonus ' + text(c[13]), 'rakety ' + text(c[14]) + ' (konv/bio/nukl/EMP)'].join(' · ')));
      var a = nzAkce(z, ['posta', 'zeme']);
      while (a.firstChild) ak.appendChild(a.firstChild);
      k.appendChild(ak);
      nzRozbal(k, hd);
      obr.appendChild(k);
    });
    return n ? obr : null;
  }

  // Příspěvky spojenců: útok, obrana, rozvědka; řádek na spojence (jednotky, základ, bonus, celkem)
  function nzSpojView(obsah) {
    var tabs = [].filter.call(obsah.querySelectorAll('table'), function (t) { return t.rows[0] && /Spojenec/.test(text(t.rows[0])); });
    if (!tabs.length) return null;
    var obr = novy('div');
    tabs.forEach(function (tab) {
      var h = tab.previousElementSibling;
      while (h && !/^H\d$/.test(h.tagName)) h = h.previousElementSibling;
      obr.appendChild(novy('div', 'nz-sek', h ? text(h) : ''));
      var hl = [].map.call(tab.rows[0].cells, text);
      [].forEach.call(tab.rows, function (tr, i) {
        var c = tr.cells;
        if (!i || c.length < 3) return;
        var z = nzZeme(c[0]), souc = !z.nazev;
        var r = novy('div', 'nz-r nz-karta' + (souc ? ' nz-souc' : '')), t = novy('div', 'nz-r-t');
        var nn = novy('div', 'nz-n', z.nazev || text(c[0]));
        if (z.cislo) nn.appendChild(novy('span', 'nz-m', ' ' + z.cislo));
        t.appendChild(nn);
        var zakl = hl.indexOf('Základ'), cel = hl.indexOf('Celkem'), bon = hl.indexOf('Bonus');
        var jedn = [].slice.call(c, 1).map(function (td, j) { return j + 1; }).filter(function (j) { return j !== zakl && j !== cel && j !== bon; });
        t.appendChild(novy('div', 'nz-m', jedn.map(function (j) { return (hl[j] || '').toLowerCase() + ' ' + text(c[j]); }).join(' · ')));
        if (zakl > 0) t.appendChild(novy('div', 'nz-m', 'základ ' + text(c[zakl]) + (bon > 0 && text(c[bon]) !== '-' ? ' · bonus ' + text(c[bon]) : '')));
        r.appendChild(t);
        if (cel > 0) r.appendChild(novy('span', 'nz-pr', text(c[cel])));
        obr.appendChild(r);
      });
    });
    return obr;
  }

  // Obdržené zprávy a zprávy aliance: řazení, filtr aliance, řádek na zprávu (typ, země, od koho), klepnutí ji otevře
  function nzObdrzene(obsah) {
    var tab = [].filter.call(obsah.querySelectorAll('table'), function (t) { return t.querySelector('a[href*="viewspye"]') || (t.rows[0] && /Datum/.test(text(t.rows[0])) && /Typ/.test(text(t.rows[0]))); })[0];
    var filtrPole = obsah.querySelector('input[name="alliance_tag"]'), filtr = filtrPole && filtrPole.form;
    if (!tab && !filtr) return null;
    var obr = novy('div');
    if (filtr) {
      nzId(filtr, 'wgm-nz-obdrz-filtr');
      var hl = novy('div', 'nz-hledat'), vstup = novy('input');
      vstup.type = 'text';
      vstup.placeholder = 'Zprávy jedné aliance (tag)';
      vstup.setAttribute('aria-label', 'Tag aliance');
      vstup.value = filtrPole.value;
      hl.appendChild(vstup);
      var fb = filtr.querySelector('input[type=submit][name="filter"]'), zb = filtr.querySelector('input[type=submit][name="cancelFilter"]');
      if (fb) { var b1 = nzOdeslat(filtr, 'Vypsat', fb); b1.addEventListener('click', function () { filtrPole.value = vstup.value.trim(); }); hl.appendChild(b1); }
      if (zb && filtrPole.value) { var b2 = nzOdeslat(filtr, 'Zrušit', zb); b2.classList.add('nz-btn-2'); hl.appendChild(b2); }
      obr.appendChild(hl);
    }
    // texty mezi nadpisy (např. „Během posledních 3 dnů se s tebou žádná země nepodělila…“)
    [].forEach.call(obsah.querySelectorAll(':scope > p.infotext'), function (p) { if (/žádná země|automaticky/.test(text(p))) obr.appendChild(novy('div', 'nz-m nz-pozn', text(p))); });
    if (!tab) return obr;
    var ord = /[?&]orderby=(\w+)/.exec(location.search), raz = novy('div', 'nz-cipy');
    [].forEach.call(tab.rows[0].querySelectorAll('a[href]'), function (a) {
      var k = /orderby=(\w+)/.exec(a.getAttribute('href'));
      raz.appendChild(nzOdkaz(a.getAttribute('href'), 'Podle: ' + text(a).toLowerCase(), 'nz-chip' + ((ord ? k && k[1] === ord[1] : k && k[1] === 'time') ? ' nz-on' : '')));
    });
    obr.appendChild(raz);
    var fc = novy('div', 'nz-cipy'), typy = {}, zpr = [];
    obr.appendChild(fc);
    [].forEach.call(tab.rows, function (tr) {
      var c = tr.cells, zob = tr.querySelector('a[href*="viewspye"]');
      if (c.length < 6 || !zob) return;
      var z = nzZeme(c[2]), od = nzZeme(c[4]), typ = text(c[1]);
      typy[typ] = (typy[typ] || 0) + 1;
      var el = novy('div', 'nz-z nz-zp'), hd = novy('div', 'nz-z-h'), a = nzOdkaz(zob.getAttribute('href'), '', 'nz-zp-a');
      var t = novy('div', 'nz-r-t'), n = novy('div', 'nz-n');
      n.appendChild(novy('span', 'nz-typ' + (/vláda/.test(typ) ? ' nz-typ-v' : ''), typ));
      n.appendChild(doc.createTextNode(' ' + (z.nazev || '?')));
      n.appendChild(novy('span', 'nz-m', ' ' + z.cislo + (z.tag ? ' · ' + z.tag : '')));
      t.appendChild(n);
      var dat = nzRadkyBr(c[0]).join(' ');
      t.appendChild(novy('div', 'nz-m', dat + ' · prestiž ' + nzTis(nzCislo(text(c[3]))) + (od.nazev ? ' · od ' + od.nazev : '')));
      a.appendChild(t);
      hd.appendChild(a);
      var vic = novy('button', 'nz-vic', '⋯');
      vic.type = 'button';
      vic.setAttribute('aria-label', 'Akce se zemí');
      vic.addEventListener('click', function () { el.classList.toggle('nz-o'); });
      hd.appendChild(vic);
      el.appendChild(hd);
      el.appendChild(nzAkce(z, ['posta', 'rozvedka', 'utok', 'rakety', 'konflikty', 'zeme', 'aliance']));
      el.dataset.typ = typ;
      zpr.push(el);
      obr.appendChild(el);
    });
    if (!zpr.length) obr.appendChild(novy('div', 'nz-m nz-pozn', 'Žádné zprávy.'));
    var nazvy = Object.keys(typy);
    if (nazvy.length > 1) {
      [['', 'Vše ' + zpr.length]].concat(nazvy.map(function (t) { return [t, t + ' ' + typy[t]]; })).forEach(function (x) {
        var b = novy('button', 'nz-chip' + (x[0] ? '' : ' nz-on'), x[1]);
        b.type = 'button';
        b.addEventListener('click', function () {
          zpr.forEach(function (el) { el.hidden = !!x[0] && el.dataset.typ !== x[0]; });
          [].forEach.call(fc.children, function (o) { o.classList.toggle('nz-on', o === b); });
        });
        fc.appendChild(b);
      });
    }
    return obr;
  }

  // Zpráva tajné služby: kdo, co a kdy nahoře, údaje ve skupinách; Spočítat a sdílení zprávy
  function nzZprava(obsah) {
    var sum = doc.getElementById('spy-message-summary'), det = doc.getElementById('spy-message-detail');
    var sk = nzSkupiny(det);
    if (!sum || !sk.length) return null;
    var c = sum.rows[0] && sum.rows[0].cells;
    if (!c || c.length < 2) return null;
    var lab = nzRadkyBr(c[0]), hod = nzRadkyBr(c[1]), z = nzZeme(c[1]);
    function h(k) { var i = lab.indexOf(k); return i >= 0 ? hod[i] : ''; }
    var obr = novy('div');
    var nn = novy('div', 'nz-nadpis', z.nazev || h('Země'));
    obr.appendChild(nn);
    obr.appendChild(novy('div', 'nz-m', [z.cislo + (z.tag ? ' [' + z.tag + ']' : ''), z.hrac, h('Typ zprávy'), h('Datum')].filter(Boolean).join(' · ')));
    obr.appendChild(nzDlazdice([['Prestiž', h('Prestiž') ? nzTis(nzCislo(h('Prestiž'))) : null], ['Typ zprávy', h('Typ zprávy')]]));
    var ak = nzAkce(z, ['posta', 'rozvedka', 'utok', 'rakety', 'konflikty', 'zeme']);
    ak.className = 'nz-odkazy';
    // Spočítat: tlačítko kalkulačky (rozšíření / aplikace) v nadpisu stránky
    // (přidává ho až skript kalkulačky po načtení stránky, proto se hledá při klepnutí; když se neobjeví, tlačítko zmizí)
    function spocitat() { return [].filter.call(obsah.querySelectorAll(':scope > h1 button'), function (x) { return /Spočítat/.test(text(x)); })[0]; }
    var bs = novy('button', 'nz-btn nz-btn-mini', 'Spočítat');
    bs.type = 'button';
    bs.addEventListener('click', function () { var sp = spocitat(); if (sp) sp.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    ak.appendChild(bs);
    if (!spocitat()) setTimeout(function () { if (!spocitat()) bs.hidden = true; }, 2000);
    obr.appendChild(ak);
    sk.forEach(function (g) {
      if (!g.radky.length) return;
      var d = novy('details', 'nz-det');
      d.open = true;
      d.appendChild(novy('summary', null, g.nazev));
      g.radky.forEach(function (r) {
        var kv = novy('div', 'nz-kv');
        kv.appendChild(novy('span', null, r[0]));
        kv.appendChild(novy('span', null, /^\d{4,}$/.test(r[1]) ? nzTis(parseInt(r[1], 10)) : r[1]));
        d.appendChild(kv);
      });
      obr.appendChild(d);
    });
    // poslat zprávu jiné zemi (původní formulář)
    var pf = [].filter.call(obsah.querySelectorAll('form'), function (f) { return f.querySelector('input[name="user"]'); })[0];
    var pu = pf && pf.querySelector('input[name="user"]'), pt = pf && pf.querySelector('input[type=submit][name=action]');
    if (pf && pu && pt) {
      nzId(pf, 'wgm-nz-sdilet');
      obr.appendChild(novy('div', 'nz-sek', 'Poslat zprávu zemi'));
      var hl = nzCilPole(pu, function () {});
      var b = nzOdeslat(pf, 'Poslat', pt);
      b.addEventListener('click', function (e) { if (!pu.value) e.preventDefault(); });
      hl.appendChild(b);
      obr.appendChild(hl);
    }
    return obr;
  }

  // ---- vlastní menu ----
  // Postaví se z odkazů původního levého menu (to se jen skryje), takže sedí i na Gold WG.
  // Jsou to obyčejné odkazy: stránku otevře až klepnutí hráče.
  var IKONY = { pracovna: '🏠', vlada: '🏛️', archiv: '🗄️', detaily: '📊', budovy: '🏗️', technologie: '🔬', svetovy_trh: '💱',
    domtrh: '🏪', valka: '⚔️', rozvedka: '🕵️', dotace: '🏭', mail: '✉️', forum: '💬', spojenectvi: '🤝', aliance: '🛡️',
    konflikty: '🔥', najit: '🔍', zebricek: '🏆', antimulti: '🚫', logout: '🚪' };
  var KLIC_LISTA = 'wgm-lista';
  var MAX_LISTA = 4;
  var VYCHOZI_LISTA = ['index.php?p=detaily&s=detaily', 'index.php?p=budovy&s=budostav', 'index.php?p=valka&s=utok', 'index.php?p=mail'];
  var INFO_LISTA = 'Klepnutím vyber až ' + MAX_LISTA + ' stránky do spodní lišty (★ = vybraná).';

  function ikona(h) {
    h = h || '';
    if (/help\./.test(h)) return '❓';
    if (/blok\.php/.test(h)) return '📝';
    var m = /[?&]p=([^&]*)/.exec(h);
    return (m && IKONY[m[1]]) || '•';
  }
  // hledání: shoda podle začátku slov (prvních 4 písmen každého slova dotazu, kvůli koncovkám) + malý slovník
  var SLOVNIK = { infiltrace: 'rozvedka', operace: 'rozvedka', zprava: 'archiv', zpravy: 'archiv' };
  function slova(t) { return bezDiakritiky(t).split(/[^a-z0-9]+/).filter(Boolean); }
  function shoda(slovaPolozky, dotaz) {
    return dotaz.every(function (w) {
      var kmen = w.slice(0, 4), hledane = [kmen];
      if (w.length >= 3) Object.keys(SLOVNIK).forEach(function (kl) { if (kl.indexOf(kmen) === 0) hledane.push(SLOVNIK[kl]); });
      return slovaPolozky.some(function (e) { return hledane.some(function (h) { return e.indexOf(h) === 0; }); });
    });
  }
  function bezDiakritiky(t) { return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function novy(tag, trida, obsah) {
    var e = doc.createElement(tag);
    if (trida) e.className = trida;
    if (obsah != null) e.textContent = obsah;
    return e;
  }
  function nactiListu() {
    try { var x = JSON.parse(localStorage.getItem(KLIC_LISTA)); if (Array.isArray(x)) return x.slice(0, MAX_LISTA); } catch (e) { /* nic */ }
    return VYCHOZI_LISTA.slice();
  }
  function ulozListu(x) { try { localStorage.setItem(KLIC_LISTA, JSON.stringify(x)); } catch (e) { /* soukromý režim */ } }

  function postavMenu(menu, skore, otevri, body) {
    var nav = novy('nav');
    nav.id = 'wgm-nav';
    nav.setAttribute('aria-label', 'Menu hry');
    var hledat = novy('div', 'wgm-n-hledat');
    var vstup = novy('input');
    vstup.type = 'search';
    vstup.placeholder = 'Hledat stránku…';
    vstup.setAttribute('aria-label', 'Hledat stránku');
    hledat.appendChild(vstup);
    nav.appendChild(hledat);
    var info = novy('div', 'wgm-n-info');
    var infoText = novy('span', 'wgm-n-it', INFO_LISTA);
    var hotovo = novy('button', null, 'Hotovo');
    hotovo.type = 'button';
    info.appendChild(infoText);
    info.appendChild(hotovo);
    nav.appendChild(info);
    var posl = novy('div', 'wgm-n-posl');   // Naposledy otevřené stránky (naplní se níže)
    nav.appendChild(posl);
    var zeme = novy('div', 'wgm-n-zeme');
    nav.appendChild(zeme);

    var odkazy = [];   // { a, h, text, slova, skore, skupina }
    var znacky = {};   // adresa -> počet nových věcí (např. Archiv „4“), jen text z menu hry
    var maZnacku = false, odhlasit = null;
    function odkaz(x, trida, sIkonou, skupina, nazevSkupiny) {
      var h = x.getAttribute('href');
      var a = novy('a', trida);
      a.setAttribute('href', h);
      a.setAttribute('data-wgm-h', h);
      if (x.getAttribute('target')) { a.setAttribute('target', x.getAttribute('target')); a.setAttribute('rel', 'noopener'); }
      if (sIkonou) a.appendChild(novy('span', 'wgm-n-ikona', ikona(h)));
      a.appendChild(novy('span', 'wgm-n-text', text(x)));
      odkazy.push({ a: a, h: h, text: text(x), skup: nazevSkupiny || '', slova: slova(text(x) + ' ' + (nazevSkupiny || '')), skore: skore(h), skupina: skupina });
      return a;
    }

    var konec = doc.createDocumentFragment();
    menu.querySelectorAll(':scope > ul > li').forEach(function (blokLi) {
      var blok = novy('div', 'wgm-n-blok');
      blokLi.querySelectorAll(':scope > ul > li').forEach(function (li) {
        var a0 = li.querySelector(':scope > a');
        var h = a0 && a0.getAttribute('href');
        if (h && /[?&]lchange=/.test(h)) {
          // přepnutí země: aktuální je jen text, ostatní odkazy
          zeme.appendChild(novy('span', null, 'Země'));
          li.querySelectorAll('a[href], span').forEach(function (x) {
            if (x.tagName === 'A') { var z = novy('a', null, text(x)); z.setAttribute('href', x.getAttribute('href')); zeme.appendChild(z); }
            else if (text(x)) zeme.appendChild(novy('b', null, text(x)));
          });
          return;
        }
        // Std./Quick menu mění nastavení účtu pro počítač, na telefonu k ničemu
        if (!a0 || /[?&]change=/.test(h || '')) return;
        // Odhlásit patří do patičky menu (s potvrzením), ne mezi běžné řádky
        if (/[?&]p=logout/.test(h || '')) { odhlasit = a0; return; }
        var sub = li.querySelector(':scope > ul');
        if (sub && sub.querySelector('a[href]')) {
          var sk = novy('div', 'wgm-n-sk');
          var tl = novy('button', 'wgm-n-radek');
          tl.type = 'button';
          tl.setAttribute('aria-expanded', 'false');
          tl.appendChild(novy('span', 'wgm-n-ikona', ikona(sub.querySelector('a[href]').getAttribute('href'))));
          tl.appendChild(novy('span', 'wgm-n-text', text(a0)));
          tl.addEventListener('click', function () {
            var o = !sk.classList.contains('wgm-otevrena');
            sk.classList.toggle('wgm-otevrena', o);
            tl.setAttribute('aria-expanded', o ? 'true' : 'false');
          });
          var pol = novy('div', 'wgm-n-pol');
          sub.querySelectorAll('a[href]').forEach(function (x) { pol.appendChild(odkaz(x, '', false, sk, text(a0))); });
          sk.appendChild(tl);
          sk.appendChild(pol);
          blok.appendChild(sk);
        } else if (h) {
          var r = odkaz(a0, 'wgm-n-radek', true, null, '');
          var znacka = li.querySelector(':scope > span');
          if (znacka && text(znacka)) {
            var pocet = text(znacka).replace(/[()]/g, '');
            r.appendChild(novy('span', 'wgm-n-znacka', pocet));
            znacky[h] = pocet;
            maZnacku = true;
          }
          blok.appendChild(r);
        }
      });
      if (!blok.children.length) return;
      // Help, Zápisník, Odhlásit (nic ze hry) až na konec menu
      var vedlejsi = [].every.call(blok.querySelectorAll('a[data-wgm-h]'), function (a) {
        var h = a.getAttribute('data-wgm-h');
        return h.indexOf('index.php?p=') !== 0 || /[?&]p=logout/.test(h);
      });
      (vedlejsi ? konec : nav).appendChild(blok);
    });
    nav.appendChild(konec);

    // Kalkulačka a Nastavení aplikace (jen v aplikaci) jako řádky menu, ať je najde hledání
    var vlastni = [];
    var blokApp = novy('div', 'wgm-n-blok');
    if (APP && APP.kalkulacka) vlastni.push(appRadek(blokApp, APP.kalkulacka, '\uD83E\uDDEE', 'Kalkulačka'));
    // Produkce: adresa s daty se sestaví až při klepnutí (z naposledy prohlédnutých Detailů, aliance a trhu)
    var prod = appRadek(blokApp, (APP && APP.kalkulacka ? APP.kalkulacka : WEB_KALK) + 'produkce.html', '\uD83D\uDCC8', 'Produkce');
    if (!APP) { prod.a.setAttribute('target', '_blank'); prod.a.setAttribute('rel', 'noopener'); }
    prod.a.addEventListener('click', function () { prod.a.setAttribute('href', odkazProdukce()); });
    vlastni.push(prod);
    if (APP && APP.nastaveni) vlastni.push(appRadek(blokApp, APP.nastaveni, '\u2699\uFE0F', 'Nastavení aplikace'));
    if (vlastni.length) nav.appendChild(blokApp);
    function appRadek(blok, href, ik, nazev) {
      var a = novy('a', 'wgm-n-radek wgm-n-app');
      a.setAttribute('href', href);
      a.appendChild(novy('span', 'wgm-n-ikona', ik));
      a.appendChild(novy('span', 'wgm-n-text', nazev));
      blok.appendChild(a);
      return { a: a, slova: slova(nazev) };
    }

    // aktuální stránka: zvýraznit a rozbalit její skupinu
    var nej = 0;
    odkazy.forEach(function (o) { nej = Math.max(nej, o.skore); });
    odkazy.forEach(function (o) {
      if (!nej || o.skore !== nej) return;
      o.a.classList.add('wgm-zde');
      if (o.skupina) o.skupina.classList.add('wgm-otevrena', 'wgm-zde');
    });

    // Naposledy: adresy stránek z menu v localStorage hry (jen vlastní klíč, nic se nestahuje)
    if (nej) {
      var cur = odkazy.filter(function (o) { return o.skore === nej; })[0];
      var hist = [];
      try { hist = JSON.parse(localStorage.getItem(KLIC_POSLEDNI)); } catch (e) { /* nic */ }
      if (!Array.isArray(hist)) hist = [];
      hist = hist.filter(function (h) { return typeof h === 'string' && h !== cur.h; });
      var drive = hist.slice(0, 4);
      hist.unshift(cur.h);
      try { localStorage.setItem(KLIC_POSLEDNI, JSON.stringify(hist.slice(0, 5))); } catch (e) { /* soukromý režim */ }
      var pol = novy('div', 'wgm-n-pol');
      drive.forEach(function (h) {
        var o = odkazy.filter(function (x) { return x.h === h; })[0];
        if (!o) return;
        // jednoznačný popisek: skupina menu + stránka („Žebříček – Země“)
        var a = novy('a', null, o.skup && o.skup !== o.text ? o.skup + ' \u2013 ' + o.text : o.text);
        a.setAttribute('href', h);
        pol.appendChild(a);
      });
      if (pol.children.length) { posl.appendChild(novy('div', 'wgm-n-pl', 'Naposledy')); posl.appendChild(pol); }
    }

    // hledání: filtruje podle začátků slov v názvu stránky i skupiny, bez ohledu na diakritiku
    vstup.addEventListener('input', function () {
      var q = slova(vstup.value);
      nav.classList.toggle('wgm-hleda', q.length > 0);
      odkazy.concat(vlastni).forEach(function (o) { o.a.classList.toggle('wgm-skryt', q.length > 0 && !shoda(o.slova, q)); });
      nav.querySelectorAll('.wgm-n-sk, .wgm-n-blok').forEach(function (b) {
        b.classList.toggle('wgm-skryt', q.length > 0 && !b.querySelector('a[data-wgm-h]:not(.wgm-skryt), a.wgm-n-app:not(.wgm-skryt)'));
      });
    });

    // spodní lišta s oblíbenými stránkami
    var lista = nactiListu();
    var dole = novy('nav');
    dole.id = 'wgm-dole';
    dole.setAttribute('aria-label', 'Oblíbené stránky');
    function postavListu() {
      dole.textContent = '';
      lista.forEach(function (h) {
        var o = odkazy.filter(function (x) { return x.h === h; })[0];
        if (!o) return;
        var a = novy('a', o.a.classList.contains('wgm-zde') ? 'wgm-zde' : '');
        a.setAttribute('href', h);
        a.appendChild(novy('span', 'wgm-n-ikona', ikona(h)));
        a.appendChild(novy('span', 'wgm-d-t', o.text));
        if (znacky[h]) a.appendChild(novy('span', 'wgm-d-znacka', znacky[h]));
        dole.appendChild(a);
      });
      if (APP && APP.kalkulacka) {
        var ka = novy('a');
        ka.setAttribute('href', APP.kalkulacka);
        ka.appendChild(novy('span', 'wgm-n-ikona', '\uD83E\uDDEE'));
        ka.appendChild(novy('span', 'wgm-d-t', 'Kalkulačka'));
        dole.appendChild(ka);
      }
      var tm = novy('button');
      tm.type = 'button';
      tm.appendChild(novy('span', 'wgm-n-ikona', '☰'));
      tm.appendChild(novy('span', 'wgm-d-t', 'Menu'));
      if (maZnacku) tm.classList.add('wgm-tecka');
      tm.addEventListener('click', function () { otevri(!body.classList.contains('wgm-open')); });
      dole.appendChild(tm);
    }
    function oznacVybrane() { odkazy.forEach(function (o) { o.a.classList.toggle('wgm-pin', lista.indexOf(o.h) >= 0); }); }
    postavListu();
    oznacVybrane();

    // úprava lišty: v režimu úprav klepnutí na stránku ji přidá/odebere, místo otevření
    nav.addEventListener('click', function (e) {
      if (!nav.classList.contains('wgm-upravy')) return;
      var a = e.target.closest && e.target.closest('a[data-wgm-h]');
      if (!a) return;
      e.preventDefault();
      var h = a.getAttribute('data-wgm-h'), i = lista.indexOf(h);
      if (i >= 0) lista.splice(i, 1);
      else if (lista.length < MAX_LISTA) lista.push(h);
      else { infoText.textContent = 'Lišta je plná (' + MAX_LISTA + ' stránky). Nejdřív klepnutím nějakou odeber.'; return; }
      infoText.textContent = INFO_LISTA;
      ulozListu(lista);
      oznacVybrane();
      postavListu();
    });

    var pata = novy('div', 'wgm-n-pata');
    var upravit = novy('button', null, 'Upravit lištu');
    upravit.type = 'button';
    function nastavUpravy(on) {
      nav.classList.toggle('wgm-upravy', on);
      upravit.textContent = on ? 'Hotovo' : 'Upravit lištu';
      infoText.textContent = INFO_LISTA;
      if (on) nav.scrollTop = 0;
    }
    upravit.addEventListener('click', function () { nastavUpravy(!nav.classList.contains('wgm-upravy')); });
    hotovo.addEventListener('click', function () { nastavUpravy(false); });
    var klasik = novy('button', null, 'Klasický vzhled');
    klasik.type = 'button';
    klasik.id = 'wgm-klasik';
    klasik.addEventListener('click', function () { nastav(false); });
    pata.appendChild(upravit);
    pata.appendChild(klasik);
    if (odhlasit) {
      // Odhlásit až dole, červeně a s potvrzením; po potvrzení proběhne původní odkaz hry
      var od = novy('a', 'wgm-n-odhl', '\uD83D\uDEAA Odhlásit');
      od.setAttribute('href', odhlasit.getAttribute('href'));
      od.addEventListener('click', function (e) { if (!confirm('Odhlásit se ze hry?')) e.preventDefault(); });
      pata.appendChild(od);
    }
    nav.appendChild(pata);
    return { nav: nav, dole: dole, maZnacku: maZnacku, konecUprav: function () { if (nav.classList.contains('wgm-upravy')) nastavUpravy(false); } };
  }

  // Přehled surovin: hodnoty se opíšou (zkopírují) z #uLista, originál se skryje.
  // Kolo je v horní liště, proto se jeho buňka vynechá.
  // Kopie kusu stránky: bez id (ať se nebije s originálem) a s textem, který sleduje originál
  // (např. odpočet kola, který hra každou sekundu přepisuje).
  function klon(n) {
    var k = n.cloneNode(true);
    if (k.nodeType !== 1) return k;
    [k].concat([].slice.call(k.querySelectorAll('[id]'))).forEach(function (e) {
      var id = e.getAttribute('id');
      if (!id) return;
      e.removeAttribute('id');
      var o = doc.getElementById(id);
      if (o && window.MutationObserver) {
        new MutationObserver(function () { e.textContent = o.textContent; }).observe(o, { childList: true, characterData: true, subtree: true });
      }
    });
    return k;
  }

  function postavStav() {
    var u = doc.getElementById('uLista'), kam = doc.getElementById('uMenu');
    if (!u || !kam) return;
    var stav = novy('div');
    stav.id = 'wgm-stav';
    u.querySelectorAll('td').forEach(function (td) {
      var st = td.querySelector(':scope > strong');
      if (!st) return;
      var nazev = text(st).replace(/:\s*$/, '');
      if (/^Kol$/i.test(nazev)) return;
      var bunka = novy('div'), hodnota = novy('div', 'wgm-s-v'), pod = novy('div', 'wgm-s-z'), cil = hodnota;
      for (var n = st.nextSibling; n; n = n.nextSibling) {
        if (n.nodeName === 'BR') { cil = pod; continue; }
        cil.appendChild(klon(n));
      }
      // jednotka ($, t, MWh) patří k popisku, ať je v hodnotě víc místa
      var popis = novy('div', 'wgm-s-l', nazev);
      if (!hodnota.children.length) {
        var jm = /^(.*\d)\s*(\$|t|MWh)$/.exec(hodnota.textContent.trim());
        if (jm) { hodnota.textContent = jm[1]; popis.appendChild(novy('span', 'wgm-s-j', ' ' + jm[2])); }
      }
      bunka.appendChild(popis);
      bunka.appendChild(hodnota);
      if (pod.textContent.trim()) bunka.appendChild(pod);
      stav.appendChild(bunka);
    });
    if (!stav.children.length) return;
    stav.addEventListener('click', function () { stav.classList.toggle('wgm-s-vse'); });
    kam.appendChild(stav);
    html.classList.add('wgm-ma-stav');
  }

  // Široká tabulka se záhlavím -> karty: každý řádek samostatný blok,
  // buňky s popiskem ze záhlaví (data-wgm-l). Vrací false, když se nehodí.
  var KARTY_TRIDY = ['wgm-k-hlav', 'wgm-k-titul', 'wgm-k-sekce', 'wgm-k-radek', 'wgm-k-nazev', 'wgm-k-cely', 'wgm-k-akce', 'wgm-k-pul',
    'wgm-k-tlac', 'wgm-k-pilulka', 'wgm-k-vyber', 'wgm-k-poradi', 'wgm-k-prazdna', 'wgm-k-pruh', 'wgm-k-kratka', 'wgm-k-trh'];
  function uklidKarty(t) {
    KARTY_TRIDY.forEach(function (c) {
      t.querySelectorAll('.' + c).forEach(function (el) { el.classList.remove(c); });
    });
  }
  // Popisky sloupců ze záhlaví. Záhlaví přes víc sloupců typu
  // „Aktivní<br>Útok/Obrana/Dotace“ (colspan 3) dá každému sloupci vlastní popisek.
  var KRATKE = { Sp: 'Spokojenost', Kol: 'Kola', Arm: 'Armáda', Op: 'Operace', Ra: 'Rakety', Hod: 'Hodnost', 'H.': 'Hodnost' };
  // zkratka v záhlaví („Sp“, „Kol“) -> srozumitelný popisek (z title záhlaví, jinak ze slovníčku)
  function popisekSloupce(th) {
    var t = popisek(th), ti = th.getAttribute('title');
    if (t.length > 3 || !(KRATKE[t] || ti)) return t;
    return KRATKE[t] || ti.split(/[,.(]/)[0].trim() || t;
  }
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
        for (var c = 0; c < n; c++) out.push(c === 0 ? popisekSloupce(b[j]) : '');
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
    var hlav = null, dat = 0, c, rozdel = false, titulC = -1, husta = false, gen = false;
    var kratke = !t.querySelector('input, select, textarea');
    var radky = t.rows;
    for (var i = 0; i < radky.length; i++) {
      var r = radky[i], b = r.cells;
      var jenTh = b.length > 1;
      for (var j = 0; j < b.length; j++) if (b[j].tagName !== 'TH') { jenTh = false; break; }
      if (jenTh) {
        hlav = popiskySloupcu(b);
        rozdel = hlav.some(function (x) { return /vynalézají|Rozdělení/.test(x); });   // formulář s rozdělením v %
        // název karty: sloupec Země / Jméno, když existuje (ne první buňka, např. datum)
        titulC = hlav.indexOf('Země'); if (titulC < 0) titulC = hlav.indexOf('Jméno');
        husta = hlav.length >= 10;
        r.classList.add('wgm-k-hlav');
        if (!hlav.rozdelene && hlav[0].length >= 3 && titulC < 1) b[0].classList.add('wgm-k-titul');
        continue;
      }
      if (!hlav || b.length === 1) { r.classList.add('wgm-k-sekce'); continue; }
      r.classList.add('wgm-k-radek');
      dat++;
      // řádek jen s tlačítky nemá dostat popisek ze záhlaví sloupce
      if ([].every.call(b, function (x) { return !text(x) && x.querySelector('input[type=submit], input[type=button], button') &&
          !x.querySelector('input:not([type=submit]):not([type=button]):not([type=hidden]), select, textarea'); })) { r.classList.add('wgm-k-tlac'); continue; }
      var nazev = -1;
      if (titulC >= 0) {
        for (j = 0, c = 0; j < b.length; c += b[j].colSpan, j++) {
          if (c === titulC && text(b[j]).length >= 3 && !b[j].querySelector('input, select, textarea')) { nazev = j; break; }
        }
      }
      if (nazev < 0) nazev = nazevBunky(b);
      if (hlav.indexOf('Cena/kus') >= 0 || hlav.indexOf('Tržní cena') >= 0) r.classList.add('wgm-k-trh');
      for (j = 0, c = 0; j < b.length; c += b[j].colSpan, j++) {
        if (j === nazev) b[j].classList.add('wgm-k-nazev');
        else {
          if (hlav[c]) b[j].setAttribute('data-wgm-l', hlav[c]);
          else if (rozdel && !text(b[j]) && b[j].querySelector('input[type=text]')) b[j].setAttribute('data-wgm-l', 'Nově v %');
          else if (text(b[j]).length <= 14 && b[j].querySelector('a, input, button')) b[j].classList.add('wgm-k-akce');
          if (text(b[j]).length + (hlav[c] || '').length > 36) b[j].classList.add('wgm-k-cely');
          // generálové: přepínače Aktivní útok / obrana / dotace jako pilulky, Vybrat celé klepnutelné
          var rad = !text(b[j]) && b[j].querySelector('input[type=radio]');
          if (rad && /^(utocny|obranny|dotovany)$/.test(rad.name)) { b[j].classList.add('wgm-k-pilulka'); gen = true; }
          else if (rad && rad.name === 'vybrany') { b[j].classList.add('wgm-k-vyber'); gen = true; }
          // krátké hodnoty (datum, typ, prestiž) vedle sebe v jednom řádku
          if (kratke && !husta && titulC >= 0 && b[j].hasAttribute('data-wgm-l') && text(b[j]).length <= 14 && !b[j].querySelector('a, input, button')) b[j].classList.add('wgm-k-kratka');
          // husté karty: prázdné buňky pryč, pruh spokojenosti jako proužek
          if (husta && !/[^-–\s]/.test(text(b[j])) && !b[j].querySelector('img, a, input')) {
            b[j].classList.add(b[j].style.backgroundColor ? 'wgm-k-pruh' : 'wgm-k-prazdna');
            b[j].removeAttribute('data-wgm-l');
          }
        }
      }
      // husté karty: pořadí („1.“) před názvem na jednom řádku
      if (husta && nazev > 0 && /^\d+\.?$/.test(text(b[nazev - 1]))) { b[nazev - 1].classList.add('wgm-k-poradi'); b[nazev - 1].removeAttribute('data-wgm-l'); }
      if (rozdel) {
        // první dvě krátké hodnoty (Bodů, Efekt) vedle sebe
        var dvojice = [];
        for (j = 0; j < b.length && dvojice.length < 2; j++) {
          if (j !== nazev && b[j].hasAttribute('data-wgm-l')) dvojice.push(b[j]);
        }
        if (dvojice.length === 2 && dvojice.every(function (x) { return x.getAttribute('data-wgm-l').length + text(x).length <= 24; })) {
          dvojice.forEach(function (x) { x.classList.add('wgm-k-pul'); });
        }
      }
    }
    if (dat < 2) { uklidKarty(t); return false; }
    if (husta) t.classList.add('wgm-k-husta');
    if (gen) t.classList.add('wgm-gen');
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
  // Tabulka, kde jsou popisky v jedné buňce pod sebou (oddělené <br>) a hodnoty v sousední:
  // na úzkém displeji se popisky zalomí a přestanou sedět s hodnotami. Doplní se kopie jako
  // seznam „popisek … hodnota“ (nový řádek tabulky), původní řádky se jen skryjí.
  function radkyBunky(td) {
    var r = [[]];
    for (var n = td.firstChild; n; n = n.nextSibling) {
      if (n.nodeName === 'BR') r.push([]); else r[r.length - 1].push(n);
    }
    return r.filter(function (x) { return x.some(function (n) { return n.nodeType === 1 || n.textContent.trim(); }); });
  }
  function seznam(t) {
    if (t.querySelector('tr.wgm-sz-tr')) return true;   // už postavený (přepočet po změně šířky)
    if (t.querySelector('table, input, select, textarea')) return false;
    var kusy = [], sloupcu = 1, nadpisy = null;
    for (var i = 0; i < t.rows.length; i++) {
      var c = t.rows[i].cells;
      // prázdný řádek (např. na konci hlavičky zprávy tajné služby) tabulku nevyřadí
      if ([].every.call(c, function (x) { return !text(x) && !x.querySelector('img, input, a'); })) continue;
      sloupcu = Math.max(sloupcu, c.length);
      if ([].every.call(c, function (x) { return x.tagName === 'TH'; })) {
        // jeden nadpis přes celou tabulku, nebo nadpisy skupin po dvou sloupcích (Detaily)
        if (c.length === 1) kusy.push({ nadpis: text(c[0]) });
        else nadpisy = [].every.call(c, function (x) { return x.colSpan === 2; }) ? [].map.call(c, text) : null;
        continue;
      }
      // řádek záhlaví z buněk s jedním <strong> (Typ hodnocení | Pořadí) se přeskočí
      if ([].every.call(c, function (x) { return x.children.length === 1 && x.children[0].tagName === 'STRONG' && !x.querySelector('br') && text(x) === text(x.children[0]); })) continue;
      if (c.length % 2) return false;
      for (var j = 0; j < c.length; j += 2) {
        var l = radkyBunky(c[j]), v = radkyBunky(c[j + 1]);
        if (l.length < 3 || l.length !== v.length) return false;
        if (nadpisy && nadpisy.length === c.length / 2) kusy.push({ nadpis: nadpisy[j / 2] });
        kusy.push({ l: l, v: v });
      }
      nadpisy = null;
    }
    if (!kusy.some(function (k) { return k.l; })) return false;
    var tr = novy('tr', 'wgm-sz-tr'), td = novy('td'), box = novy('div', 'wgm-seznam');
    td.colSpan = sloupcu;
    kusy.forEach(function (k) {
      if (k.nadpis != null) { if (k.nadpis) box.appendChild(novy('div', 'wgm-sz-h', k.nadpis)); return; }
      k.l.forEach(function (radek, i) {
        var r = novy('div', 'wgm-sz-r'), a = novy('div', 'wgm-sz-l'), b = novy('div', 'wgm-sz-v');
        radek.forEach(function (n) { a.appendChild(klon(n)); });
        k.v[i].forEach(function (n) { b.appendChild(klon(n)); });
        r.appendChild(a);
        r.appendChild(b);
        box.appendChild(r);
      });
      box.appendChild(novy('div', 'wgm-sz-odd'));
    });
    td.appendChild(box);
    tr.appendChild(td);
    (t.tBodies[0] || t).appendChild(tr);
    return true;
  }

  // tabulka „popisek | hodnota“: aspoň 3 řádky se dvěma buňkami, jinak jen nadpisy, žádná políčka
  function zacinaImg(td) {
    var n = td.firstChild;
    while (n && n.nodeType === 3 && !n.nodeValue.trim()) n = n.nextSibling;
    return !!n && n.tagName === 'IMG';
  }
  function kv(t) {
    if (t.querySelector('input, select, textarea')) return false;
    var dvou = 0, soucet = 0, nejdelsi = 0;
    for (var i = 0; i < t.rows.length; i++) {
      var c = t.rows[i].cells;
      if (c.length === 2 && zacinaImg(c[0]) && zacinaImg(c[1])) return false;   // legenda s ikonami (Žebříček): dva sloupce vedle sebe, ne popisek a hodnota
      if (c.length === 2 && c[0].tagName === 'TD' && c[1].tagName === 'TD') { dvou++; var d = text(c[1]).length; soucet += d; nejdelsi = Math.max(nejdelsi, d); }
      else if (c.length > 1 && c[0].tagName === 'TD') return false;
    }
    if (!(dvou >= 3 && dvou >= t.rows.length * 0.6)) return false;
    // 'log' = deník (dlouhé zprávy, Archiv), 'kv-text' = občas dlouhý popis (Schopnosti generálů), jinak 'kv'
    return soucet / dvou > 40 ? 'log' : nejdelsi > 40 ? 'kv-text' : 'kv';
  }

  // Texty: malé písmo zvětšit, dlouhé texty na střed zarovnat vlevo a návody (odstavce) sbalit,
  // řádky odkazů oddělené „|“ ukázat jako tlačítka. Jen třídy, nic se nepřesouvá.
  var TEXT_TRIDY = ['wgm-min', 'wgm-cti', 'wgm-text', 'wgm-dlouhy', 'wgm-rozbaleny', 'wgm-odkazy', 'wgm-cislo', 'wgm-vysledek',
    'wgm-pk-vyn', 'wgm-pk-chybi', 'wgm-pk-mame', 'wgm-pk-nespl', 'wgm-pk-zb', 'wgm-vlada'];
  function uklidTexty(obsah) {
    TEXT_TRIDY.forEach(function (c) {
      obsah.querySelectorAll('.' + c).forEach(function (el) { el.classList.remove(c); });
    });
  }
  function texty(obsah) {
    var tw = doc.createTreeWalker(obsah, 4), n, videne = new Set();   // 4 = jen textové uzly
    while ((n = tw.nextNode())) {
      var e = n.parentElement;
      if (!e || n.textContent.trim().length < 2 || videne.has(e)) continue;
      videne.add(e);
      var cs = getComputedStyle(e), fs = parseFloat(cs.fontSize);
      if (fs < 12) e.classList.add('wgm-min');
      else if (fs < 14 && ((/^(block|list-item)$/.test(cs.display) && (e.innerText || '').length > 30) ||
          (cs.display === 'table-cell' && (e.innerText || '').length > 80))) e.classList.add('wgm-cti');
    }
    obsah.querySelectorAll('p, div, center, td, font, span, b').forEach(function (e) {
      var t = e.innerText || '';
      if (t.length < 120 || e.querySelector('table, input, select, textarea') || e.closest('.wgm-karty, [class*="forum"]')) return;
      var cs = getComputedStyle(e);
      if (cs.textAlign !== 'center') return;
      // jen nejmenší blok, který text obsahuje (ne celý obal stránky)
      for (var c = e.firstElementChild; c; c = c.nextElementSibling) if ((c.innerText || '').length > t.length * 0.7) return;
      e.classList.add(t.length > 250 && e.tagName === 'P' && cs.display === 'block' ? 'wgm-dlouhy' : 'wgm-text');
    });
    obsah.querySelectorAll('p, div, center, span, b, font, strong').forEach(function (e) {
      var a = 0, odd = 0;
      for (var n = e.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 1) { if (n.tagName === 'A') a++; else if (n.tagName !== 'BR') return; }
        else if (n.nodeType === 3) {
          var x = n.textContent.trim();
          if (!x) continue;
          if (/^[|·•]+$/.test(x)) odd++; else return;
        }
      }
      if (a >= 2 && odd >= 1) e.classList.add('wgm-odkazy');
    });
    // Fórum: nástěnka s pravidly sbalená na pár řádků
    var tabule = obsah.querySelector('#board');
    if (tabule) tabule.classList.add('wgm-dlouhy');
    // Naše zprávy: typ „vláda“ (jde z ní spočítat útok) zvýrazněný
    obsah.querySelectorAll('tr').forEach(function (tr) {
      if (!tr.querySelector('a[href*="s=viewspye"]')) return;
      [].forEach.call(tr.cells, function (x) { if (text(x) === 'vláda') x.classList.add('wgm-vlada'); });
    });
    // Pracovna: úvodní box (uvítání, kredity, WG Plus) sbalený
    var uvod = obsah.querySelector('table');
    if (uvod && !uvod.querySelector('table') && /Vítej/.test(uvod.textContent) && /kredit/.test(uvod.textContent)) uvod.classList.add('wgm-dlouhy');
    // krátká čísla vedle dlouhého textu (Utopie) se nezalamují, ať se zúží text, ne číslo
    obsah.querySelectorAll('table').forEach(function (t) {
      if (/wgm-(karty|siroka|tesna|pod|seznam-t|kv|log|rozvrh|sloupce|zalom)/.test(t.className) || t.querySelector('table')) return;
      var bunky = t.querySelectorAll('td');
      if (![].some.call(bunky, function (x) { return text(x).length > 80; })) return;
      [].forEach.call(bunky, function (x) {
        var tx = text(x);
        if (tx.length <= 20 && /\d/.test(tx) && !x.querySelector('input, select, textarea')) x.classList.add('wgm-cislo');
      });
    });
    obsah.querySelectorAll('.badtext, .goodtext').forEach(function (e) {
      if (/udělat revoluci/.test(e.textContent)) { e.classList.remove('wgm-min'); e.classList.add('wgm-vysledek'); }
    });
    // číselná políčka hry: číselná klávesnice (tel má i *, kterou hra v některých polích čte)
    obsah.querySelectorAll('input.short, input.ushort').forEach(function (i) { i.setAttribute('inputmode', 'tel'); });
    // Pokroky: stav karty (vynaleznout / chybí prostředky / máme / nesplněno); „Máme“ a „Nesplněno“ sbalené
    obsah.querySelectorAll('td.imprname').forEach(function (td) {
      var tr = td.parentElement, tx = text(td), c = null;
      if (!td.getClientRects().length) return;   // druhá, skrytá kopie tabulky
      if (td.querySelector('a[href*="&pokrok="]')) c = 'wgm-pk-vyn';
      else if (/Nedostatek prostředků/.test(tx)) c = 'wgm-pk-chybi';
      else if (/Nejsou splněny podmínky/.test(tx)) c = 'wgm-pk-nespl';
      else if (/^Máme/.test(tx)) c = 'wgm-pk-mame';
      if (!c) return;
      tr.classList.add(c);
      if (c === 'wgm-pk-nespl' || c === 'wgm-pk-mame') tr.classList.add('wgm-pk-zb');
    });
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
      t.classList.remove('wgm-rozvrh', 'wgm-siroka', 'wgm-pres', 'wgm-zalom', 'wgm-karty', 'wgm-pod', 'wgm-tesna', 'wgm-sloupce', 'wgm-seznam-t', 'wgm-kv', 'wgm-kv-text', 'wgm-log', 'wgm-k-husta', 'wgm-gen');
      uklidKarty(t);
    });
    uklidTexty(obsah);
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
      if (seznam(t)) { t.classList.add('wgm-seznam-t'); return; }
      var druh = kv(t);
      if (druh) { if (druh === 'log') t.classList.add('wgm-log'); else { t.classList.add('wgm-kv'); if (druh === 'kv-text') t.classList.add('wgm-kv-text'); } return; }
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
    texty(obsah);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', priprav);
  else priprav();
})();
