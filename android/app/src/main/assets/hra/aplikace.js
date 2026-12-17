/* WG kalkulačka (Android) — úpravy panelu „Spočítat“ pro telefon.
 * Jen styly: tlačítko Spočítat jako velké plovoucí tlačítko nad spodní lištou, panel s výsledkem
 * jako list vysunutý zespodu. Nic neklikne, nic neodesílá. */
(function () {
  'use strict';
  var doc = document;
  var TLACITKO = 'button[title^="WG bojová kalkulačka"]';

  var styl = doc.createElement('style');
  styl.id = 'wga-styl';
  styl.textContent = [
    TLACITKO + ' { position: fixed !important; right: 14px !important; top: auto !important;',
    '  bottom: calc(74px + env(safe-area-inset-bottom)) !important; z-index: 10003 !important; margin: 0 !important;',
    '  padding: 13px 22px !important; font: bold 16px verdana, arial, sans-serif !important; border-radius: 26px !important;',
    '  box-shadow: 0 4px 16px rgba(0, 0, 0, .55) !important; }',
    // klasický vzhled (bez spodní lišty): nad velkým tlačítkem „Mobilní vzhled“, ať se nepřekrývají
    'html:not(.wgm) ' + TLACITKO + ' { bottom: calc(140px + env(safe-area-inset-bottom)) !important; }',
    // sbalený list se zastaví nad spodní lištou (v klasickém vzhledu lišta není)
    '#wg-kalkulacka-panel { --wga-dole: calc(60px + env(safe-area-inset-bottom)); }',
    'html:not(.wgm) #wg-kalkulacka-panel { --wga-dole: 8px; }'
  ].join('\n');
  (doc.head || doc.documentElement).appendChild(styl);

  // Panel s výsledkem je ve stínovém DOM (styly stránky na něj nedosáhnou): styl se mu přidá dovnitř,
  // jakmile ho rozšíření vloží do stránky. !important přebije i polohu z přetahování za lištu.
  var LIST = [
    '@media (max-width: 600px) {',
    '  .p { left: 0 !important; right: 0 !important; top: auto !important; bottom: 0 !important; width: auto !important;',
    '    max-height: 85vh !important; border-radius: 16px 16px 0 0 !important; font-size: 15px !important; border-bottom: 0 !important; }',
    '  .hd { padding: 12px 10px 12px 14px !important; border-radius: 15px 15px 0 0 !important; cursor: default !important; }',
    '  .hd b { font-size: 15px !important; }',
    '  .mini { font-size: 14px !important; }',
    '  .p.min { bottom: var(--wga-dole, 60px) !important; left: 8px !important; right: 8px !important; border-radius: 16px !important; }',
    '  .p.min .hd { border-radius: 15px !important; cursor: pointer !important; }',
    '  .x { font-size: 26px !important; width: 48px !important; height: 44px !important; line-height: 44px !important; }',
    '  .bd { padding: 12px 14px calc(16px + env(safe-area-inset-bottom)) !important; }',
    '  .muted, .sm, td, th, .warn, .ok { font-size: 14px !important; }',
    '  .tiles .h, .t .rng, legend { font-size: 13px !important; }',
    '  .t .big { font-size: 19px !important; }',
    '  .t .bon, .tiles .r, .g span { font-size: 13px !important; }',
    '  .q { padding: 7px 10px !important; font-size: 14px !important; min-height: 44px; min-width: 44px; box-sizing: border-box;',
    '    display: inline-flex; align-items: center; justify-content: center; }',
    '  .pk .q { font-size: 13px !important; display: block; line-height: 30px; padding: 7px 8px !important; }',
    '  .row, .pk { gap: 8px !important; }',
    '  .b { padding: 11px 14px !important; font-size: 15px !important; min-height: 44px; box-sizing: border-box; }',
    // „Otevřít celou kalkulačku“ a „Kopírovat“ jsou vidět vždy, ne až na konci dlouhého listu
    '  .acts { position: sticky; bottom: 0; background: #fff; margin: 10px -14px calc(-16px - env(safe-area-inset-bottom));',
    '    padding: 8px 14px calc(8px + env(safe-area-inset-bottom)); }',
    '  input, select { font-size: 15px !important; padding: 6px 5px !important; min-height: 44px; box-sizing: border-box; }',
    '  input[type=number], input.num { width: 60px !important; }',
    '  .g { grid-template-columns: 56px minmax(0, 1fr) minmax(0, 1fr) 54px !important; gap: 6px !important; }',
    '}',
    '@media (max-width: 600px) and (prefers-color-scheme: dark) { .acts { background: #1e2633; } }'
  ].join('\n');
  function upravPanel() {
    var host = doc.getElementById('wg-kalkulacka-panel');
    if (!host || !host.shadowRoot || host.shadowRoot.getElementById('wga-list')) return;
    var s = doc.createElement('style');
    s.id = 'wga-list';
    s.textContent = LIST;
    host.shadowRoot.appendChild(s);
  }
  new MutationObserver(upravPanel).observe(doc.documentElement, { childList: true });
})();
