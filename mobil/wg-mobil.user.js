// ==UserScript==
// @name         WG mobil
// @namespace    https://dstodu.github.io/wg-kalkulacka/
// @version      0.3.0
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
    '#wgm-bar, #wgm-zastena, #wgm-nav, #wgm-dole, #wgm-stav, #wgm-mobil { display: none; }',
    'tr.wgm-sz-tr { display: none; }',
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
    '#wgm-nav .wgm-n-info { display: none; padding: 10px 14px; font-size: 13px; color: #ffcc33; background: #262010; }',
    '#wgm-nav.wgm-upravy .wgm-n-info { display: block; }',
    '#wgm-nav .wgm-n-zeme { display: flex; align-items: center; gap: 8px; padding: 10px 14px; color: #999; font-size: 13px; border-bottom: 1px solid #222; }',
    '#wgm-nav .wgm-n-zeme:empty, #wgm-nav.wgm-hleda .wgm-n-zeme { display: none; }',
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
    '#wgm-nav .wgm-n-pata button { display: block; width: 100%; min-height: 44px; margin: 0; padding: 6px; font: 14px verdana, arial, sans-serif; color: #ccc;',
    '  background: #2a2a2a; border: 1px solid #4a4a4a; border-radius: 8px; }',
    // spodní lišta: oblíbené stránky (volí si hráč) a menu, na dosah palce
    S + ' #wgm-dole { display: flex; }',
    '#wgm-dole { display: none; position: fixed; left: 0; right: 0; bottom: 0; z-index: 10002; height: calc(60px + env(safe-area-inset-bottom));',
    '  padding-bottom: env(safe-area-inset-bottom); box-sizing: border-box; background: #1b1b1b; border-top: 1px solid #3a3a3a;',
    '  font: 11px/1.15 verdana, arial, sans-serif; }',
    '#wgm-dole a, #wgm-dole button { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;',
    '  margin: 0; padding: 4px 2px; color: #bbb; background: none; border: 0; border-radius: 0; text-decoration: none; font: inherit; min-height: 0; }',
    '#wgm-dole .wgm-d-t { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '#wgm-dole .wgm-zde { color: #ff9933; }',
    // přehled surovin místo stavové tabulky (hodnoty opsané z #uLista)
    S + '.wgm-ma-stav #uLista { display: none; }',
    S + ' #wgm-stav { display: grid; }',
    '#wgm-stav { display: none; grid-template-columns: 1fr 1fr; gap: 6px; margin: 2px 0 8px; font-family: verdana, arial, sans-serif; text-align: left; }',
    '#wgm-stav > div { min-width: 0; padding: 6px 10px; background: #1d1d1d; border: 1px solid #333; border-radius: 8px; }',
    '#wgm-stav .wgm-s-l { font-size: 11px; color: #999; }',
    '#wgm-stav .wgm-s-v { font-size: 15px; font-weight: 700; color: #eee; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '#wgm-stav .wgm-s-z { font-size: 12px; color: #aaa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '#wgm-stav .plus { color: #55dd55; } #wgm-stav .minus { color: #ff5555; }',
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
    S + ' .wgm-obsah .wgm-cti { font-size: 15px !important; line-height: 1.45 !important; }',
    S + ' .wgm-obsah .wgm-text, ' + S + ' .wgm-obsah .wgm-dlouhy { text-align: left !important; line-height: 1.45; }',
    S + ' .wgm-obsah .wgm-dlouhy:not(.wgm-rozbaleny) { position: relative; max-height: 6.6em; overflow: hidden; cursor: pointer; }',
    S + ' .wgm-obsah .wgm-dlouhy:not(.wgm-rozbaleny)::after { content: "Zobrazit celé \\25BE"; position: absolute; left: 0; right: 0; bottom: 0;',
    '  padding: 22px 0 2px; text-align: center; font-size: 13px; font-weight: 700; color: #ff9933; background: linear-gradient(rgba(12,12,12,0), #0c0c0c 65%); }',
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

    // aktuální stránka podle p= a s= v adrese (3 = přesně, 2 = p i s, 1 = jen p)
    var zde = location.search.replace(/^\?/, '');
    var p = /(?:^|&)p=([^&]*)/.exec(zde), s = /(?:^|&)s=([^&]*)/.exec(zde);
    function skore(h) {
      if (!p || !h || h.indexOf('index.php?') !== 0) return 0;
      if (h === 'index.php' + location.search) return 3;
      var hp = /[?&]p=([^&]*)/.exec(h), hs = /[?&]s=([^&]*)/.exec(h);
      if (!hp || hp[1] !== p[1]) return 0;
      if (s && hs) return hs[1] === s[1] ? 2 : 0;
      return 1;
    }
    function jeZde(a) { return skore(a.getAttribute('href') || '') > 0; }

    // vlastní menu a spodní lišta, postavené z odkazů původního menu
    var m = postavMenu(menu, skore, otevri, body);
    body.appendChild(m.nav);
    body.appendChild(m.dole);
    postavStav();

    var aktivni = null;
    doc.querySelectorAll('#uMenu a').forEach(function (a) {
      if (!aktivni && jeZde(a)) { aktivni = a; a.classList.add('wgm-zde'); setTimeout(function () { a.scrollIntoView({ block: 'nearest', inline: 'center' }); }, 0); }
    });
    // název v liště: aktivní záložka podmenu, jinak první nadpis (ten se pak skryje)
    var h1 = obsah.querySelector('h1');
    if (!aktivni && h1) h1.classList.add('wgm-h1');
    lista.querySelector('.wgm-t').textContent = text(aktivni) || text(h1) || doc.title;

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
    prepocet();
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(prepocet, 150); });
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
    var info = novy('div', 'wgm-n-info', INFO_LISTA);
    nav.appendChild(info);
    var zeme = novy('div', 'wgm-n-zeme');
    nav.appendChild(zeme);

    var odkazy = [];   // { a, h, text, hledej, skore, skupina }
    function odkaz(x, trida, sIkonou, skupina, nazevSkupiny) {
      var h = x.getAttribute('href');
      var a = novy('a', trida);
      a.setAttribute('href', h);
      a.setAttribute('data-wgm-h', h);
      if (x.getAttribute('target')) { a.setAttribute('target', x.getAttribute('target')); a.setAttribute('rel', 'noopener'); }
      if (sIkonou) a.appendChild(novy('span', 'wgm-n-ikona', ikona(h)));
      a.appendChild(novy('span', 'wgm-n-text', text(x)));
      odkazy.push({ a: a, h: h, text: text(x), hledej: bezDiakritiky(text(x) + ' ' + (nazevSkupiny || '')), skore: skore(h), skupina: skupina });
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
          if (znacka && text(znacka)) r.appendChild(novy('span', 'wgm-n-znacka', text(znacka).replace(/[()]/g, '')));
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

    // aktuální stránka: zvýraznit a rozbalit její skupinu
    var nej = 0;
    odkazy.forEach(function (o) { nej = Math.max(nej, o.skore); });
    odkazy.forEach(function (o) {
      if (!nej || o.skore !== nej) return;
      o.a.classList.add('wgm-zde');
      if (o.skupina) o.skupina.classList.add('wgm-otevrena', 'wgm-zde');
    });

    // hledání: filtruje podle názvu stránky i skupiny, bez ohledu na diakritiku
    vstup.addEventListener('input', function () {
      var q = bezDiakritiky(vstup.value.trim());
      nav.classList.toggle('wgm-hleda', !!q);
      odkazy.forEach(function (o) { o.a.classList.toggle('wgm-skryt', !!q && o.hledej.indexOf(q) < 0); });
      nav.querySelectorAll('.wgm-n-sk, .wgm-n-blok').forEach(function (b) {
        b.classList.toggle('wgm-skryt', !!q && !b.querySelector('a[data-wgm-h]:not(.wgm-skryt)'));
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
        dole.appendChild(a);
      });
      var tm = novy('button');
      tm.type = 'button';
      tm.appendChild(novy('span', 'wgm-n-ikona', '☰'));
      tm.appendChild(novy('span', 'wgm-d-t', 'Menu'));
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
      else { info.textContent = 'Lišta je plná (' + MAX_LISTA + ' stránky). Nejdřív klepnutím nějakou odeber.'; return; }
      info.textContent = INFO_LISTA;
      ulozListu(lista);
      oznacVybrane();
      postavListu();
    });

    var pata = novy('div', 'wgm-n-pata');
    var upravit = novy('button', null, 'Upravit lištu');
    upravit.type = 'button';
    upravit.addEventListener('click', function () {
      var on = !nav.classList.contains('wgm-upravy');
      nav.classList.toggle('wgm-upravy', on);
      upravit.textContent = on ? 'Hotovo' : 'Upravit lištu';
      info.textContent = INFO_LISTA;
      if (on) nav.scrollTop = 0;
    });
    var klasik = novy('button', null, 'Klasický vzhled');
    klasik.type = 'button';
    klasik.id = 'wgm-klasik';
    klasik.addEventListener('click', function () { nastav(false); });
    pata.appendChild(upravit);
    pata.appendChild(klasik);
    nav.appendChild(pata);
    return { nav: nav, dole: dole };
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
      bunka.appendChild(novy('div', 'wgm-s-l', nazev));
      bunka.appendChild(hodnota);
      if (pod.textContent.trim()) bunka.appendChild(pod);
      stav.appendChild(bunka);
    });
    if (!stav.children.length) return;
    kam.appendChild(stav);
    html.classList.add('wgm-ma-stav');
  }

  // Široká tabulka se záhlavím -> karty: každý řádek samostatný blok,
  // buňky s popiskem ze záhlaví (data-wgm-l). Vrací false, když se nehodí.
  var KARTY_TRIDY = ['wgm-k-hlav', 'wgm-k-titul', 'wgm-k-sekce', 'wgm-k-radek', 'wgm-k-nazev', 'wgm-k-cely', 'wgm-k-akce'];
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
          else if (text(b[j]).length <= 14 && b[j].querySelector('a, input, button')) b[j].classList.add('wgm-k-akce');
          if (text(b[j]).length + (hlav[c] || '').length > 36) b[j].classList.add('wgm-k-cely');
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
      sloupcu = Math.max(sloupcu, c.length);
      if ([].every.call(c, function (x) { return x.tagName === 'TH'; })) {
        // jeden nadpis přes celou tabulku, nebo nadpisy skupin po dvou sloupcích (Detaily)
        if (c.length === 1) kusy.push({ nadpis: text(c[0]) });
        else nadpisy = [].every.call(c, function (x) { return x.colSpan === 2; }) ? [].map.call(c, text) : null;
        continue;
      }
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
  function kv(t) {
    if (t.querySelector('input, select, textarea')) return false;
    var dvou = 0;
    for (var i = 0; i < t.rows.length; i++) {
      var c = t.rows[i].cells;
      if (c.length === 2 && c[0].tagName === 'TD' && c[1].tagName === 'TD') dvou++;
      else if (c.length > 1 && c[0].tagName === 'TD') return false;
    }
    return dvou >= 3 && dvou >= t.rows.length * 0.6;
  }

  // Texty: malé písmo zvětšit, dlouhé texty na střed zarovnat vlevo a návody (odstavce) sbalit,
  // řádky odkazů oddělené „|“ ukázat jako tlačítka. Jen třídy, nic se nepřesouvá.
  var TEXT_TRIDY = ['wgm-min', 'wgm-cti', 'wgm-text', 'wgm-dlouhy', 'wgm-rozbaleny', 'wgm-odkazy'];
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
      t.classList.remove('wgm-rozvrh', 'wgm-siroka', 'wgm-pres', 'wgm-zalom', 'wgm-karty', 'wgm-pod', 'wgm-tesna', 'wgm-sloupce', 'wgm-seznam-t', 'wgm-kv');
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
      if (kv(t)) { t.classList.add('wgm-kv'); return; }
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
