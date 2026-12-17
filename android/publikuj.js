// Vydání aplikace pro Android. Spuštění: node android/publikuj.js
//  1. sestaví podepsané APK (./gradlew assembleRelease; klíč v android/podpis/, mimo git),
//  2. zkopíruje ho do aplikace/wg-kalkulacka.apk (ke stažení z webu kalkulačky),
//  3. zapíše aplikace/verze.json — podle ní aplikace pozná, že je venku novější verze.
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const root = path.join(__dirname, '..');

const gradle = fs.readFileSync(path.join(__dirname, 'app', 'build.gradle'), 'utf8');
const verze = (gradle.match(/versionName '([^']+)'/) || [])[1];
if (!verze) throw new Error('Ve build.gradle chybí versionName');
if (!fs.existsSync(path.join(__dirname, 'podpis', 'podpis.properties'))) throw new Error('Chybí podpisový klíč android/podpis/ — bez něj by šlo jen ladicí APK');

const win = process.platform === 'win32';
execSync(`"${path.join(__dirname, win ? 'gradlew.bat' : 'gradlew')}" assembleRelease --console=plain -q`, { cwd: __dirname, stdio: 'inherit' });

const cil = path.join(root, 'aplikace');
fs.mkdirSync(cil, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'), path.join(cil, 'wg-kalkulacka.apk'));
fs.writeFileSync(path.join(cil, 'verze.json'), JSON.stringify({
  verze,
  apk: 'https://dstodu.github.io/wg-kalkulacka/aplikace.html'
}, null, 2) + '\n');
console.log('aplikace/wg-kalkulacka.apk ' + verze + ' (' + (fs.statSync(path.join(cil, 'wg-kalkulacka.apk')).size / 1048576).toFixed(1) + ' MB)');
