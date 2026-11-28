// WG bojová kalkulačka — záložka (bookmarklet) pro mobil i počítač.
// Na stránce zprávy tajné služby přečte text zprávy a otevře kalkulačku s daty za „#wg=“
// (stejný formát jako rozšíření, viz extension/core.js). Na server hry nic neposílá.
// Diakritiku, mřížku a procento (smí být jen v řetězcích a regexech) převede build.js na escape
// sekvence, jinak by adresa javascript: nefungovala. Každý příkaz končí „;“,
// komentáře jen na samostatných řádcích — build.js řádky jen ořízne a spojí.
(function () {
  // tabulka jednotek: samotní Vojáci nestačí, horní lišta hry může ukazovat vlastní vojáky
  var re = { h: /Typ zprávy/, j: { test: function (t) { return /Vojáci/.test(t) && /Bunkry/.test(t) && /Mechov/.test(t); } } };
  // nejmenší tabulka s hlavičkou zprávy a nejmenší s jednotkami (horní lišta hry má vlastní rozlohu)
  var tabulky = [].slice.call(document.querySelectorAll('table'));
  var nejmensi = function (prvky, r) {
    var b = null;
    prvky.forEach(function (e) { var t = e.textContent || ''; if (r.test(t) && (!b || t.length < b.textContent.length)) b = e; });
    return b;
  };
  var h = nejmensi(tabulky, re.h), j = nejmensi(tabulky, re.j), casti;
  if (h && j) casti = h === j || h.contains(j) ? [h] : j.contains(h) ? [j] : [h, j];
  else {
    var oba = [].slice.call(document.body.querySelectorAll('*')).filter(function (e) { return !/^(SCRIPT|STYLE)$/.test(e.tagName) && re.h.test(e.textContent) && re.j.test(e.textContent); });
    var e = nejmensi(oba, /./);
    casti = e ? [e] : [];
  }
  if (!casti.length) { alert('WG kalkulačka: tady není zpráva tajné služby (infiltrace vlády).'); return; }
  var text = casti.map(function (e) { return e.innerText; }).join('\n\n');
  var data = JSON.stringify({ v: 1, varianta: /^gold\./i.test(location.hostname) ? 'gwg' : 'pub', text: text });
  var b64 = btoa(unescape(encodeURIComponent(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  var url = 'https://dstodu.github.io/wg-kalkulacka/#wg=' + b64;
  // nová karta; když ji prohlížeč zablokuje (mobil), otevře se kalkulačka v téhle kartě
  var w = window.open(url, '_blank');
  if (!w) location.href = url;
})();
