/* WG bojová kalkulačka — datové tabulky (GWG / PUB).
 * Zdroje: help.webgame.cz (valky.htm, techno.htm, vlady.htm, aliance.htm a jejich gwg/ verze)
 * a zpětný výpočet z obrazovek Detaily (testdata/detaily-vzorky.json). */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.WGData = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const UNITS = [
    { key: 'vojaci',   name: 'Vojáci',   utok: 1, obrana: 1 },
    { key: 'tanky',    name: 'Tanky',    utok: 6, obrana: 4 },
    { key: 'stihacky', name: 'Stíhačky', utok: 6, obrana: 0 },
    { key: 'bunkry',   name: 'Bunkry',   utok: 0, obrana: 6 },
    { key: 'mechove',  name: 'Mechové',  utok: 2, obrana: 3 },
  ];

  const BUILDINGS = [
    { key: 'vesnice', name: 'Vesnice' },
    { key: 'mesta', name: 'Města' },
    { key: 'obchodni_zony', name: 'Obchodní zóny' },
    { key: 'farmy', name: 'Farmy' },
    { key: 'laboratore', name: 'Laboratoře' },
    { key: 'tovarny', name: 'Továrny' },
    { key: 'kasarny', name: 'Kasárny' },
    { key: 'elektrarny', name: 'Elektrárny' },
    { key: 'zabavni_strediska', name: 'Zábavní střediska' },
    { key: 'vojenske_zakladny', name: 'Vojenské základny', alias: ['Vojenské zákl.'] },
    { key: 'stavebni_firmy', name: 'Stavební firmy' },
    { key: 'nezastavene_uzemi', name: 'Nezastavěné území', alias: ['Nezast. území'] },
    { key: 'ruiny', name: 'Ruiny' },
  ];

  const TECHS = [
    { key: 'rychlost_stavby', name: 'Rychlost stavby' },
    { key: 'obchod', name: 'Obchod' },
    { key: 'hustota_zalidneni', name: 'Hustota zalidnění' },
    { key: 'zemedelstvi', name: 'Zemědělství' },
    { key: 'automatizace_tovaren', name: 'Automatizace továren' },
    { key: 'energetika', name: 'Energetika' },
    { key: 'sila_zbrani', name: 'Síla zbraní' },
    { key: 'cena_na_dom_trhu', name: 'Cena na dom. trhu', alias: ['Cena na dom.trhu'] },
    { key: 'vyvoj_raket', name: 'Vývoj raket' },
    { key: 'protiraketova_obrana', name: 'Protiraketová obrana', alias: ['Protiraketová obr.'] },
    { key: 'sila_rozvedky', name: 'Síla rozvědky' },
    { key: 'vyzkum_vesmiru', name: 'Výzkum vesmíru' },
  ];

  /* Vojenské základny: podíl plochy v % → efekt v % (valky.htm 6.2.5, stejné v GWG i PUB).
   * Ověřeno na 6 zemích s odchylkou do 0,1 p. b. */
  const VZ_TABLE = [[0, 0], [2, 3.9], [4, 7.1], [6, 9.7], [8, 11.7], [10, 13.3], [12, 14.7], [16, 16.6], [25, 18.7]];

  /* Síla zbraní: efekt = maxBonus × (1 − e^(−c × hustota)), hustota = Síla zbraní / km².
   * Nafitováno na 5 zemích (6 obrazovek Detaily, hustota 1,9–4,2 /km²): SZ dopočtená z výsledných
   * sil sedí s odchylkou do 0,06 p. b. (RMSE 0,03), tedy v rámci zaokrouhlení hry.
   * Dřívější tvar k × a·ln(1 + b·d) z tabulky v techno.htm 7.1.4 se mýlil až o 0,8 p. b. */
  const SZ = {
    c: 0.40181,
    // +40 % (max. efekt 140 %) v obou variantách. GWG vzorky dřív vypadaly na +45 %, ale obě
    // země měly Androidy (+10 % max. efektu): 40 × 1,1 = 44.
    baseMax: { pub: 40, gwg: 40 },
    overeno: { od: 1.8, do: 4.3 },      // rozsah hustoty pokrytý vzorky
    nejistota: { uvnitr: 0.3, mimo: 1.5 }, // ± p. b. kolem středu
    malaZeme: 1000,                     // pod 1000 km² je efekt podle helpu slabší
  };

  /* Státní zřízení — jen bojové efekty. add* = sčítá se do ADD (v %).
   * vojaci = postih na příspěvek vojáků v základní síle. vz = zvýhodnění efektu základen.
   * szMax = změna max. efektu Síly zbraní (součet, techno.htm 7.1.6). spok = % síly za 1 % spokojenosti. */
  const ZRIZENI = {
    anarchie: {
      name: 'Anarchie',
      gwg: { addUtok: -20, addObrana: -15 },
      pub: { addUtok: -20, addObrana: -15 },
      pozn: 'Bez Ochranné a obchodní organizace nemůže útočit. Každých 100 obyvatel brání jako 1 voják (nezapočteno).',
      situacni: [{ text: 'nad 1,2 M prestiže +15 % obrana proti agresorovi', jen: 'pub' }],
    },
    feudalismus: { name: 'Feudalismus', gwg: {}, pub: {} },
    diktatura: { name: 'Diktatura', gwg: { addUtok: 10, addObrana: 10, spok: 0.25 }, pub: { addUtok: 10, addObrana: 10, spok: 0.25 } },
    fundamentalismus: { name: 'Fundamentalismus', gwg: { vz: 0.5, szMax: -0.25 }, pub: { vz: 0.5, szMax: -0.25 } },
    komunismus: { name: 'Komunismus', gwg: { spok: 0.25 }, pub: { spok: 0.25 } },
    technokracie: { name: 'Technokracie', gwg: { addUtok: -10, vojaci: -0.10 }, pub: { addUtok: -10, vojaci: -0.20 } },
    // vlády.htm 5.3: +10 % max. efektu vojenských technologií (PUB i GWG)
    demokracie: { name: 'Demokracie', gwg: { szMax: 0.1 }, pub: { szMax: 0.1 } },
    republika: { name: 'Republika', gwg: { addUtok: -5 }, pub: { addUtok: -5 } },
    utopie: { name: 'Utopie', pub: { addUtok: -10 } },
    robokracie: {
      name: 'Robokracie',
      // takt = taktické útoky (valky.htm 6.2.4). +20 % u všech tří v PUB i GWG (potvrdil uživatel;
      // GWG valky.htm píše +25 % jen noc a bombardování, to je v helpu chyba).
      gwg: { vz: 0.5, szMax: 0.2, takt: { noc: 0.2, bomb: 0.2, nalet: 0.2, partyzObrana: -0.5 } },
      pub: { szMax: 0.2, takt: { noc: 0.2, bomb: 0.2, nalet: 0.2, partyzObrana: -0.5 } },
      pozn: 'Nemůže mít Ochránce národa, Nacionalistu ani Osvoboditele.',
      situacni: [
        { text: '+20 % útok i obrana při nočním tažení, bombardování a taktickém náletu', takt: true },
        { text: '−50 % obrana proti partyzánským útokům', takt: true },
      ],
    },
  };

  /* Pokroky. add = sčítá se do ADD; taktObrana = násobí taktickou obranu; szMax/vz = viz výše.
   * takt = jen konkrétní taktické útoky (partyzObrana, bunkryLet = násobek bunkrů v obraně
   * proti bombardování a náletu, tyl, let = síla útoku i obrany).
   * jen = omezení na zřízení; varianta = jen v GWG/PUB. */
  const POKROKY = [
    { key: 'vojensky_stat', name: 'Vojenský stát', utok: 10, obrana: 10 },
    { key: 'druzice', name: 'Družice', utok: 5, obrana: 5 },
    { key: 'svata_valka', name: 'Svatá válka', utok: 10, obrana: 10, jen: ['fundamentalismus'],
      pozn: 'GWG help uvádí +5 %, hra ukazuje +10 % (ověřeno zpětným výpočtem).' },
    { key: 'hranicni_pevnosti', name: 'Hraniční pevnosti', utok: 0, obrana: 10 },
    { key: 'pacifismus', name: 'Pacifismus', utok: -20, obrana: 15 },
    { key: 'fasismus', name: 'Fašismus', utok: 10, obrana: 0,
      pozn: 'Na obrazovce Bonusy se sčítá (help tvrdí násobení).' },
    { key: 'kulturni_centrum', name: 'Kulturní centrum', utok: -10, obrana: 0 },
    { key: 'pohranicni_straz', name: 'Pohraniční stráž', taktObrana: 0.10, jen: ['feudalismus'] },
    { key: 'bezpecnostni_senzory', name: 'Bezpečnostní senzory', jen: ['technokracie', 'komunismus', 'robokracie'],
      takt: { partyzObrana: 0.5 }, pozn: '+50 % obrana proti partyzánským útokům' },
    { key: 'protiletecka_obrana', name: 'Protiletecká obrana', takt: { bunkryLet: 2 },
      pozn: 'bunkry brání proti bombardování a náletu 2× silněji' },
    { key: 'androidi', name: 'Androidi', szMax: 0.10, pozn: '+10 % max. efektu technologií' },
    { key: 'plazmove_zbrane', name: 'Plazmové zbraně', szMax: { pub: 0.375, gwg: 0.25 }, vz: { pub: 0.375, gwg: 0.25 } },
    { key: 'guerillove_valky', name: 'Guerillové války (A)', vzZaClena: 0.02, jen: ['komunismus'], varianta: 'pub',
      pozn: '+2 % efekt základen za každého člena aliance (help píše opak, data to potvrzují).' },
    { key: 'dynamicke_pancerovani', name: 'Dynamické pancéřování tanku (A)', varianta: 'pub',
      takt: { tyl: 0.03 }, pozn: '+3 % síla při útoku na týl' },
    { key: 'letadlove_lode', name: 'Letadlové lodě (A)', varianta: 'pub',
      takt: { bomb: 0.03, nalet: 0.03 }, pozn: '+3 % síla při bombardování a taktickém náletu' },
  ];

  /* Generálové. typ U = jen útočný generál, O = jen obranný, UO = obojí.
   * kam: add = sčítá se do ADD; takt = násobí taktickou sílu; situacni = vypsat zvlášť. */
  const GENERALOVE = {
    nacionalista: { name: 'Nacionalista', typ: 'U', kam: 'add', zaUroven: { gwg: 3, pub: 3 } },
    vlastenec: { name: 'Vlastenec', typ: 'O', kam: 'add', zaUroven: { gwg: 4, pub: 4 } },
    osvoboditel: { name: 'Osvoboditel', typ: 'U', kam: 'situacni', zaUroven: { gwg: 4, pub: 5 },
      text: 'útok proti prestižnějším zemím (násobí se)' },
    strateg: { name: 'Stratég', typ: 'UO', kam: 'takt', zaUroven: { gwg: 5, pub: 5 } },
    ochrance_naroda: { name: 'Ochránce národa', typ: 'O', kam: 'takt', zaUroven: { gwg: 5, pub: 5 } },
    dobyvatel: { name: 'Dobyvatel', typ: 'U', kam: 'nic', zaUroven: { gwg: 5, pub: 5 } },
  };

  const VARIANTY = {
    gwg: { name: 'GWG', maxUrovenGenerala: 16, maxClenu: 7, bezAlianceNad: 4999, gold: true },
    pub: { name: 'PUB', maxUrovenGenerala: 8, maxClenu: 10, bezAlianceNad: 14999, gold: false },
  };

  const OSTATNI = {
    gold: { obrana: 5, pozn: 'v helpu není; potvrzeno zpětným výpočtem (GWG)' },
    aliancniDiktatura: 1,   // % za koeficient
    // PUB vlády.htm 5.3: Robokracie v alianci +1 % max. efektu vojenských technologií; techno.htm 7.1.6
    // uvádí za plnou alianci 5 % → × alianční koeficient jako u Diktatury. V GWG help bonus neuvádí,
    // ale hra ho má (screenshot: Demokracie v alianci → max. efekt hosp. technologií +7 % při 7 členech).
    aliancniRobokracieSzMax: 0.01,
    bezAliance: -15,        // % síly armády u velkých zemí bez aliance (odhad, že se sčítá)
    spokRateDefault: 0.5,
    spokMin: -50, spokMax: 40,
    priprMin: -60,
  };

  return { UNITS, BUILDINGS, TECHS, VZ_TABLE, SZ, ZRIZENI, POKROKY, GENERALOVE, VARIANTY, OSTATNI };
});
