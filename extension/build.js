// Zkopíruje model, data a parser z js/ do extension/lib/ (rozšíření je musí mít u sebe).
// Spuštění: node extension/build.js   (tests/run.js hlídá, že kopie sedí)
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const lib = path.join(__dirname, 'lib');
fs.mkdirSync(lib, { recursive: true });
for (const f of ['data.js', 'model.js', 'parser.js']) {
  fs.copyFileSync(path.join(root, 'js', f), path.join(lib, f));
  console.log('lib/' + f);
}
