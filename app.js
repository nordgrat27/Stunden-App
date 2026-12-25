'use strict';
/* ============================================================
   MEINE STUNDEN – alles läuft nur auf diesem Gerät.
   1 Einstellbares  2 Speicher  3 Datum & Zahlen
   4 Rechnen  5 Seiten  6 Eintragen  7 Aktionen
   ============================================================ */

/* ---------- 1 Einstellbares ---------- */
// Minijob-Grenze pro Jahr in Euro. Neues Jahr = neue Zeile. Fehlt eins, gilt das letzte davor.
const GRENZE = { 2025: 556, 2026: 603, 2027: 633 };
const MONATE_VORAUS = 12;                         // so weit kannst du nach vorne blättern
const PAUSEN = [0, 15, 30, 45, 60];               // Auswahl in Minuten
const ARTEN = { arbeit: 'Arbeit', urlaub: 'Urlaub', krank: 'Krank', feiertag: 'Feiertag' };
const VORGABE = { a: { von: '09:00', bis: '17:00', pause: 30 }, b: { von: '10:00', bis: '15:00', pause: 0 } };

/* ---------- 2 Speicher ---------- */
const KEY = 'stunden-app-v1';
const leer = () => ({ v: 1, set: null, eintraege: [], auszahlungen: [], zuletzt: {}, modus: 'dunkel', backup: null, backupNr: 0, beispiel: false });
let D = leer();
try { const s = localStorage.getItem(KEY); if (s) D = pruefen(JSON.parse(s)); } catch (e) { console.warn(e); }

function sichern() {
  try { localStorage.setItem(KEY, JSON.stringify(D)); return true; }
  catch (e) { toast('Speichern hat nicht geklappt. Mach ein Backup.'); return false; }
}
// Prüft geladene Daten, damit ein kaputtes Backup nichts zerstört
function pruefen(x) {
  const datum = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(tag(s));
  const zahl = n => typeof n === 'number' && isFinite(n) && n >= 0;
  if (!x || x.v !== 1 || !Array.isArray(x.eintraege) || !Array.isArray(x.auszahlungen)) throw Error('Kein gültiges Backup');
  const s = x.set;
  if (s && !(s.a && s.b && zahl(s.a.soll) && zahl(s.a.gehalt) && datum(s.a.start) && zahl(s.b.lohn))) throw Error('Einstellungen kaputt');
  if (!x.eintraege.every(e => 'ab'.includes(e.job) && ARTEN[e.art] && datum(e.datum) && zahl(e.min) && (e.job === 'a' || zahl(e.lohn)))) throw Error('Einträge kaputt');
  if (!x.auszahlungen.every(e => datum(e.datum) && zahl(e.min) && zahl(e.ct))) throw Error('Auszahlungen kaputt');
  return { ...leer(), ...x, backupNr: Number.isSafeInteger(x.backupNr) && x.backupNr > 0 ? x.backupNr : 0 };
}

/* ---------- 3 Datum & Zahlen ---------- */
// Tage werden als fortlaufende Nummer gerechnet, so stört die Sommerzeit nicht
function tag(iso) { const [j, m, t] = iso.split('-').map(Number); return Date.UTC(j, m - 1, t) / 864e5; }
const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const heute = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const montag = n => n - (n + 3) % 7;
const kw = n => { const t = montag(n) + 3, j = +iso(t).slice(0, 4); return Math.floor((t - tag(j + '-01-01')) / 7) + 1; };
const monatPlus = (m, k) => { const [j, x] = m.split('-').map(Number); return new Date(Date.UTC(j, x - 1 + k, 1)).toISOString().slice(0, 7); };
const fmt = (n, o) => new Date(n * 864e5).toLocaleDateString('de-DE', { timeZone: 'UTC', ...o });
const kurz = n => fmt(n, { day: 'numeric', month: 'numeric' });
const lang = n => fmt(n, { weekday: 'short', day: 'numeric', month: 'long' });
const monatName = m => fmt(tag(m + '-01'), { month: 'long', year: 'numeric' });
const std = min => (Math.round(min / 60 * 100) / 100 || 0).toLocaleString('de-DE', { maximumFractionDigits: 2 });
const std1 = min => (Math.round(min / 6) / 10 || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 });
const euro = ct => (ct / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const glatt = ct => (ct / 100).toLocaleString('de-DE', { minimumFractionDigits: Math.round(ct) % 100 ? 2 : 0, maximumFractionDigits: 2 });   // 136 statt 136,00
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const zahlAus = s => { const t = String(s).trim().replace(/[\s€]/g, ''); return t === '' ? NaN : Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
const summe = (l, f) => l.reduce((s, x) => s + f(x), 0);
const neuId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- 4 Rechnen ---------- */
const eintraege = job => D.eintraege.filter(e => e.job === job).sort((x, y) => x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : 0);
const imMonat = (l, m) => l.filter(e => e.datum.startsWith(m));

// JOB 1: jede Woche Soll gegen Ist. Der Startwert (Stunden vor der App) wird ein eigener Block.
function wochen(jetzt = heute()) {
  const s = D.set.a, von0 = tag(s.start), ende = s.ende ? tag(s.ende) : Infinity, alle = eintraege('a'), out = [];
  const blockEnde = s.vorMin && s.vorBis ? Math.max(von0, montag(tag(s.vorBis)) + 6) : -1;
  const baue = (von, bis, block) => {
    const ein = alle.filter(e => tag(e.datum) >= von && tag(e.datum) <= bis);
    const letzter = Math.min(bis, ende);
    const soll = Math.max(0, letzter - von + 1) / 7 * s.soll * 60;
    const ist = summe(ein, e => e.min) + (block ? s.vorMin : 0);
    const laeuft = jetzt <= letzter;
    // Laufende Woche: Minus zählt erst, wenn sie vorbei ist. Plus zählt sofort.
    out.push({ von, bis, soll, ist, laeuft, block, ein, plus: laeuft ? Math.max(0, ist - soll) : ist - soll });
  };
  if (blockEnde >= 0) baue(von0, blockEnde, true);
  for (let m = blockEnde >= 0 ? blockEnde + 1 : montag(von0); m <= jetzt; m += 7) {
    const von = Math.max(m, von0), hat = alle.some(e => tag(e.datum) >= m && tag(e.datum) <= m + 6);
    if (von <= ende || hat) baue(von, m + 6, false);
  }
  return out.reverse();
}
const satzA = () => { const s = D.set.a; return s.soll ? s.gehalt / (s.soll * 13 / 3) : 0; };   // Cent pro Stunde
const plusKonto = () => Math.round(summe(wochen(), w => w.plus) - summe(D.auszahlungen, z => z.min));

function monatA(m) {
  const s = D.set.a, erster = tag(m + '-01'), letzter = tag(monatPlus(m, 1) + '-01') - 1;
  const tage = Math.max(0, Math.min(letzter, s.ende ? tag(s.ende) : Infinity) - Math.max(erster, tag(s.start)) + 1);
  const vor = s.vorMin && s.vorBis && s.vorBis.startsWith(m) ? s.vorMin : 0;
  return {
    min: summe(imMonat(eintraege('a'), m), e => e.min) + vor,
    // Gehalt zählt erst, wenn der Monat angefangen hat
    ct: (erster > heute() ? 0 : Math.round(s.gehalt * tage / (letzter - erster + 1))) + summe(imMonat(D.auszahlungen, m), z => z.ct),
  };
}

// JOB 2: Minijob. Alles über der Grenze wandert als Guthaben in den nächsten Monat.
const grenzeCt = m => { const j = Object.keys(GRENZE).map(Number).filter(x => x <= +m.slice(0, 4)); return GRENZE[Math.max(...(j.length ? j : [2025]))] * 100; };
function monateB() {
  const alle = eintraege('b'), jetzt = iso(heute()).slice(0, 7), out = [];
  let guthaben = 0;
  for (let m = alle.length ? alle[0].datum.slice(0, 7) : jetzt; m <= jetzt; m = monatPlus(m, 1)) {
    const grenze = grenzeCt(m), ein = imMonat(alle, m);
    let ct = 0, drueber = 0;
    const zeilen = ein.map(e => {
      const wert = e.min / 60 * e.lohn, frei = Math.max(0, grenze - ct), zuviel = Math.max(0, wert - frei);
      ct += wert; drueber += zuviel;
      return { ...e, zuviel: e.lohn ? zuviel / e.lohn * 60 : 0 };
    });
    const vorher = guthaben, gezahlt = Math.min(grenze, vorher + ct);
    guthaben = vorher + ct - gezahlt;
    out.push({ m, ein: zeilen, min: summe(ein, e => e.min), ct, grenze, vorher, gezahlt, guthaben, zuviel: summe(zeilen, z => z.zuviel) });
  }
  return out.reverse();
}
const monatB = m => monateB().find(x => x.m === m) || { m, ein: [], min: 0, ct: 0, grenze: grenzeCt(m), vorher: 0, gezahlt: 0, guthaben: 0, zuviel: 0 };
const minAusCt = ct => D.set.b.lohn ? ct / D.set.b.lohn * 60 : 0;

/* ---------- 5 Seiten ---------- */
const $ = id => document.getElementById(id);
let seite = 'start', monat = iso(heute()).slice(0, 7), offen = null, ansicht = 'monate';
let punkt = null, zurueckZu = 'start';   // offener Punkt in den Einstellungen, Seite davor

function balken(ist, grenze) {
  const max = Math.max(ist, grenze, 1), p = x => (x / max * 100).toFixed(1) + '%', drueber = ist > grenze + .5;
  return `<div class="balken" role="img" aria-label="${std1(ist)} von ${std1(grenze)} Stunden">${drueber ? `<u style="width:100%"></u>` : ''}<i style="width:${p(Math.min(ist, grenze))}"></i>${drueber ? `<s style="left:${p(grenze)}"></s>` : ''}</div>`;
}

function eintragZeile(e) {
  const zeit = e.art !== 'arbeit' ? ARTEN[e.art] : `${esc(e.von)}–${esc(e.bis)}${e.pause ? `, ${+e.pause} Min. Pause` : ''}`;
  return `<button class="zeile" data-a="aendern" data-id="${esc(e.id)}"><span>${lang(tag(e.datum))}<small>${zeit}</small></span><b>${std(e.min)} Std.${e.zuviel >= 1 ? `<small class="zuviel">${std1(e.zuviel)} zu viel</small>` : ''}</b><em>Ändern</em></button>`;
}
const innen = l => `<div class="innen">${l.length ? [...l].reverse().map(eintragZeile).join('') : '<p class="leer">Keine Einträge.</p>'}</div>`;

// ----- Bausteine, die beide Jobs gleich benutzen -----
const reihe = (links, rechts) => `<div class="unter"><span>${links}</span><span>${rechts}</span></div>`;
const vonStd = (ist, grenze) => ist > grenze + .5 ? `<span class="zuviel">${std1(ist)} von ${std1(grenze)} Std.</span>` : `${std1(ist)} von ${std1(grenze)} Std.`;
const zuvielText = (min, ct) => min >= 1 ? `<span class="zuviel">${std1(min)} Std.</span> = ${euro(ct)}` : min <= -1 ? `−${std1(-min)} Std.` : '0 Std.';

// Titelzeile mit Zahnrad
const ZAHNRAD = '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';
const titelzeile = t => `<div class="kopfzeile"><h1>${esc(t)}</h1><button data-a="zahnrad" aria-label="Einstellungen">${ZAHNRAD}</button></div>`;
const zurueckzeile = (t, wohin) => `<button class="zurueck" data-a="zurueck">‹ ${esc(wohin)}</button><h1>${esc(t)}</h1>`;

// Aktueller Stand: Job a zählt pro Woche, Job b pro Monat (Minijob-Grenze)
function stand(job) {
  const jetzt = iso(heute()).slice(0, 7), monatKurz = fmt(tag(jetzt + '-01'), { month: 'long' });
  if (job === 'a') {
    const w = wochen().find(x => x.laeuft), min = plusKonto();
    return { ist: w ? w.ist : 0, grenze: w ? w.soll : 0, zeit: !w ? 'Diese Woche' : w.block ? `${kurz(w.von)}–${kurz(w.bis)}` : 'Diese Woche', geldText: `Gehalt im ${monatKurz}`, geld: euro(monatA(jetzt).ct), min, ct: Math.max(0, min) / 60 * satzA() };
  }
  const m = monateB()[0], min = minAusCt(m.guthaben);
  return { ist: m.min, grenze: minAusCt(m.grenze), zeit: monatKurz, geldText: `Geld im ${monatKurz}`, geld: `${glatt(m.gezahlt)} von ${glatt(m.grenze)} €`, min, ct: m.guthaben };
}
function kopfteil(job) {
  const x = stand(job);
  return `${titelzeile(D.set[job].name)}
    <div class="konto"><strong class="${x.min >= 1 ? 'zuviel' : ''}">${x.min <= -1 ? '−' : ''}${std1(Math.abs(x.min))} Std.</strong><p>${x.min >= 1 ? `zu viel gearbeitet, das sind ${euro(x.ct)} brutto` : x.min <= -1 ? 'im Minus' : 'zu viel gearbeitet, alles passt'}</p></div>
    ${balken(x.ist, x.grenze)}${reihe(x.zeit, vonStd(x.ist, x.grenze))}${reihe(x.geldText, x.geld)}
    <button class="haupt" data-a="neu" data-j="${job}">Eintragen</button>`;
}
// Eine aufklappbare Zeile, z. B. ein Monat oder eine Woche
const gruppe = (key, erste, titel, klein, rechts, inhalt) => `<details data-k="${key}" ${offen === key || (!offen && erste) ? 'open' : ''}><summary class="zeile"><span>${titel}<small>${klein}</small></span><b>${rechts}</b></summary>${inhalt}</details>`;
const wechsler = () => `<div class="chips wechsel">${[['monate', 'Monate'], ['wochen', 'Wochen']].map(([k, t]) => `<button data-a="ansicht" data-w="${k}" aria-pressed="${ansicht === k}">${t}</button>`).join('')}</div><p class="leise tipp">Zum Ändern oder Löschen auf einen Tag tippen.</p>`;
const rechtsText = (min, zuviel) => `${std(min)} Std.${zuviel >= 1 ? `<small class="zuviel">${std1(zuviel)} zu viel</small>` : ''}`;
const startZeile = () => `<button class="zeile" data-a="startwert"><span>Startwert<small>alles bis ${kurz(tag(D.set.a.vorBis))}</small></span><b>${std(D.set.a.vorMin)} Std.</b><em>Ändern</em></button>`;

function listeA() {
  const s = D.set.a, alle = eintraege('a');
  const mitStart = (l, ja) => ja ? `<div class="innen">${[...l].reverse().map(eintragZeile).join('')}${startZeile()}</div>` : innen(l);
  if (ansicht === 'wochen') return wochen().map((w, i) => gruppe('w' + w.von, !i, w.block ? 'Bisher' : 'KW ' + kw(w.von), `${kurz(w.von)}–${kurz(w.bis)} · Soll ${std1(w.soll)} Std.`,
    `${std(w.ist)} Std.${w.plus >= 1 ? `<small class="zuviel">${std1(w.plus)} zu viel</small>` : w.laeuft && w.ist < w.soll ? `<small>noch ${std1(w.soll - w.ist)}</small>` : w.plus <= -1 ? `<small>${std1(-w.plus)} zu wenig</small>` : ''}`, mitStart(w.ein, w.block))).join('');
  const jetzt = iso(heute()).slice(0, 7), ms = [];
  for (let m = jetzt; m >= s.start.slice(0, 7); m = monatPlus(m, -1)) ms.push(m);
  return ms.map((m, i) => { const x = monatA(m); return gruppe('m' + m, !i, monatName(m), `${euro(x.ct)} Gehalt`, rechtsText(x.min, 0), mitStart(imMonat(alle, m), s.vorMin && s.vorBis?.startsWith(m))); }).join('');
}
function listeB() {
  const ms = monateB();
  if (ansicht === 'monate') return ms.map((x, i) => gruppe('m' + x.m, !i, monatName(x.m), `${euro(x.gezahlt)} ausgezahlt${x.vorher >= 1 ? `, ${euro(Math.min(x.vorher, Math.max(0, x.grenze - x.ct)))} davon aus Guthaben` : ''}`, rechtsText(x.min, x.zuviel), innen(x.ein))).join('');
  const alle = ms.flatMap(x => x.ein).sort((x, y) => x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : 0);
  return [...new Set(alle.map(e => montag(tag(e.datum))))].sort((x, y) => y - x).map((m, i) => {
    const ein = alle.filter(e => montag(tag(e.datum)) === m);
    return gruppe('w' + m, !i, 'KW ' + kw(m), `${kurz(m)}–${kurz(m + 6)} · ${euro(summe(ein, e => e.min / 60 * e.lohn))}`, rechtsText(summe(ein, e => e.min), summe(ein, e => e.zuviel)), innen(ein));
  }).join('');
}

// Punkte in den Einstellungen. Neuer Punkt = neuer Block hier.
const PUNKTE = {
  backup: {
    titel: 'Backup',
    klein: () => D.backup ? `Zuletzt ${D.backupNr ? `Nr. ${D.backupNr}, ` : ''}${lang(tag(D.backup))}` : 'Noch keins gemacht',
    inhalt: () => `<p class="leise">Deine Daten liegen nur auf diesem Gerät. Löschst du die App, sind sie weg, außer du hast ein Backup. Es wird mit deinem Passwort verschlüsselt.</p>
      <button class="neben" data-a="backup">Backup machen</button><button class="neben" data-a="laden">Backup laden</button>
      <p class="leise abstand">Zuletzt erstellt: ${D.backup ? (D.backupNr ? `Nr. ${D.backupNr}, ` : '') + lang(tag(D.backup)) : 'noch keins'}</p>`,
  },
  jobs: { titel: 'Jobs und Gehalt', klein: () => `${D.set.a.name}, ${D.set.b.name}`, inhalt: () => formular() },
  liste: {
    titel: 'Stundenliste teilen',
    klein: () => 'Als Tabelle für Excel',
    inhalt: () => {
      const jetzt = iso(heute()).slice(0, 7), erster = [jetzt, D.set.a.start.slice(0, 7), ...D.eintraege.map(e => e.datum.slice(0, 7))].sort()[0], ms = [];
      for (let m = jetzt; m >= erster; m = monatPlus(m, -1)) ms.push(m);
      return `<p class="leise">Such dir einen Monat aus. Die Liste ist nicht verschlüsselt und enthält nur Stunden, kein Geld.</p>
      <div class="liste abstand">${ms.map(m => `<button class="zeile" data-a="liste" data-m="${m}"><span>${monatName(m)}</span><b class="leise">${std(monatA(m).min + monatB(m).min)} Std.</b></button>`).join('')}</div>`;
    },
  },
  aussehen: {
    titel: 'Aussehen',
    klein: () => D.modus === 'hell' ? 'Hell' : 'Dunkel',
    inhalt: () => `<div class="chips">${[['dunkel', 'Dunkel'], ['hell', 'Hell']].map(([k, t]) => `<button data-a="modus" data-m="${k}" aria-pressed="${(D.modus === 'hell') === (k === 'hell')}" style="--f:var(--text)">${t}</button>`).join('')}</div>`,
  },
  loeschen: {
    titel: 'Daten löschen',
    klein: () => 'App komplett zurücksetzen',
    inhalt: () => '<p class="leise">Löscht alle Einträge und Einstellungen auf diesem Gerät. Mach vorher ein Backup, wenn du sie behalten willst.</p><button class="neben rot" data-a="reset">Alle Daten löschen</button>',
  },
};

const SEITEN = {
  start() {
    // offenCt: Geld, das du schon verdient, aber noch nicht bekommen hast
    const jetzt = iso(heute()).slice(0, 7), a = monatA(monat), b = monatB(monat), offenCt = stand('a').ct + stand('b').ct;
    const alt = !D.beispiel && D.eintraege.length > 5 && (!D.backup || heute() - tag(D.backup) > 30);
    return `${titelzeile('Übersicht')}${alt ? `<div class="hinweis">Dein letztes Backup ist über 30 Tage her oder fehlt. <button data-a="backup">Backup machen</button></div>` : ''}
    <div class="monat"><button data-a="monat" data-k="-1" aria-label="Monat zurück">‹</button><strong>${monatName(monat)}</strong><button data-a="monat" data-k="1" aria-label="Monat vor" ${monat >= monatPlus(jetzt, MONATE_VORAUS) ? 'disabled' : ''}>›</button></div>
    <div class="summe"><div class="geld">${euro(a.ct + b.gezahlt)}</div><p class="leise">brutto in diesem Monat, beide Jobs</p>${monat === jetzt && offenCt >= 1 ? `<p class="zuviel">+ ${euro(offenCt)} extra verdient, noch offen</p>` : ''}</div>

    ${[['a', a.min, a.ct], ['b', b.min, b.gezahlt]].map(([j, min, ct]) => {
      const x = stand(j);
      return `<section class="job ${j}"><button class="kopf" data-a="seite" data-s="${j}"><b>${esc(D.set[j].name)}</b><span>›</span></button>
      <div class="zahl"><strong>${std(min)} <small>Std.</small></strong><span>${euro(ct)}</span></div>
      ${monat === jetzt ? balken(x.ist, x.grenze) + reihe(x.zeit, vonStd(x.ist, x.grenze)) + reihe('Zu viel', zuvielText(x.min, x.ct)) : ''}
      <button class="haupt" data-a="neu" data-j="${j}">Eintragen</button></section>`;
    }).join('')}`;
  },

  a() {
    const plus = plusKonto();
    return `<div class="a">${kopfteil('a')}
    ${wechsler()}<div class="liste">${listeA() || '<p class="leer">Dein Vertrag hat noch nicht angefangen.</p>'}</div>
    ${plus >= 1 || D.auszahlungen.length ? '<h2>Auszahlung</h2>' : ''}
    ${plus >= 1 ? '<p class="leise">Nimmst du für Plusstunden frei, musst du nichts tun, das Plus sinkt von selbst.</p><button class="neben" data-a="auszahlen">Plusstunden wurden ausgezahlt</button>' : ''}
    ${D.auszahlungen.length ? `<div class="liste" style="margin-top:12px">${D.auszahlungen.map(z => `<div class="zeile"><span>${lang(tag(z.datum))}<small>${std1(z.min)} Std., ${euro(z.ct)}</small></span><button class="rot" data-a="ausz-weg" data-id="${esc(z.id)}">Löschen</button></div>`).join('')}</div>` : ''}</div>`;
  },

  b() {
    return `<div class="b">${kopfteil('b')}
    ${wechsler()}<div class="liste">${listeB() || '<p class="leer">Noch keine Einträge.</p>'}</div></div>`;
  },

  einst() {
    if (punkt) return zurueckzeile(PUNKTE[punkt].titel, 'Einstellungen') + PUNKTE[punkt].inhalt();
    return zurueckzeile('Einstellungen', { start: 'Übersicht', a: D.set.a.name, b: D.set.b.name }[zurueckZu])
      + `<div class="liste">${Object.entries(PUNKTE).map(([k, x]) => `<button class="zeile" data-a="punkt" data-u="${k}"><span>${x.titel}<small>${esc(x.klein())}</small></span><b class="leise">›</b></button>`).join('')}</div>`;
  },

  einrichten() {
    return `<h1>Meine Stunden</h1><p>Trag einmal deine zwei Jobs ein. Alles bleibt auf diesem Gerät.</p>
    <button class="neben" data-a="beispiel">Erst mit Beispieldaten ausprobieren</button>
    <button class="neben" data-a="laden">Backup laden</button>${formular()}`;
  },
};

function formular() {
  const a = D.set?.a || {}, b = D.set?.b || {}, z = (x, t) => x ? (x / t).toLocaleString('de-DE', { useGrouping: false, maximumFractionDigits: 2 }) : '';
  const f = (id, text, wert, extra = 'inputmode="decimal"') => `<label for="${id}">${text}<input id="${id}" value="${esc(wert)}" ${extra} autocomplete="off"></label>`;
  return `<form id="einst" novalidate><div class="a"><h2>Job 1: festes Gehalt</h2>
    ${f('aName', 'Name', a.name || '', 'placeholder="z. B. Laden" maxlength="24"')}
    <div class="zwei">${f('aSoll', 'Stunden pro Woche', z(a.soll, 1), 'inputmode="decimal" placeholder="24"')}${f('aGehalt', 'Brutto im Monat (€)', z(a.gehalt, 100), 'inputmode="decimal" placeholder="1500"')}</div>
    <div class="zwei">${f('aStart', 'Vertragsbeginn', a.start || '', 'type="date"')}${f('aEnde', 'Vertragsende (optional)', a.ende || '', 'type="date"')}</div>
    <div class="zwei">${f('aVor', 'Stunden bisher (optional)', z(a.vorMin, 60))}${f('aVorBis', 'gezählt bis', a.vorBis || '', `type="date" max="${iso(heute())}"`)}</div></div>
    <div class="b"><h2>Job 2: Minijob</h2>
    ${f('bName', 'Name', b.name || '', 'placeholder="z. B. Skischule" maxlength="24"')}
    ${f('bLohn', 'Stundenlohn brutto (€)', z(b.lohn, 100), 'inputmode="decimal" placeholder="15"')}</div>
    <p class="fehler" id="einstFehler" role="alert"></p><button class="haupt">Speichern</button></form>`;
}

function zeige() {
  document.documentElement.dataset.modus = D.modus;
  const s = D.set ? seite : 'einrichten';
  const test = window.self !== window.top ? '<div class="hinweis">Testversion: Probier hier nur aus. Deine echten Stunden kommen in die App auf dem Home-Bildschirm.</div>' : '';
  const bsp = D.beispiel ? '<div class="hinweis">Das sind Beispieldaten. <button data-a="reset-jetzt">Löschen und selbst einrichten</button></div>' : '';
  $('seite').innerHTML = test + bsp + SEITEN[s]();
  $('nav').hidden = !D.set;
  if (D.set) $('nav').innerHTML = [['start', 'Übersicht', ''], ['a', D.set.a.name, 'a'], ['b', D.set.b.name, 'b']]
    .map(([k, n, c]) => `<button class="${c}" data-a="seite" data-s="${k}" ${seite === k ? 'aria-current="page"' : ''}>${esc(n)}</button>`).join('');
}

/* ---------- 6 Eintragen ---------- */
let F = null;   // der gerade offene Eintrag
const minuten = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const dauer = () => F.art !== 'arbeit' ? Math.round(zahlAus(F.std) * 60) : F.von && F.bis ? minuten(F.bis) - minuten(F.von) - F.pause : NaN;

function oeffne(job, e) {
  F = e ? { ...e, std: std(e.min) } : { job, art: 'arbeit', datum: iso(heute()), ...VORGABE[job], ...D.zuletzt[job], std: std(D.set.a.soll * 20) };
  F.von ??= VORGABE[F.job].von; F.bis ??= VORGABE[F.job].bis; F.pause ??= 0;
  zeigeSheet();
}
function zeigeSheet() {
  const h = heute(), chip = (feld, wert, text) => `<button type="button" data-a="setz" data-f="${feld}" data-w="${wert}" aria-pressed="${String(F[feld]) === String(wert)}">${text}</button>`;
  $('sheet').hidden = false;
  $('sheet').innerHTML = `<form id="eintrag" class="${F.job}" role="dialog" aria-modal="true" aria-label="Stunden eintragen" novalidate>
    <div class="titel"><b>${esc(D.set[F.job].name)}</b><button type="button" data-a="zu">Abbrechen</button></div>
    <div class="chips">${chip('datum', iso(h), 'Heute')}${chip('datum', iso(h - 1), 'Gestern')}${chip('datum', iso(h - 2), fmt(h - 2, { weekday: 'long' }))}</div>
    <label for="fDatum">Tag<input id="fDatum" type="date" value="${F.datum}" max="${iso(h)}"></label>
    ${F.job === 'a' ? `<div class="chips" style="margin-top:14px">${Object.entries(ARTEN).map(([k, t]) => chip('art', k, t)).join('')}</div>` : ''}
    ${F.art === 'arbeit' ? `<div class="zwei"><label for="fVon">Von<input id="fVon" type="time" value="${esc(F.von)}"></label><label for="fBis">Bis<input id="fBis" type="time" value="${esc(F.bis)}"></label></div>
    <div class="lab">Pause in Minuten</div><div class="chips">${PAUSEN.map(p => chip('pause', p, p)).join('')}</div>`
      : `<label for="fStd">Stunden, die dafür zählen<input id="fStd" inputmode="decimal" value="${esc(F.std)}"></label>`}
    <p class="fehler" id="fFehler" role="alert"></p><button class="haupt" id="fOk"></button>
    ${F.id ? '<button type="button" class="neben rot" data-a="weg">Eintrag löschen</button>' : ''}</form>`;
  rechne();
}
function rechne() {
  const min = dauer(), ok = min > 0 && min <= 1440;
  $('fOk').disabled = !ok || !F.datum;
  $('fOk').textContent = ok ? `${std(min)} Std. speichern` : 'Speichern';
  const da = summe(D.eintraege.filter(e => e.job === F.job && e.datum === F.datum && e.id !== F.id), e => e.min);
  $('fFehler').textContent = !ok && F.art === 'arbeit' ? 'Das Ende muss nach dem Anfang liegen.' : da ? `An dem Tag stehen schon ${std(da)} Std.` : '';
}
function speichereEintrag() {
  const min = dauer(), s = D.set.a, fehler = t => { $('fFehler').textContent = t; };
  if (!(min > 0 && min <= 1440) || !F.datum) return;
  if (tag(F.datum) > heute()) return fehler('Der Tag liegt in der Zukunft.');
  if (F.job === 'a' && F.datum < s.start) return fehler('Das ist vor deinem Vertragsbeginn.');
  if (F.job === 'a' && s.vorMin && s.vorBis && F.datum <= s.vorBis) return fehler(`Bis ${kurz(tag(s.vorBis))} steckt alles im Startwert. Willst du Tage einzeln, lösch zuerst den Startwert.`);
  const e = { id: F.id || neuId(), job: F.job, art: F.art, datum: F.datum, min };
  if (F.art === 'arbeit') { Object.assign(e, { von: F.von, bis: F.bis, pause: F.pause }); if (!F.id) D.zuletzt[F.job] = { von: F.von, bis: F.bis, pause: F.pause }; }
  if (F.job === 'b') e.lohn = F.lohn ?? D.set.b.lohn;   // alter Lohn bleibt bei alten Einträgen
  D.eintraege = D.eintraege.filter(x => x.id !== e.id).concat(e);
  monat = e.datum.slice(0, 7);
  schliesse(); if (sichern()) toast(`${std(min)} Std. gespeichert`); zeige();
}
function schliesse() { F = null; $('sheet').hidden = true; $('sheet').innerHTML = ''; }

/* ---------- 7 Aktionen ---------- */
let uhr;
function toast(text, zurueck) {
  clearTimeout(uhr);
  const t = $('toast'); t.textContent = text; t.hidden = false;
  if (zurueck) { const b = document.createElement('button'); b.textContent = 'Rückgängig'; b.onclick = () => { t.hidden = true; zurueck(); }; t.append(b); }
  uhr = setTimeout(() => { t.hidden = true; }, zurueck ? 6000 : 2500);
}
// Löschen mit "Rückgängig"
function entferne(liste, id) {
  const alt = D[liste]; D[liste] = alt.filter(x => x.id !== id); sichern(); zeige();
  toast('Gelöscht', () => { D[liste] = alt; sichern(); zeige(); });
}
// Datei über das iPhone-Teilen-Menü ausgeben, sonst Download, sonst Text zum Kopieren
async function gibDatei(name, text, typ) {
  if (window.self !== window.top) { zeigeText(text); return true; }
  const datei = new File([text], name, { type: typ });
  if (navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return true; } catch (e) {
      if (e.name === 'AbortError') return false;
      // iPhone will für das Teilen-Menü einen frischen Tipp
      if (e.name === 'NotAllowedError') return new Promise(fertig => {
        $('sheet').hidden = false;
        $('sheet').innerHTML = '<form><div class="titel"><b>Datei ist bereit</b><button type="button" data-a="zu">Abbrechen</button></div><button type="button" class="haupt" id="teilen">Jetzt speichern</button></form>';
        $('teilen').onclick = () => navigator.share({ files: [datei] }).then(() => { schliesse(); fertig(true); }, () => fertig(false));
      });
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); return true;
}
function zeigeText(text) {
  $('sheet').hidden = false;
  $('sheet').innerHTML = `<form><div class="titel"><b>Zum Kopieren</b><button type="button" data-a="zu">Fertig</button></div><textarea readonly aria-label="Inhalt">${esc(text)}</textarea></form>`;
}
function csv(m) {
  const n = x => std(x), z = [['Job', 'Datum', 'Art', 'Von', 'Bis', 'Pause (Min.)', 'Stunden']];
  // Namen, die wie eine Formel anfangen, für Excel entschärfen
  const name = j => (/^[=+\-@]/.test(D.set[j].name) ? "'" : '') + D.set[j].name.replace(/[;"\n]/g, ' ');
  for (const j of ['a', 'b']) {
    for (const e of imMonat(eintraege(j), m)) z.push([name(j), fmt(tag(e.datum), { day: '2-digit', month: '2-digit', year: 'numeric' }), ARTEN[e.art], e.von || '', e.bis || '', e.pause ?? '', n(e.min)]);
    if (j === 'a' && D.set.a.vorMin && D.set.a.vorBis?.startsWith(m)) z.push([name(j), 'bis ' + kurz(tag(D.set.a.vorBis)), 'Startwert', '', '', '', n(D.set.a.vorMin)]);
    z.push([name(j), 'Summe', '', '', '', '', n(j === 'a' ? monatA(m).min : monatB(m).min)]);
  }
  return '\ufeff' + z.map(r => r.join(';')).join('\r\n');
}
// Backup verschlüsseln: aus dem Passwort wird ein Schlüssel (PBKDF2), damit wird gesperrt (AES-256-GCM).
// Das Passwort selbst wird nirgends gespeichert.
const RUNDEN = 600000;
const zuText = b => btoa(Array.from(b, x => String.fromCharCode(x)).join(''));
const zuBytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function schluessel(pw, salz) {
  const roh = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: RUNDEN }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function sperre(text, pw) {
  const salz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const inhalt = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await schluessel(pw, salz), new TextEncoder().encode(text));
  return JSON.stringify({ app: 'stunden-backup', verschluesselt: 1, salz: zuText(salz), iv: zuText(iv), inhalt: zuText(new Uint8Array(inhalt)) });
}
async function entsperre(x, pw) {
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: zuBytes(x.iv) }, await schluessel(pw, zuBytes(x.salz)), zuBytes(x.inhalt)));
}
let gesperrt = null;   // geladenes Backup, das auf sein Passwort wartet
function passwortSheet(neu) {
  $('sheet').hidden = false;
  $('sheet').innerHTML = `<form id="${neu ? 'pwNeu' : 'pwAuf'}" role="dialog" aria-modal="true" aria-label="Backup-Passwort" novalidate>
    <div class="titel"><b>${neu ? 'Backup sichern' : 'Backup öffnen'}</b><button type="button" data-a="zu">Abbrechen</button></div>
    <p class="leise">${neu ? 'Mit diesem Passwort wird die Datei verschlüsselt. Vergisst du es, lässt sich das Backup nicht mehr öffnen.' : 'Gib das Passwort ein, mit dem du dieses Backup gemacht hast.'}</p>
    <label for="pw1">Passwort${neu ? ' (mindestens 10 Zeichen)' : ''}<input id="pw1" type="password" autocomplete="${neu ? 'new-password' : 'current-password'}"></label>
    ${neu ? '<label for="pw2">Passwort wiederholen<input id="pw2" type="password" autocomplete="new-password"></label>' : ''}
    <p class="fehler" id="pwFehler" role="alert"></p><button class="haupt" id="pwOk">${neu ? 'Verschlüsseln und speichern' : 'Öffnen'}</button></form>`;
  $('pw1').focus();
}
async function backupMachen() {
  const pw = $('pw1').value, fehler = t => { $('pwFehler').textContent = t; };
  if (pw.length < 10) return fehler('Nimm mindestens 10 Zeichen.');
  if (pw !== $('pw2').value) return fehler('Die Passwörter sind nicht gleich.');
  $('pwOk').disabled = true; fehler('Wird verschlüsselt …');
  const datum = iso(heute()), nr = D.backupNr + 1, form = $('pwNeu');
  let text;
  try { text = await sperre(JSON.stringify({ ...D, backup: datum, backupNr: nr }), pw); }
  catch (e) { if (form.isConnected) { $('pwOk').disabled = false; fehler('Verschlüsseln hat nicht geklappt. Es wurde nichts gespeichert.'); } return; }
  if (!form.isConnected) return;   // inzwischen abgebrochen
  schliesse();
  if (await gibDatei(`stunden-backup-${nr}.json`, text, 'application/json')) { D.backup = datum; D.backupNr = nr; sichern(); zeige(); }
}
async function backupOeffnen() {
  const form = $('pwAuf'); $('pwOk').disabled = true; $('pwFehler').textContent = 'Wird geöffnet …';
  let text;
  try { text = await entsperre(gesperrt, $('pw1').value); }
  catch (e) { if (form.isConnected) { $('pwOk').disabled = false; $('pwFehler').textContent = 'Das Passwort stimmt nicht oder die Datei ist beschädigt.'; } return; }
  if (!form.isConnected) return;
  schliesse(); uebernimm(text);
}
function uebernimm(text) {
  try {
    const alt = D; D = pruefen(JSON.parse(text)); D.backupNr = Math.max(D.backupNr, alt.backupNr); seite = 'start'; sichern(); zeige();
    toast('Backup geladen', () => { D = alt; sichern(); zeige(); });
  } catch (e) { toast('Das ist kein gültiges Backup.'); }
}
// Die Dateiauswahl muss fest in der Seite hängen. Sonst vergisst das iPhone sie, bevor die Datei gewählt ist.
const wahl = document.createElement('input');
wahl.type = 'file'; wahl.accept = '.json,application/json'; wahl.className = 'versteckt'; wahl.tabIndex = -1;
wahl.setAttribute('aria-hidden', 'true');
document.body.append(wahl);
wahl.addEventListener('change', async () => {
  const datei = wahl.files[0];
  if (!datei) return;
  try {
    const text = await datei.text(), x = JSON.parse(text);
    if (x.verschluesselt) { gesperrt = x; passwortSheet(false); } else uebernimm(text);
  } catch (e) { toast('Die Datei lässt sich nicht lesen oder ist kein Backup.'); }
  wahl.value = '';   // damit dieselbe Datei nochmal gewählt werden kann
});
function ladeBackup() { wahl.value = ''; wahl.click(); }
function beispiel() {
  const h = heute(), mo = montag(h), d = leer(), rein = (job, t, von, bis, pause) => { if (t <= h) d.eintraege.push({ id: neuId(), job, art: 'arbeit', datum: iso(t), von, bis, pause, min: minuten(bis) - minuten(von) - pause, ...(job === 'b' ? { lohn: 1500 } : {}) }); };
  d.set = { a: { name: 'Laden', soll: 24, gehalt: 150000, start: iso(mo - 28), ende: '', vorMin: 0, vorBis: '' }, b: { name: 'Skischule', lohn: 1500 } };
  for (let w = 4; w >= 0; w--) {
    rein('a', mo - 7 * w, '09:00', '18:00', 60); rein('a', mo - 7 * w + 1, '09:00', w % 2 ? '18:30' : '18:00', 30); rein('a', mo - 7 * w + 3, '09:30', '18:00', 30);
    rein('b', mo - 7 * w + 5, '09:00', '16:00', 30); rein('b', mo - 7 * w + 6, '10:00', '16:00', 0); rein('b', mo - 7 * w + 2, '10:00', '15:00', 0);
  }
  d.beispiel = true; D = d; seite = 'start'; sichern(); zeige();
}
function speichereEinst() {
  const v = id => $(id).value.trim(), fehler = t => { $('einstFehler').textContent = t; };
  const soll = zahlAus(v('aSoll')), gehalt = zahlAus(v('aGehalt')), lohn = zahlAus(v('bLohn')), vor = v('aVor') ? zahlAus(v('aVor')) : 0;
  if (!v('aName') || !v('bName')) return fehler('Gib beiden Jobs einen Namen.');
  if (!(soll > 0 && soll <= 60)) return fehler('Prüf die Stunden pro Woche.');
  if (!(gehalt > 0)) return fehler('Prüf das Bruttogehalt.');
  if (!(lohn > 0)) return fehler('Prüf den Stundenlohn.');
  if (!v('aStart')) return fehler('Der Vertragsbeginn fehlt.');
  if (v('aEnde') && v('aEnde') < v('aStart')) return fehler('Das Vertragsende liegt vor dem Beginn.');
  if (!(vor >= 0)) return fehler('Prüf die Stunden bisher.');
  if (vor && !(v('aVorBis') && v('aVorBis') >= v('aStart') && tag(v('aVorBis')) <= heute())) return fehler('Bis zu welchem Tag sind die Stunden gezählt? Der Tag muss zwischen Vertragsbeginn und heute liegen.');
  if (vor && D.eintraege.some(e => e.job === 'a' && e.datum <= v('aVorBis'))) return fehler('In diesem Zeitraum gibt es schon Einträge. Sie würden doppelt zählen.');
  if (D.eintraege.some(e => e.job === 'a' && e.datum < v('aStart'))) return fehler('Es gibt Einträge vor diesem Vertragsbeginn.');
  D.set = {
    a: { name: v('aName'), soll, gehalt: Math.round(gehalt * 100), start: v('aStart'), ende: v('aEnde'), vorMin: Math.round(vor * 60), vorBis: vor ? v('aVorBis') : '' },
    b: { name: v('bName'), lohn: Math.round(lohn * 100) },
  };
  seite = 'start'; if (sichern()) toast('Gespeichert'); zeige(); scrollTo(0, 0);
  navigator.storage?.persist?.().catch(() => {});
}

// Startwert (Stunden vor der App) ändern oder löschen
function startwertSheet() {
  const s = D.set.a;
  $('sheet').hidden = false;
  $('sheet').innerHTML = `<form id="startF" class="a" role="dialog" aria-modal="true" aria-label="Startwert ändern" novalidate><div class="titel"><b>Startwert</b><button type="button" data-a="zu">Abbrechen</button></div>
    <p class="leise">Das sind deine Stunden aus der Zeit vor der App, in einer Summe. Willst du die Tage lieber einzeln haben, lösch den Startwert und trag sie nach.</p>
    <div class="zwei"><label for="sStd">Stunden<input id="sStd" inputmode="decimal" value="${std(s.vorMin)}"></label><label for="sBis">gezählt bis<input id="sBis" type="date" min="${s.start}" max="${iso(heute())}" value="${s.vorBis}"></label></div>
    <p class="fehler" id="sFehler" role="alert"></p><button class="haupt">Speichern</button><button type="button" class="neben rot" data-a="startwert-weg">Startwert löschen</button></form>`;
}
function speichereStartwert() {
  const min = Math.round(zahlAus($('sStd').value) * 60), bis = $('sBis').value, s = D.set.a, fehler = t => { $('sFehler').textContent = t; };
  if (!(min > 0)) return fehler('Prüf die Stunden.');
  if (!bis || bis < s.start || tag(bis) > heute()) return fehler('Der Tag muss zwischen Vertragsbeginn und heute liegen.');
  if (D.eintraege.some(e => e.job === 'a' && e.datum <= bis)) return fehler('Bis zu diesem Tag gibt es schon einzelne Einträge. Sie würden doppelt zählen.');
  s.vorMin = min; s.vorBis = bis; schliesse(); if (sichern()) toast('Gespeichert'); zeige();
}

const AKTION = {
  startwert: startwertSheet,
  'startwert-weg'() {
    const alt = { ...D.set.a }; Object.assign(D.set.a, { vorMin: 0, vorBis: '' }); schliesse(); sichern(); zeige();
    // Rückgängig nur, solange noch keine Tage nachgetragen sind, sonst zählt es doppelt
    toast('Startwert gelöscht', () => {
      if (D.eintraege.some(e => e.job === 'a' && e.datum <= alt.vorBis)) return toast('Geht nicht mehr, es gibt schon einzelne Tage.');
      Object.assign(D.set.a, { vorMin: alt.vorMin, vorBis: alt.vorBis }); sichern(); zeige();
    });
  },
  seite(d) { seite = d.s; offen = null; zeige(); scrollTo(0, 0); },
  zahnrad() { zurueckZu = seite; seite = 'einst'; punkt = null; zeige(); scrollTo(0, 0); },
  punkt(d) { punkt = d.u; zeige(); scrollTo(0, 0); },
  zurueck() { if (punkt) punkt = null; else { seite = zurueckZu; offen = null; } zeige(); scrollTo(0, 0); },
  ansicht(d) { ansicht = d.w; offen = null; zeige(); },
  monat(d) { monat = monatPlus(monat, +d.k); zeige(); },
  neu(d) { oeffne(d.j); },
  aendern(d) { oeffne(null, D.eintraege.find(e => e.id === d.id)); },
  setz(d) { F[d.f] = d.f === 'pause' ? +d.w : d.w; zeigeSheet(); },
  zu: schliesse,
  weg() { const id = F.id; schliesse(); entferne('eintraege', id); },
  auszahlen() {
    const min = plusKonto();
    $('sheet').hidden = false;
    $('sheet').innerHTML = `<form id="ausz" class="a" novalidate><div class="titel"><b>Ausgezahlte Plusstunden</b><button type="button" data-a="zu">Abbrechen</button></div><label for="zStd">Stunden<input id="zStd" inputmode="decimal" value="${std(min)}"></label><p class="fehler" id="zFehler" role="alert"></p><button class="haupt">Vom Plus abziehen</button></form>`;
  },
  'ausz-weg'(d) { entferne('auszahlungen', d.id); },
  modus(d) { D.modus = d.m; sichern(); zeige(); },
  backup() { passwortSheet(true); },
  liste(d) { gibDatei(`stunden-${d.m}.csv`, csv(d.m), 'text/csv'); },
  laden: ladeBackup,
  beispiel,
  'reset-jetzt'() { D = leer(); seite = 'start'; sichern(); zeige(); scrollTo(0, 0); },
  reset(d, el) { if (el.dataset.sicher) return AKTION['reset-jetzt'](); el.dataset.sicher = 1; el.textContent = 'Wirklich alles löschen? Nochmal tippen'; },
};
document.addEventListener('click', ev => {
  if (ev.target.id === 'sheet') return schliesse();
  const el = ev.target.closest('[data-a]'); if (el) AKTION[el.dataset.a](el.dataset, el);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('sheet').hidden) schliesse(); });
document.addEventListener('toggle', ev => { if (ev.target.open && ev.target.dataset?.k) offen = ev.target.dataset.k; }, true);
document.addEventListener('input', ev => {
  const feld = { fDatum: 'datum', fVon: 'von', fBis: 'bis', fStd: 'std' }[ev.target.id];
  if (feld && F) { F[feld] = ev.target.value; rechne(); }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'eintrag') speichereEintrag();
  if (ev.target.id === 'einst') speichereEinst();
  if (ev.target.id === 'startF') speichereStartwert();
  if (ev.target.id === 'pwNeu') backupMachen();
  if (ev.target.id === 'pwAuf') backupOeffnen();
  if (ev.target.id === 'ausz') {
    const min = Math.round(zahlAus($('zStd').value) * 60);
    if (!(min > 0 && min <= plusKonto() + 1)) { $('zFehler').textContent = `Möglich sind bis zu ${std(plusKonto())} Std.`; return; }
    D.auszahlungen.push({ id: neuId(), datum: iso(heute()), min, ct: Math.round(min / 60 * satzA()) });
    schliesse(); sichern(); zeige();
  }
});
// Bleibt die App über Mitternacht offen, stimmt danach das Datum wieder
let letzterTag = heute();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || heute() === letzterTag) return;
  letzterTag = heute(); monat = iso(letzterTag).slice(0, 7); if ($('sheet').hidden && seite !== 'einst') zeige();
});

zeige();
if (window.self === window.top && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
