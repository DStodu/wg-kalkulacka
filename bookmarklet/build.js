// Ze zdroje bookmarklet/zalozka.js udělá adresu „javascript:…“ a uloží ji do js/zalozka-kod.js,
// odkud si ji bere stránka zalozka.html. Spuštění: node bookmarklet/build.js
// (tests/run.js hlídá, že js/zalozka-kod.js odpovídá zdroji)
'use strict';
const fs = require('fs');
const path = require('path');

function sestav(zdroj) {
  const kod = zdroj.split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('//'))
    .join('');
  // diakritika, „#“ (konec adresy) a „%“ (URL escape) → \uXXXX; ve zdroji jsou jen v řetězcích a regexech
  const ascii = kod.replace(/[^\x20-\x7e]|[#%]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  return 'javascript:' + ascii;
}

if (require.main === module) {
  const root = path.join(__dirname, '..');
  const url = sestav(fs.readFileSync(path.join(__dirname, 'zalozka.js'), 'utf8'));
  fs.writeFileSync(path.join(root, 'js/zalozka-kod.js'),
    '// Vygenerováno z bookmarklet/zalozka.js (node bookmarklet/build.js) — needitovat ručně.\n' +
    'window.WG_ZALOZKA = ' + JSON.stringify(url) + ';\n');
  console.log(`js/zalozka-kod.js (${url.length} znaků)`);
}

module.exports = { sestav };
