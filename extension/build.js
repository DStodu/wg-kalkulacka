// Sestavení rozšíření. Spuštění: node extension/build.js
//  1. zkopíruje model, data a parser z js/ do extension/lib/ (rozšíření je musí mít u sebe),
//  2. zabalí rozšíření do rozsireni/wg-kalkulacka-rozsireni.zip (ke stažení z webu kalkulačky),
//  3. zapíše rozsireni/verze.json — podle ní panel pozná, že je venku novější verze.
// Zip je deterministický (bez komprese, pevné datum, konce řádků LF), takže se změní jen se změnou
// obsahu; tests/run.js hlídá, že kopie, zip i verze sedí.
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const SLOZKA = 'wg-kalkulacka-rozsireni';      // složka uvnitř zipu = složka, kterou uživatel vybere v Chrome
const SOUBORY = ['manifest.json', 'core.js', 'content.js', 'lib/data.js', 'lib/model.js', 'lib/parser.js', 'README.md'];
const ZIP = path.join(root, 'rozsireni', 'wg-kalkulacka-rozsireni.zip');
const VERZE = path.join(root, 'rozsireni', 'verze.json');

function zkopirujLib() {
  fs.mkdirSync(path.join(__dirname, 'lib'), { recursive: true });
  for (const f of ['data.js', 'model.js', 'parser.js']) fs.copyFileSync(path.join(root, 'js', f), path.join(__dirname, 'lib', f));
}

/* ---------- minimální zip (metoda „stored“) ---------- */
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// pevné datum 1. 1. 2026 00:00 (DOS formát), ať se zip nemění jen kvůli času sestavení
const DOS_CAS = 0, DOS_DATUM = ((2026 - 1980) << 9) | (1 << 5) | 1;

function zip(polozky) {           // polozky: [{ jmeno, data: Buffer }]
  const casti = [], adresar = [];
  let offset = 0;
  for (const { jmeno, data } of polozky) {
    const n = Buffer.from(jmeno, 'utf8');
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt16LE(DOS_CAS, 10); lh.writeUInt16LE(DOS_DATUM, 12); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26); lh.writeUInt16LE(0, 28);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(DOS_CAS, 12); ch.writeUInt16LE(DOS_DATUM, 14); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(n.length, 28);
    ch.writeUInt32LE(offset, 42);
    casti.push(lh, n, data);
    adresar.push(ch, n);
    offset += lh.length + n.length + data.length;
  }
  const cd = Buffer.concat(adresar);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(polozky.length, 8); end.writeUInt16LE(polozky.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...casti, cd, end]);
}

/* obsah balíčku ze souborů v extension/ (CRLF → LF, ať nezáleží na nastavení gitu) */
function balicek() {
  const verze = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8')).version;
  const polozky = SOUBORY.map(f => ({
    jmeno: `${SLOZKA}/${f}`,
    data: Buffer.from(fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n'), 'utf8'),
  }));
  return { verze, zip: zip(polozky), json: JSON.stringify({ verze, zip: 'rozsireni/wg-kalkulacka-rozsireni.zip' }, null, 2) + '\n' };
}

if (require.main === module) {
  zkopirujLib();
  const b = balicek();
  fs.mkdirSync(path.dirname(ZIP), { recursive: true });
  fs.writeFileSync(ZIP, b.zip);
  fs.writeFileSync(VERZE, b.json);
  console.log(`lib/ zkopírováno; rozsireni/wg-kalkulacka-rozsireni.zip (${b.verze}, ${Math.round(b.zip.length / 1024)} kB); rozsireni/verze.json`);
}

module.exports = { balicek, zip, crc32, SOUBORY, SLOZKA, ZIP, VERZE };
