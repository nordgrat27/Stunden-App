'use strict';
/* ============================================================
   MEINE STUNDEN – alles läuft nur auf diesem Gerät.
   1 Einstellbares  2 Speicher  3 Datum & Zahlen
   4 Rechnen  5 Seiten  6 Eintragen, Stempeluhr, Kalender  7 Aktionen
   ============================================================ */

/* ---------- 1 Einstellbares ---------- */
// Minijob-Grenze pro Jahr in Euro. Neues Jahr = neue Zeile. Fehlt eins, gilt das letzte davor.
const GRENZE = { 2025: 556, 2026: 603, 2027: 633 };
const MONATE_VORAUS = 12;                         // so weit kannst du nach vorne blättern
const PAUSEN = [0, 15, 30, 45, 60];               // Schnellauswahl in Minuten
const ARTEN = { arbeit: 'Arbeit', urlaub: 'Urlaub', krank: 'Krank', feiertag: 'Feiertag' };
const VORGABE = { a: { von: '09:00', bis: '17:00', pause: 30 }, b: { von: '10:00', bis: '15:00', pause: 0 } };

/* ---------- 2 Speicher ---------- */
const KEY = 'stunden-app-v1';
const leer = () => ({ v: 1, set: null, eintraege: [], auszahlungen: [], zuletzt: {}, stempel: { a: true, b: false }, uhr: null, plan: [], planZuletzt: {}, name: '', modus: 'dunkel', backup: null, backupNr: 0, teileAuf: false, beispiel: false });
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
  const uhrzeit = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t), minute = n => Number.isInteger(n) && n >= 0 && n < 1440, u = x.uhr;
  x.plan = Array.isArray(x.plan) ? x.plan.filter(q => q && ['a', 'b'].includes(q.job) && datum(q.datum) && uhrzeit(q.von) && uhrzeit(q.bis) && zahl(q.pause)) : [];
  x.stempel = { a: x.stempel?.a !== false, b: x.stempel?.b === true };
  x.uhr = u && ['a', 'b'].includes(u.job) && datum(u.datum) && minute(u.von) && Array.isArray(u.pausen) && u.pausen.every(q => minute(q[0]) && (q[1] === null || minute(q[1]))) ? u : null;
  x.teileAuf = x.teileAuf === true;
  x.name = typeof x.name === 'string' ? x.name.slice(0, 60) : '';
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
// Stunden immer minutengenau: 523 Minuten = 8:43
const std = min => { const m = Math.round(Math.abs(min)); return `${min <= -.5 ? '−' : ''}${Math.floor(m / 60).toLocaleString('de-DE')}:${String(m % 60).padStart(2, '0')}`; };
const dez = min => (Math.round(min / 60 * 100) / 100 || 0).toLocaleString('de-DE', { useGrouping: false, maximumFractionDigits: 2 });   // 8,72
const euro = ct => (ct / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const glatt = ct => (ct / 100).toLocaleString('de-DE', { minimumFractionDigits: Math.round(ct) % 100 ? 2 : 0, maximumFractionDigits: 2 });   // 136 statt 136,00
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const zahlAus = s => { const t = String(s).trim().replace(/[\s€]/g, ''); return t === '' ? NaN : Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
// Liest Stunden als 8:43 oder 8,72 und gibt Minuten zurück
const minAus = t => { const m = String(t).trim().match(/^(\d+):([0-5]\d)$/); return m ? +m[1] * 60 + +m[2] : Math.round(zahlAus(t) * 60); };
const summe = (l, f) => l.reduce((s, x) => s + f(x), 0);
const neuId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- 4 Rechnen ---------- */
const eintraege = job => D.eintraege.filter(e => e.job === job).sort((x, y) => x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : 0);
const imMonat = (l, m) => l.filter(e => e.datum.startsWith(m));

// JOB 1: jede Woche Soll gegen Ist. Der Startwert (Stunden vor der App) wird ein eigener Block.
function wochen(jetzt = heute()) {
  const s = D.set.a, von0 = tag(s.start), ende = s.ende ? tag(s.ende) : Infinity, alle = eintraege('a').filter(e => tag(e.datum) <= jetzt), out = [];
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
const plusKonto = (bis = heute()) => Math.round(summe(wochen(bis), w => w.plus) - summe(D.auszahlungen.filter(z => tag(z.datum) <= bis), z => z.min));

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
let fertig = null;                       // gerade gestoppte Schicht, wird oben angezeigt
let kalMonat = monat, wahlTage = new Set(), allePlaene = false;  // Kalender: gezeigter Monat, angetippte Tage
let punkt = null, zurueckZu = 'start';   // offener Punkt in den Einstellungen, Seite davor

function balken(ist, grenze) {
  const max = Math.max(ist, grenze, 1), p = x => (x / max * 100).toFixed(1) + '%', drueber = ist > grenze + .5;
  return `<div class="balken" role="img" aria-label="${std(ist)} von ${std(grenze)} Stunden">${drueber ? `<u style="width:100%"></u>` : ''}<i style="width:${p(Math.min(ist, grenze))}"></i>${drueber ? `<s style="left:${p(grenze)}"></s>` : ''}</div>`;
}

function eintragZeile(e) {
  const zeit = e.art !== 'arbeit' ? ARTEN[e.art] : `${esc(e.von)}–${esc(e.bis)}${e.pause ? `, ${+e.pause} Min. Pause` : ''}`;
  return `<button class="zeile" data-a="aendern" data-id="${esc(e.id)}"><span>${lang(tag(e.datum))}<small>${zeit}</small></span><b>${std(e.min)} Std.${e.zuviel >= 1 ? `<small class="zuviel">${std(e.zuviel)} zu viel</small>` : ''}</b><em>Ändern</em></button>`;
}
const innen = l => `<div class="innen">${l.length ? [...l].reverse().map(eintragZeile).join('') : '<p class="leer">Keine Einträge.</p>'}</div>`;

// ----- Bausteine, die beide Jobs gleich benutzen -----
const reihe = (links, rechts) => `<div class="unter"><span>${links}</span><span>${rechts}</span></div>`;
const vonStd = (ist, grenze) => ist > grenze + .5 ? `<span class="zuviel">${std(ist)} von ${std(grenze)} Std.</span>` : `${std(ist)} von ${std(grenze)} Std.`;
const zuvielText = (min, ct) => min >= 1 ? `<span class="zuviel">${std(min)} Std.</span> = ${euro(ct)}` : min <= -1 ? `−${std(-min)} Std.` : '0:00 Std.';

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
  return { ist: m.min + minAusCt(m.vorher), grenze: minAusCt(m.grenze), zeit: monatKurz, geldText: `Geld im ${monatKurz}`, geld: `${glatt(m.gezahlt)} von ${glatt(m.grenze)} €`, min, ct: m.guthaben };
}
const mon = m => fmt(tag(m + '-01'), { month: 'long' }), mitVz = min => (min <= -1 ? '− ' : '+ ') + std(Math.abs(min));
// Zieht min von den ältesten Monaten zuerst ab
const abbauen = (teile, min) => { for (const x of teile) { const weg = Math.min(Math.max(0, x.min), min); x.min -= weg; min -= weg; } return min; };
// JOB 1: Plusstunden nach Monat, älteste zuerst. Eine Woche zählt zu dem Monat, in dem ihr Sonntag liegt
function teileA(bis = heute()) {
  const m = iso(bis).slice(0, 7), nach = {};
  for (const w of wochen(bis)) { const k = [iso(w.bis).slice(0, 7), m].sort()[0]; nach[k] = (nach[k] || 0) + w.plus; }
  const teile = Object.keys(nach).sort().map(k => ({ m: k, min: nach[k] }));
  abbauen(teile, summe(D.auszahlungen.filter(z => tag(z.datum) <= bis), z => z.min));
  const alt = teile.filter(x => x.m < m && Math.abs(x.min) >= 1).map(x => ({ m: x.m, min: Math.round(x.min) }));
  return { m, alt, neu: plusKonto(bis) - summe(alt, x => x.min) };
}
// JOB 2: Guthaben vom Monatsanfang nach Herkunft, ausgezahlt wird das älteste zuerst
function teileB() {
  const alle = monateB().reverse(), jetzt = alle.pop(); let teile = [];
  for (const x of alle) { teile.push({ m: x.m, min: x.ct }); abbauen(teile, x.gezahlt); }
  return { m: jetzt.m, alt: teile.map(x => ({ m: x.m, min: minAusCt(x.min) })).filter(x => x.min >= 1), neu: jetzt.min };
}
// Kasten zum Auf- und Zuklappen: Stunden aus Vormonaten und neue. D.teileAuf merkt sich, ob er offen ist
function teile(job) {
  const x = job === 'a' ? teileA() : teileB(), alt = summe(x.alt, y => y.min), ganz = alt + x.neu, z = (l, r, k = '') => `<div class="zeile ${k}"><span>${l}</span><b>${r}</b></div>`;
  if (!x.alt.length) return '';
  return `<details class="liste teile" data-teile ${D.teileAuf ? 'open' : ''}><summary class="zeile"><span>${x.alt.length > 1 ? 'Aus Vormonaten' : 'Aus ' + mon(x.alt[0].m)} ${alt <= -1 ? '−' : ''}${std(Math.abs(alt))}<small>Neu im ${mon(x.m)} ${mitVz(x.neu)}</small></span><b class="pfeil">›</b></summary>
    ${x.alt.map((y, i) => z(mon(y.m), i ? mitVz(y.min) : (y.min <= -1 ? '− ' : '') + std(Math.abs(y.min)))).join('')}${z(`${mon(x.m)} <em>neu</em>`, mitVz(x.neu))}${z('Zusammen', `${ganz <= -1 ? '− ' : ''}${std(Math.abs(ganz))} Std.`, 'ganz')}</details>`;
}
function kopfteil(job) {
  const x = stand(job);
  return `${titelzeile(D.set[job].name)}
    <div class="konto"><strong class="${x.min >= 1 ? 'zuviel' : ''}">${x.min <= -1 ? '−' : ''}${std(Math.abs(x.min))} Std.</strong><p>${x.min >= 1 ? `zu viel gearbeitet, das sind ${euro(x.ct)} brutto` : x.min <= -1 ? 'im Minus' : 'zu viel gearbeitet, alles passt'}</p></div>
    ${teile(job)}${balken(x.ist, x.grenze)}${reihe(x.zeit, vonStd(x.ist, x.grenze))}${reihe(x.geldText, x.geld)}
    ${knoepfe(job)}`;
}
// An/Aus-Schalter für die Stempeluhr
const schalter = job => `<button class="zeile schalter" role="switch" aria-checked="${D.stempel[job]}" aria-label="Stempeluhr" data-a="stempelwahl" data-j="${job}"><span>Stempeluhr<small>${D.stempel[job] ? 'Start und Stopp, auf die Minute' : 'Aus, Zeiten selbst eintragen'}</small></span><i></i></button>`;
const zettelZeile = job => `<button class="zeile" data-a="zettel" data-j="${job}"><span>Stundenzettel als PDF<small>Zum Drucken oder Verschicken</small></span><b class="leise">›</b></button>`;
// Stempeluhr an: Start/Stopp. Aus: Eintragen.
function knoepfe(job) {
  if (!D.stempel[job]) return `<button class="haupt" data-a="neu" data-j="${job}">Eintragen</button>`;
  const laeuft = D.uhr?.job === job;
  return `<div class="paar"><button class="neben" data-a="neu" data-j="${job}">Von Hand</button><button class="haupt" data-a="${laeuft ? 'stopp' : 'start'}" data-j="${job}">${laeuft ? 'Stopp' : 'Start'}</button></div>`;
}
// Eine aufklappbare Zeile, z. B. ein Monat oder eine Woche
const gruppe = (key, erste, titel, klein, rechts, inhalt) => `<details data-k="${key}" ${offen === key || (!offen && erste) ? 'open' : ''}><summary class="zeile"><span>${titel}<small>${klein}</small></span><b>${rechts}</b></summary>${inhalt}</details>`;
const wechsler = () => `<div class="chips wechsel">${[['monate', 'Monate'], ['wochen', 'Wochen']].map(([k, t]) => `<button data-a="ansicht" data-w="${k}" aria-pressed="${ansicht === k}">${t}</button>`).join('')}</div>`;
const rechtsText = (min, zuviel) => `${std(min)} Std.${zuviel >= 1 ? `<small class="zuviel">${std(zuviel)} zu viel</small>` : ''}`;
const startZeile = () => `<button class="zeile" data-a="startwert"><span>Startwert<small>alles bis ${kurz(tag(D.set.a.vorBis))}</small></span><b>${std(D.set.a.vorMin)} Std.</b><em>Ändern</em></button>`;

function listeA() {
  const s = D.set.a, alle = eintraege('a');
  const mitStart = (l, ja) => ja ? `<div class="innen">${[...l].reverse().map(eintragZeile).join('')}${startZeile()}</div>` : innen(l);
  if (ansicht === 'wochen') return wochen().map((w, i) => gruppe('w' + w.von, !i, w.block ? 'Bisher' : 'KW ' + kw(w.von), `${kurz(w.von)}–${kurz(w.bis)} · Soll ${std(w.soll)} Std.`,
    `${std(w.ist)} Std.${w.plus >= 1 ? `<small class="zuviel">${std(w.plus)} zu viel</small>` : w.laeuft && w.ist < w.soll ? `<small>noch ${std(w.soll - w.ist)}</small>` : w.plus <= -1 ? `<small>${std(-w.plus)} zu wenig</small>` : ''}`, mitStart(w.ein, w.block))).join('');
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

// ----- Karten oben in der Übersicht: laufende Uhr, vergessene Schicht, heute, nächste -----
const wann = n => n === heute() ? 'Heute' : n === heute() + 1 ? 'Morgen' : n === heute() - 1 ? 'Gestern' : lang(n);
const karte = (job, rechts, inhalt) => `<section class="job ${job}"><div class="kopf"><b>${esc(D.set[job].name)}</b><span>${rechts}</span></div>${inhalt}</section>`;
function heuteKarten() {
  const h = heute(), out = [], u = D.uhr, s = D.set.a;
  const f = fertig && D.eintraege.find(e => e.id === fertig);
  if (f) out.push(karte(f.job, wann(tag(f.datum)), `<div class="uhrzeit">${std(f.min)} <small>Std.</small></div>${reihe('Gearbeitet', `${esc(f.von)}–${esc(f.bis)}`)}${reihe('Pause', `${+f.pause} Min.`)}
    <div class="paar"><button class="neben" data-a="aendern" data-id="${esc(f.id)}">Ändern</button><button class="haupt" data-a="passt">Passt</button></div>`));
  if (u && tag(u.datum) < h) out.push(karte(u.job, wann(tag(u.datum)), `<p>Die Uhr läuft noch seit ${hm(u.von)}. Hast du vergessen zu stoppen?</p>
    <div class="paar"><button class="neben" data-a="uhr-weg">Verwerfen</button><button class="haupt" data-a="stopp">Ende eintragen</button></div>`));
  else if (u) { const x = uhrStand(); out.push(karte(u.job, `<button class="textknopf" data-a="uhr-aendern">seit ${hm(u.von)} · Ändern</button>`, `<div class="uhrzeit" id="uhrzeit">${std(x.arbeit)}</div><p class="leise" id="uhrtext">${uhrText(x)}</p>
    <div class="paar"><button class="neben" data-a="pause">${x.inPause ? 'Weiter' : 'Pause'}</button><button class="haupt" data-a="stopp">Stopp</button></div>`)); }

  const erledigt = p => D.eintraege.some(e => e.job === p.job && e.datum === p.datum) || (u?.job === p.job && u.datum === p.datum) || (p.job === 'a' && s.vorMin && s.vorBis && p.datum <= s.vorBis);
  const offen = [...D.plan].sort(planReihe).filter(p => !erledigt(p)), vorbei = p => tag(p.datum) < h || (p.datum === iso(h) && minuten(p.bis) <= jetztMin());
  const alte = offen.filter(vorbei), neue = offen.filter(p => !vorbei(p));
  for (const p of alte.slice(0, 1)) out.push(karte(p.job, wann(tag(p.datum)) + (alte.length > 1 ? ` · noch ${alte.length - 1}` : ''), D.stempel[p.job]
    ? `<p>Wann hast du gearbeitet?</p><div class="paar"><button class="neben" data-a="plan-nein" data-id="${esc(p.id)}">Nicht gearbeitet</button><button class="haupt" data-a="plan-zeiten" data-id="${esc(p.id)}">Zeiten eintragen</button></div>`
    : `<p>Hast du so gearbeitet?</p>${reihe('Zeit', `${esc(p.von)}–${esc(p.bis)}`)}${reihe('Pause', `${+p.pause} Min.`)}<div class="paar"><button class="neben" data-a="plan-zeiten" data-id="${esc(p.id)}">Ändern</button><button class="haupt" data-a="plan-ja" data-id="${esc(p.id)}">Ja, eintragen</button></div><button class="textknopf mitte" data-a="plan-nein" data-id="${esc(p.id)}">Nicht gearbeitet</button>`));
  if (out.length) return out[0];   // immer nur das Wichtigste zeigen
  const n = neue[0];
  if (!n) return '';
  if (n.datum === iso(h) && D.stempel[n.job]) return karte(n.job, 'Heute', `<p>Geplant: ${esc(n.von)}–${esc(n.bis)}</p><button class="haupt" data-a="start" data-j="${n.job}">Start</button>`);
  return `<button class="naechste ${n.job}" data-a="seite" data-s="k"><i></i><span>${tag(n.datum) <= h + 1 ? wann(tag(n.datum)) : fmt(tag(n.datum), { weekday: 'short', day: 'numeric', month: 'numeric' })}, ${esc(n.von)}–${esc(n.bis)}</span><b>${esc(D.set[n.job].name)}</b></button>`;
}

// Steht für diesen Job heute noch eine geplante Schicht mit Stempeluhr an? Dann ist die Start-Karte oben
const heutePlan = job => !D.uhr && !fertig && D.stempel[job] && heuteKarten().includes(`data-a="start" data-j="${job}"`);

const SEITEN = {
  start() {
    // offenCt: Geld, das du schon verdient, aber noch nicht bekommen hast
    const jetzt = iso(heute()).slice(0, 7), a = monatA(monat), b = monatB(monat), offenCt = stand('a').ct + stand('b').ct;
    const alt = !D.beispiel && D.eintraege.length > 5 && (!D.backup || heute() - tag(D.backup) > 30);
    return `${titelzeile('Übersicht')}${alt ? `<div class="hinweis">Dein letztes Backup ist über 30 Tage her oder fehlt. <button data-a="backup">Backup machen</button></div>` : ''}
    ${heuteKarten()}
    <div class="monat"><button data-a="monat" data-k="-1" aria-label="Monat zurück">‹</button><strong>${monatName(monat)}</strong><button data-a="monat" data-k="1" aria-label="Monat vor" ${monat >= monatPlus(jetzt, MONATE_VORAUS) ? 'disabled' : ''}>›</button></div>
    <div class="summe"><div class="geld">${euro(a.ct + b.gezahlt)}</div><p class="leise">brutto in diesem Monat, beide Jobs</p>${monat === jetzt && offenCt >= 1 ? `<p class="zuviel">+ ${euro(offenCt)} extra verdient, noch offen</p>` : ''}</div>

    ${[['a', a.min, a.ct], ['b', b.min, b.gezahlt]].map(([j, min, ct]) => {
      const x = stand(j);
      const oben = D.uhr?.job === j || heutePlan(j);   // Start oder Stopp steht dann schon oben
      return `<section class="job ${j} kompakt"><button class="ueber" data-a="seite" data-s="${j}"><b>${esc(D.set[j].name)}</b><strong>${std(min)} <small>Std.</small></strong>
        <span>${monat === jetzt && x.min >= 1 ? `<span class="zuviel">${std(x.min)} zu viel</span>` : ''}</span><span>${euro(ct)}</span></button>
      ${monat === jetzt ? balken(x.ist, x.grenze) : ''}
      ${monat !== jetzt || oben ? '' : D.stempel[j] ? `<button class="haupt" data-a="start" data-j="${j}">Start</button>` : `<button class="haupt" data-a="neu" data-j="${j}">Eintragen</button>`}</section>`;
    }).join('')}`;
  },

  a() {
    const plus = plusKonto();
    return `<div class="a">${kopfteil('a')}
    ${wechsler()}<div class="liste">${listeA() || '<p class="leer">Dein Vertrag hat noch nicht angefangen.</p>'}</div>
    <h2>Mehr</h2><div class="liste">${schalter('a')}${zettelZeile('a')}${plus >= 1 ? '<button class="zeile" data-a="auszahlen"><span>Plusstunden ausgezahlt<small>Nur wenn du Geld dafür bekommen hast</small></span><b class="leise">›</b></button>' : ''}</div>
    ${D.auszahlungen.length ? '<h2>Ausgezahlt</h2>' : ''}
    ${D.auszahlungen.length ? `<div class="liste">${D.auszahlungen.map(z => `<div class="zeile"><span>${lang(tag(z.datum))}<small>${std(z.min)} Std., ${euro(z.ct)}</small></span><button class="rot" data-a="ausz-weg" data-id="${esc(z.id)}">Löschen</button></div>`).join('')}</div>` : ''}</div>`;
  },

  b() {
    return `<div class="b">${kopfteil('b')}
    ${wechsler()}<div class="liste">${listeB() || '<p class="leer">Noch keine Einträge.</p>'}</div>
    <h2>Mehr</h2><div class="liste">${schalter('b')}${zettelZeile('b')}</div></div>`;
  },

  k() {
    const [j, m] = kalMonat.split('-').map(Number), erster = tag(kalMonat + '-01'), tage = tag(monatPlus(kalMonat, 1) + '-01') - erster, h = heute();
    const zelle = i => {
      const n = erster + i, d = iso(n), plan = D.plan.filter(p => p.datum === d).map(p => p.job), da = D.eintraege.filter(e => e.datum === d).map(e => e.job), jobs = ['a', 'b'].filter(x => plan.includes(x) || da.includes(x));
      const text = jobs.map(x => `${D.set[x].name} ${da.includes(x) ? 'eingetragen' : 'geplant'}`).join(', ');
      return `<button data-a="tagwahl" data-d="${d}" class="${jobs.length === 2 ? 'beide' : jobs[0] || ''}${n === h ? ' heute' : ''}" aria-pressed="${wahlTage.has(d)}" aria-label="${esc(lang(n) + (text ? ', ' + text : ''))}">${i + 1}${da.length ? '<small>✓</small>' : ''}</button>`;
    };
    const gewaehlt = [...wahlTage].sort(), planbar = gewaehlt.length && gewaehlt.every(d => tag(d) >= h);
    const kommend = [...D.plan].sort(planReihe).filter(p => tag(p.datum) >= h && !D.eintraege.some(e => e.job === p.job && e.datum === p.datum)), zeigen = allePlaene ? kommend : kommend.slice(0, 3);
    return `${titelzeile('Kalender')}
    <div class="monat"><button data-a="kalmonat" data-k="-1" aria-label="Monat zurück">‹</button><strong>${monatName(kalMonat)}</strong><button data-a="kalmonat" data-k="1" aria-label="Monat vor">›</button></div>
    <div class="kalender">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<span>${t}</span>`).join('')}${'<span></span>'.repeat((erster + 3) % 7)}${Array.from({ length: tage }, (_, i) => zelle(i)).join('')}</div>
    <p class="leise legende"><i class="a"></i>${esc(D.set.a.name)} <i class="b"></i>${esc(D.set.b.name)} <span>✓ eingetragen</span></p>
    ${gewaehlt.length ? `
      ${planbar ? `<button class="haupt" data-a="planen">${gewaehlt.length === 1 ? 'Schicht planen' : gewaehlt.length + ' Tage planen'}</button>` : ''}
      ${gewaehlt.length === 1 && tag(gewaehlt[0]) <= h ? `<div class="paar">${['a', 'b'].map(x => `<button class="haupt ${x}" data-a="neu" data-j="${x}" data-d="${gewaehlt[0]}">${esc(D.set[x].name)} eintragen</button>`).join('')}</div>` : ''}
      <h2>${gewaehlt.length === 1 ? lang(tag(gewaehlt[0])) : gewaehlt.length + ' Tage ausgewählt'} <button class="textknopf" data-a="abwahl">Aufheben</button></h2>
      ${(l => l.length ? `<div class="liste">${l.join('')}</div>` : '<p class="leise">Noch nichts geplant oder eingetragen.</p>')(gewaehlt.flatMap(d => [...D.plan.filter(p => p.datum === d && !D.eintraege.some(e => e.job === p.job && e.datum === d)).map(planZeile), ...D.eintraege.filter(e => e.datum === d).map(e => `<div class="${e.job}">${eintragZeile(e)}</div>`)]))}`
      : kommend.length ? `<h2>Als Nächstes</h2><div class="liste">${zeigen.map(planZeile).join('')}${kommend.length > 3 ? `<button class="zeile mehr" data-a="alle-plaene">${allePlaene ? 'Weniger zeigen' : `Alle ${kommend.length} zeigen`}</button>` : ''}</div>`
      : '<p class="leise abstand">Tippe auf einen oder mehrere Tage, um Schichten zu planen.</p>'}`;
  },

  einst() {
    if (punkt) return zurueckzeile(PUNKTE[punkt].titel, 'Einstellungen') + PUNKTE[punkt].inhalt();
    return zurueckzeile('Einstellungen', { start: 'Übersicht', k: 'Kalender', a: D.set.a.name, b: D.set.b.name }[zurueckZu])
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
  if (D.set) $('nav').innerHTML = [['start', 'Übersicht', ''], ['k', 'Kalender', ''], ['a', D.set.a.name, 'a'], ['b', D.set.b.name, 'b']]
    .map(([k, n, c]) => `<button class="${c}" data-a="seite" data-s="${k}" ${seite === k ? 'aria-current="page"' : ''}>${esc(n)}</button>`).join('');
}

/* ---------- 6 Eintragen ---------- */
let F = null;   // der gerade offene Eintrag
const minuten = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const dauer = () => F.art !== 'arbeit' ? minAus(F.std) : F.von && F.bis ? minuten(F.bis) - minuten(F.von) - F.pause : NaN;

function oeffne(job, e, vorgabe) {
  if (e) F = { ...e, std: dez(e.min) };
  else {
    const d = vorgabe?.datum || iso(heute()), p = D.plan.find(x => x.job === job && x.datum === d);
    // Mit Stempeluhr bleiben die Zeiten leer, damit nichts Ungenaues stehen bleibt
    const zeiten = D.stempel[job] ? { von: '', bis: '', pause: 0 } : p ? { von: p.von, bis: p.bis, pause: p.pause } : { ...VORGABE[job], ...D.zuletzt[job] };
    F = { job, art: 'arbeit', datum: d, ...zeiten, std: dez(D.set.a.soll * 20), ...vorgabe };
  }
  F.von ??= ''; F.bis ??= ''; F.pause ??= 0;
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
    <div class="lab">Pause in Minuten</div><div class="chips">${PAUSEN.map(p => chip('pause', p, p)).join('')}</div>
    <label for="fPause">oder genau<input id="fPause" inputmode="numeric" value="${esc(F.pause)}"></label>`
      : `<label for="fStd">Stunden, die dafür zählen<input id="fStd" inputmode="decimal" value="${esc(F.std)}"></label>`}
    <p class="fehler" id="fFehler" role="alert"></p><button class="haupt" id="fOk"></button>
    ${F.id ? '<button type="button" class="neben rot" data-a="weg">Eintrag löschen</button>' : ''}</form>`;
  rechne();
}
function rechne() {
  const min = dauer(), ok = min > 0 && min <= 1440 && (F.art !== 'arbeit' || F.pause >= 0);
  $('fOk').disabled = !ok || !F.datum;
  $('fOk').textContent = ok ? `${std(min)} Std. speichern` : 'Speichern';
  const da = summe(D.eintraege.filter(e => e.job === F.job && e.datum === F.datum && e.id !== F.id), e => e.min);
  $('fFehler').textContent = F.art === 'arbeit' && !(F.von && F.bis) ? 'Trag Anfang und Ende ein.' : F.art === 'arbeit' && !(F.pause >= 0) ? 'Prüf die Pause.' : !ok && F.art === 'arbeit' ? 'Das Ende muss nach dem Anfang liegen, mit genug Zeit für die Pause.' : da ? `An dem Tag stehen schon ${std(da)} Std.` : '';
}
// Tage, an denen Job a nicht eingetragen werden kann
function tagGesperrt(job, datum) {
  const s = D.set.a;
  if (job !== 'a') return '';
  if (datum < s.start) return 'Das ist vor deinem Vertragsbeginn.';
  if (s.vorMin && s.vorBis && datum <= s.vorBis) return `Bis ${kurz(tag(s.vorBis))} steckt alles im Startwert. Willst du Tage einzeln, lösch zuerst den Startwert.`;
  return '';
}
function speichereEintrag() {
  const min = dauer(), fehler = t => { $('fFehler').textContent = t; };
  if (!(min > 0 && min <= 1440 && (F.art !== 'arbeit' || F.pause >= 0)) || !F.datum) return;
  if (tag(F.datum) > heute()) return fehler('Der Tag liegt in der Zukunft.');
  const sperre = tagGesperrt(F.job, F.datum);
  if (sperre) return fehler(sperre);
  const e = { id: F.id || neuId(), job: F.job, art: F.art, datum: F.datum, min };
  if (F.art === 'arbeit') { Object.assign(e, { von: F.von, bis: F.bis, pause: F.pause }); if (!F.id && !F.ausUhr) D.zuletzt[F.job] = { von: F.von, bis: F.bis, pause: F.pause }; }
  if (F.job === 'b') e.lohn = F.lohn ?? D.set.b.lohn;   // alter Lohn bleibt bei alten Einträgen
  if (F.ausUhr) D.uhr = null;
  D.eintraege = D.eintraege.filter(x => x.id !== e.id).concat(e);
  monat = e.datum.slice(0, 7);
  schliesse(); if (sichern()) toast(`${std(min)} Std. gespeichert`); zeige();
}
function schliesse() { F = null; $('sheet').hidden = true; $('sheet').innerHTML = ''; }

// ----- Stempeluhr: merkt sich nur Uhrzeiten (Minuten seit Mitternacht), darum darf die App zu sein -----
const jetztMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function uhrStand() {
  const u = D.uhr, ende = Math.max(u.von, jetztMin()), letzte = u.pausen.at(-1);
  const pause = summe(u.pausen, p => Math.max(0, (p[1] ?? ende) - p[0]));
  return { ende, pause, arbeit: Math.max(0, ende - u.von - pause), inPause: !!letzte && letzte[1] === null };
}
const uhrText = x => x.inPause ? `Pause seit ${hm(D.uhr.pausen.at(-1)[0])}` : x.pause ? `Stunden bis jetzt, ${x.pause} Min. Pause` : 'Stunden bis jetzt';
function uhrTickt() {
  if (!D.uhr || !$('uhrzeit')) return;
  const x = uhrStand(); $('uhrzeit').textContent = std(x.arbeit); $('uhrtext').textContent = uhrText(x);
}
setInterval(uhrTickt, 5000);
function starte(job) {
  if (D.uhr) return toast(`Die Uhr läuft schon für ${D.set[D.uhr.job].name}.`);
  const d = iso(heute()), sperre = tagGesperrt(job, d);
  if (sperre) return toast(sperre);
  D.uhr = { job, datum: d, von: jetztMin(), pausen: [] }; fertig = null;
  if (sichern()) toast(`Gestartet um ${hm(D.uhr.von)}`);
  seite = 'start'; zeige(); scrollTo(0, 0);
}
function stoppe() {
  const u = D.uhr; if (!u) return;
  const x = uhrStand(), letzte = u.pausen.at(-1), fest = u.pausen.filter(p => p[1] !== null), pause = summe(fest, p => p[1] - p[0]);
  const bis = x.inPause ? letzte[0] : x.ende;   // in der Pause gestoppt: Ende = Pausenanfang
  // Über Mitternacht gelaufen: nach dem echten Ende fragen
  if (tag(u.datum) < heute()) return oeffne(u.job, null, { datum: u.datum, von: hm(u.von), bis: x.inPause ? hm(bis) : '', pause, ausUhr: true });
  const min = bis - u.von - pause;
  D.uhr = null;
  if (min < 1) { sichern(); zeige(); return toast('Unter einer Minute, nichts gespeichert.', () => { D.uhr = u; sichern(); zeige(); }); }
  const e = { id: neuId(), job: u.job, art: 'arbeit', datum: u.datum, min, von: hm(u.von), bis: hm(bis), pause };
  if (u.job === 'b') e.lohn = D.set.b.lohn;
  D.eintraege.push(e); fertig = e.id; monat = u.datum.slice(0, 7); seite = 'start';
  sichern(); zeige(); scrollTo(0, 0);
}
function uhrSheet() {
  $('sheet').hidden = false;
  $('sheet').innerHTML = `<form id="uhrF" class="${D.uhr.job}" role="dialog" aria-modal="true" aria-label="Laufende Uhr ändern" novalidate><div class="titel"><b>Laufende Uhr</b><button type="button" data-a="zu">Abbrechen</button></div>
    <label for="uVon">Angefangen um<input id="uVon" type="time" value="${hm(D.uhr.von)}"></label>
    <p class="fehler" id="uFehler" role="alert"></p><button class="haupt">Speichern</button><button type="button" class="neben rot" data-a="uhr-weg">Uhr verwerfen</button></form>`;
}
function speichereUhr() {
  const t = $('uVon').value, m = t ? minuten(t) : NaN, erste = D.uhr.pausen[0];
  if (!(m >= 0) || m > jetztMin()) { $('uFehler').textContent = 'Der Anfang kann nicht in der Zukunft liegen.'; return; }
  if (erste && m > erste[0]) { $('uFehler').textContent = `Deine Pause fing schon um ${hm(erste[0])} an.`; return; }
  D.uhr.von = m; schliesse(); sichern(); zeige();
}

// ----- Kalender -----
const planReihe = (x, y) => (x.datum + x.von < y.datum + y.von ? -1 : 1);
const planZeile = p => `<button class="zeile ${p.job}" data-a="plan-aendern" data-id="${esc(p.id)}"><span>${wann(tag(p.datum))}<small>${esc(D.set[p.job].name)}, geplant</small></span><b>${esc(p.von)}–${esc(p.bis)}</b><em>Ändern</em></button>`;
let P = null;   // Schicht, die gerade geplant wird
const planVorgabe = job => ({ ...VORGABE[job], ...D.planZuletzt[job] });
function planSheet() {
  const n = P.tage.length;
  $('sheet').hidden = false;
  $('sheet').innerHTML = `<form id="planF" class="${P.job}" role="dialog" aria-modal="true" aria-label="Schicht planen" novalidate><div class="titel"><b>${n === 1 ? lang(tag(P.tage[0])) : n + ' Tage planen'}</b><button type="button" data-a="zu">Abbrechen</button></div>
    ${P.id ? '' : `<div class="chips">${['a', 'b'].map(j => `<button type="button" data-a="planjob" data-j="${j}" aria-pressed="${P.job === j}">${esc(D.set[j].name)}</button>`).join('')}</div>`}
    <div class="zwei"><label for="pVon">Von<input id="pVon" type="time" value="${esc(P.von)}"></label><label for="pBis">Bis<input id="pBis" type="time" value="${esc(P.bis)}"></label></div>
    ${D.stempel[P.job] ? '' : `<label for="pPause">Pause in Minuten<input id="pPause" inputmode="numeric" value="${esc(P.pause)}"></label>`}
    <p class="fehler" id="pFehler" role="alert"></p><button class="haupt">${n === 1 ? 'Speichern' : n + ' Schichten speichern'}</button>
    ${P.id ? '<button type="button" class="neben rot" data-a="plan-weg">Schicht löschen</button>' : ''}</form>`;
}
function speicherePlan() {
  const von = $('pVon').value, bis = $('pBis').value, pause = $('pPause') ? Number($('pPause').value || 0) : 0, fehler = t => { $('pFehler').textContent = t; };
  if (!von || !bis || minuten(bis) <= minuten(von)) return fehler('Das Ende muss nach dem Anfang liegen.');
  if (!(Number.isInteger(pause) && pause >= 0 && pause < minuten(bis) - minuten(von))) return fehler('Prüf die Pause.');
  const alt = D.plan.filter(p => p.job === P.job && P.tage.includes(p.datum)), n = P.tage.length;
  // Pro Job und Tag gibt es eine geplante Schicht, neue Zeiten ersetzen die alten
  D.plan = D.plan.filter(p => !alt.includes(p)).concat(P.tage.map(datum => ({ id: alt.find(p => p.datum === datum)?.id || neuId(), job: P.job, datum, von, bis, pause })));
  D.planZuletzt[P.job] = { von, bis, pause }; D.planZuletzt.job = P.job;
  wahlTage.clear(); schliesse();
  if (sichern()) toast(n === 1 ? 'Schicht gespeichert' : `${n} Schichten gespeichert`);
  zeige();
}
function planWeg(id) {
  const p = D.plan.find(x => x.id === id), alt = D.plan; if (!p) return;
  D.plan = alt.filter(x => x !== p); sichern(); zeige();
  toast('Schicht gelöscht', () => { D.plan = alt; sichern(); zeige(); });
}
// ----- Stundenzettel als PDF, entsteht direkt auf dem Gerät -----
function zettelSheet(job) {
  const jetzt = iso(heute()).slice(0, 7), s = D.set.a, ms = [...new Set([...eintraege(job).map(e => e.datum.slice(0, 7)), ...(job === 'a' && s.vorMin && s.vorBis ? [s.vorBis.slice(0, 7)] : [])])].filter(m => m <= jetzt).sort().reverse();
  $('sheet').hidden = false;
  $('sheet').innerHTML = `<form class="${job}" role="dialog" aria-modal="true" aria-label="Stundenzettel" novalidate><div class="titel"><b>Stundenzettel</b><button type="button" data-a="zu">Schließen</button></div>
    <p class="leise">Nur ${esc(D.set[job].name)}, mit Stunden und Überstunden, ohne dein Gehalt.</p>
    <label for="zName">Dein Name auf dem Zettel<input id="zName" value="${esc(D.name)}" maxlength="60" autocomplete="name"></label>
    <div class="lab">Welcher Monat?</div>${ms.length ? ms.map(m => `<button type="button" class="neben" data-a="zettel-pdf" data-j="${job}" data-m="${m}">${monatName(m)}</button>`).join('') : '<p class="leise">Noch keine Einträge.</p>'}</form>`;
}
function zettelDaten(job, m) {
  // Mit Stempeluhr minutengenau (8:43). Ohne: 4,5 statt 4:30, Überstunden auf halbe Stunden gerundet
  const genau = D.stempel[job], zeigt = genau ? std : dez, halb = min => genau ? Math.round(min) : Math.round(min / 30) * 30;
  const s = D.set.a, letzter = tag(monatPlus(m, 1) + '-01') - 1, stand = Math.min(letzter, heute()), kurzJahr = n => fmt(n, { day: 'numeric', month: 'numeric', year: 'numeric' });
  const zeilen = imMonat(eintraege(job), m).sort((x, y) => (x.datum + (x.von || '') < y.datum + (y.von || '') ? -1 : 1)).map(e => [fmt(tag(e.datum), { weekday: 'short', day: '2-digit', month: '2-digit' }), e.art === 'arbeit' ? `${e.von}–${e.bis}` : ARTEN[e.art], e.art === 'arbeit' ? `${e.pause || 0} Min.` : '', zeigt(e.min)]);
  const tage = new Set(imMonat(eintraege(job), m).map(e => e.datum)).size;
  if (job === 'a' && s.vorMin && s.vorBis?.startsWith(m)) zeilen.unshift([`bis ${kurz(tag(s.vorBis))}`, 'zusammengefasst', '', zeigt(s.vorMin)]);
  const min = job === 'a' ? monatA(m).min : monatB(m).min, extra = [];
  if (job === 'a') {
    // Vorher = Endstand vom letzten Zettel, damit die Zettel zusammenpassen
    const bis = tag(m + '-01') - 1, plus = halb(plusKonto(stand)), vorher = halb(plusKonto(bis)), weg = halb(summe(imMonat(D.auszahlungen, m), z => z.min));
    const neu = plus + weg - vorher, vz = (min, v = '+') => (min < 0 ? '– ' : v + ' ') + zeigt(Math.abs(min));
    if (plus >= 1 || (plus === 0 && vorher >= 1)) {
      if (vorher) extra.push([`Überstunden aus ${teileA(bis).alt.length ? 'Vormonaten' : mon(monatPlus(m, -1))}`, vz(vorher)], [`Neu im ${mon(m)}`, vz(neu)]);
      if (weg) extra.push(['Davon ausgezahlt', '– ' + zeigt(weg)]);
      extra.push([`Überstunden insgesamt, Stand ${kurzJahr(stand)}`, zeigt(plus), true]);
    }
  }
  else {
    const x = monatB(m), vorher = halb(minAusCt(x.vorher)), offenMin = halb(minAusCt(x.guthaben));
    const raus = min + vorher - offenMin;   // so geht die Rechnung auf dem Zettel immer genau auf
    if (vorher || offenMin) {
      if (vorher) extra.push([`Überstunden aus ${fmt(tag(monatPlus(m, -1) + '-01'), { month: 'long' })}`, '+ ' + zeigt(vorher)]);
      extra.push([`Auszahlung diesen Monat, Grenze ${glatt(x.grenze)} €`, '– ' + zeigt(raus)], ['Überstunden, noch offen', zeigt(offenMin), true]);
    }
  }
  return { titel: `Stundenzettel ${monatName(m)}`, kopf: [['Name', D.name], ['Betrieb', D.set[job].name], ...(letzter > heute() ? [['Stand', kurzJahr(heute())]] : [])], zeilen, summe: [`Gesamt${!zeilen.length || (job === 'a' && s.vorMin && s.vorBis?.startsWith(m)) ? '' : tage === 1 ? ', 1 Tag' : `, ${tage} Tage`}`, zeigt(min)], extra };
}
// Breiten der PDF-Standardschrift Helvetica für die Zeichen 32 bis 126 (Tausendstel der Schriftgröße)
const BREITE = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
function pdf(z) {
  const L = 57, R = 538, seiten = []; let c, y;
  const wert = ch => ({ '–': 0x96, '−': 0x96, '€': 0x80, '„': 0x84, '“': 0x93, '’': 0x92 }[ch] ?? (ch.charCodeAt(0) < 256 && ch.length === 1 ? ch.charCodeAt(0) : 63));
  const breit = (t, g, fett) => summe([...t], ch => ch === ':' && fett ? 333 : BREITE[ch.charCodeAt(0) - 32] ?? 556) * g / 1000;
  const text = (x, t, g = 11, fett = false, grau = 0) => { c.push(`BT /${fett ? 'F2' : 'F1'} ${g} Tf ${grau} g ${x.toFixed(2)} ${y.toFixed(2)} Td (${[...String(t)].map(ch => { const n = wert(ch); return n === 40 || n === 41 || n === 92 ? '\\' + String.fromCharCode(n) : n < 32 ? ' ' : String.fromCharCode(n); }).join('')}) Tj ET`); };
  const rechts = (x, t, g = 11, fett = false, grau = 0) => text(x - breit(String(t), g, fett), t, g, fett, grau);
  const linie = (x1, x2, dick, grau) => c.push(`${grau} G ${dick} w ${x1} ${y.toFixed(2)} m ${x2} ${y.toFixed(2)} l S`);
  const SP = [L, 170, 400];   // Spalten: Tag, Zeit, Pause (rechtsbündig), Stunden stehen ganz rechts
  const tabellenkopf = () => { text(SP[0], 'Tag', 10, false, .4); text(SP[1], 'Zeit', 10, false, .4); rechts(SP[2], 'Pause', 10, false, .4); rechts(R, 'Stunden', 10, false, .4); y -= 7; linie(L, R, 1.2, 0); y -= 17; };
  const neueSeite = () => { c = []; seiten.push(c); y = 775; };
  neueSeite(); text(L, z.titel, 22, true); y -= 32;
  for (const [k, v] of z.kopf) { text(L, k, 11, false, .4); text(L + 55, v || '______________________', 11); y -= 17; }
  y -= 22; tabellenkopf();
  for (const [t, zeit, pause, st] of z.zeilen) {
    if (y < 75) { neueSeite(); tabellenkopf(); }
    text(SP[0], t); text(SP[1], zeit); rechts(SP[2], pause); rechts(R, st); y -= 7; linie(L, R, .4, .8); y -= 15;
  }
  if (y < 190 + z.extra.length * 20) neueSeite();   // Summe und Unterschriften bleiben zusammen
  y += 8; linie(L, R, 1.2, 0); y -= 21; text(L, z.summe[0], 14, true); rechts(R, z.summe[1], 14, true); y -= 24;
  for (const [t, v, fett] of z.extra) { if (fett) { y += 13; linie(L, R, .4, .5); y -= 17; } text(L, t, fett ? 13 : 11, !!fett); rechts(R, v, fett ? 13 : 11, !!fett); y -= 20; }
  y -= 62; linie(L, 277, .8, 0); linie(318, R, .8, 0); y -= 13; text(L, 'Datum, Unterschrift Mitarbeiter', 9, false, .4); text(318, 'Datum, Unterschrift Betrieb', 9, false, .4);
  if (seiten.length > 1) seiten.forEach((x, i) => { c = x; y = 35; rechts(R, `Seite ${i + 1} von ${seiten.length}`, 9, false, .4); });

  // PDF-Datei zusammensetzen
  const n = seiten.length, obj = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${seiten.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`,
    ...['Helvetica', 'Helvetica-Bold'].map(f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)];
  seiten.forEach((x, i) => { const t = x.join('\n'); obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${t.length} >>\nstream\n${t}\nendstream`); });
  let datei = '%PDF-1.4\n'; const pos = [];
  obj.forEach((o, i) => { pos.push(datei.length); datei += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const start = datei.length;
  datei += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Uint8Array.from(datei, ch => ch.charCodeAt(0));
}
function zettelTeilen(job, m) {
  D.name = $('zName').value.trim(); sichern();
  const teil = D.set[job].name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'job';
  gibDatei(`stundenzettel-${teil}-${m}.pdf`, pdf(zettelDaten(job, m)), 'application/pdf');
}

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
  const n = x => std(x), z = [['Job', 'Datum', 'Art', 'Von', 'Bis', 'Pause (Min.)', 'Stunden', 'Dezimal']];
  // Namen, die wie eine Formel anfangen, für Excel entschärfen
  const name = j => (/^[=+\-@]/.test(D.set[j].name) ? "'" : '') + D.set[j].name.replace(/[;"\n]/g, ' ');
  for (const j of ['a', 'b']) {
    for (const e of imMonat(eintraege(j), m)) z.push([name(j), fmt(tag(e.datum), { day: '2-digit', month: '2-digit', year: 'numeric' }), ARTEN[e.art], e.von || '', e.bis || '', e.pause ?? '', n(e.min), dez(e.min)]);
    if (j === 'a' && D.set.a.vorMin && D.set.a.vorBis?.startsWith(m)) z.push([name(j), 'bis ' + kurz(tag(D.set.a.vorBis)), 'Startwert', '', '', '', n(D.set.a.vorMin), dez(D.set.a.vorMin)]);
    const ges = j === 'a' ? monatA(m).min : monatB(m).min;
    z.push([name(j), 'Summe', '', '', '', '', n(ges), dez(ges)]);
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
  d.plan = [2, 4, 7].map((k, i) => ({ id: neuId(), job: i === 1 ? 'b' : 'a', datum: iso(h + k), von: '09:00', bis: '17:00', pause: 30 }));
  d.beispiel = true; D = d; seite = 'start'; sichern(); zeige();
}
function speichereEinst() {
  const v = id => $(id).value.trim(), fehler = t => { $('einstFehler').textContent = t; };
  const soll = zahlAus(v('aSoll')), gehalt = zahlAus(v('aGehalt')), lohn = zahlAus(v('bLohn')), vor = v('aVor') ? minAus(v('aVor')) : 0;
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
    a: { name: v('aName'), soll, gehalt: Math.round(gehalt * 100), start: v('aStart'), ende: v('aEnde'), vorMin: vor, vorBis: vor ? v('aVorBis') : '' },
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
    <div class="zwei"><label for="sStd">Stunden<input id="sStd" inputmode="decimal" value="${dez(s.vorMin)}"></label><label for="sBis">gezählt bis<input id="sBis" type="date" min="${s.start}" max="${iso(heute())}" value="${s.vorBis}"></label></div>
    <p class="fehler" id="sFehler" role="alert"></p><button class="haupt">Speichern</button><button type="button" class="neben rot" data-a="startwert-weg">Startwert löschen</button></form>`;
}
function speichereStartwert() {
  const min = minAus($('sStd').value), bis = $('sBis').value, s = D.set.a, fehler = t => { $('sFehler').textContent = t; };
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
  seite(d) { seite = d.s; offen = null; wahlTage.clear(); if (d.s === 'k') kalMonat = iso(heute()).slice(0, 7); zeige(); scrollTo(0, 0); },
  zahnrad() { zurueckZu = seite; seite = 'einst'; punkt = null; zeige(); scrollTo(0, 0); },
  punkt(d) { punkt = d.u; zeige(); scrollTo(0, 0); },
  zurueck() { if (punkt) punkt = null; else { seite = zurueckZu; offen = null; } zeige(); scrollTo(0, 0); },
  ansicht(d) { ansicht = d.w; offen = null; zeige(); },
  monat(d) { monat = monatPlus(monat, +d.k); zeige(); },
  neu(d) { oeffne(d.j, null, d.d ? { datum: d.d } : undefined); },
  start(d) { starte(d.j); },
  stopp: stoppe,
  pause() {
    const l = D.uhr.pausen.at(-1);
    if (l && l[1] === null) { l[1] = Math.max(l[0], jetztMin()); if (l[1] === l[0]) D.uhr.pausen.pop(); } else D.uhr.pausen.push([Math.max(D.uhr.von, jetztMin()), null]);
    sichern(); zeige();
  },
  passt() { fertig = null; zeige(); },
  'uhr-aendern': uhrSheet,
  'uhr-weg'() { const u = D.uhr; D.uhr = null; schliesse(); sichern(); zeige(); toast('Uhr verworfen', () => { if (!D.uhr) { D.uhr = u; sichern(); zeige(); } }); },
  stempelwahl(d) {
    if (D.uhr?.job === d.j) return toast('Stopp zuerst die laufende Uhr.');
    D.stempel[d.j] = !D.stempel[d.j]; sichern(); zeige();
  },
  kalmonat(d) { kalMonat = monatPlus(kalMonat, +d.k); zeige(); },
  tagwahl(d) {
    const n = tag(d.d), h = heute();
    if (wahlTage.has(d.d)) wahlTage.delete(d.d);
    else { if (n < h) wahlTage.clear(); else [...wahlTage].forEach(x => { if (tag(x) < h) wahlTage.delete(x); }); wahlTage.add(d.d); }
    zeige();
  },
  'alle-plaene'() { allePlaene = !allePlaene; zeige(); },
  abwahl() { wahlTage.clear(); zeige(); },
  planen() { const job = D.planZuletzt.job || 'a'; P = { job, tage: [...wahlTage].sort(), ...planVorgabe(job) }; planSheet(); },
  planjob(d) { P = { ...P, job: d.j, ...planVorgabe(d.j) }; planSheet(); },
  'plan-aendern'(d) { const p = D.plan.find(x => x.id === d.id); P = { ...p, tage: [p.datum] }; planSheet(); },
  'plan-weg'() { const id = P.id; schliesse(); planWeg(id); },
  'plan-nein'(d) { planWeg(d.id); },
  'plan-zeiten'(d) { const p = D.plan.find(x => x.id === d.id); oeffne(p.job, null, { datum: p.datum }); },
  'plan-ja'(d) {
    const p = D.plan.find(x => x.id === d.id), sperre = tagGesperrt(p.job, p.datum); if (sperre) return toast(sperre);
    const min = minuten(p.bis) - minuten(p.von) - p.pause, e = { id: neuId(), job: p.job, art: 'arbeit', datum: p.datum, min, von: p.von, bis: p.bis, pause: p.pause };
    if (p.job === 'b') e.lohn = D.set.b.lohn;
    D.eintraege.push(e); sichern(); zeige(); toast(`${std(min)} Std. eingetragen`, () => { D.eintraege = D.eintraege.filter(x => x !== e); sichern(); zeige(); });
  },
  zettel(d) { zettelSheet(d.j); },
  'zettel-pdf'(d) { zettelTeilen(d.j, d.m); },
  aendern(d) { oeffne(null, D.eintraege.find(e => e.id === d.id)); },
  setz(d) { F[d.f] = d.f === 'pause' ? +d.w : d.w; zeigeSheet(); },
  zu: schliesse,
  weg() { const id = F.id; schliesse(); entferne('eintraege', id); },
  auszahlen() {
    const min = plusKonto();
    $('sheet').hidden = false;
    $('sheet').innerHTML = `<form id="ausz" class="a" novalidate><div class="titel"><b>Ausgezahlte Plusstunden</b><button type="button" data-a="zu">Abbrechen</button></div><label for="zStd">Stunden<input id="zStd" inputmode="decimal" value="${dez(min)}"></label><p class="fehler" id="zFehler" role="alert"></p><button class="haupt">Vom Plus abziehen</button></form>`;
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
document.addEventListener('toggle', ev => {
  if (ev.target.isConnected && ev.target.matches?.('.teile') && ev.target.open !== D.teileAuf) { D.teileAuf = ev.target.open; sichern(); }
  if (ev.target.open && ev.target.dataset?.k) offen = ev.target.dataset.k; }, true);
document.addEventListener('input', ev => {
  const feld = { fDatum: 'datum', fVon: 'von', fBis: 'bis', fStd: 'std' }[ev.target.id];
  if (feld && F) { F[feld] = ev.target.value; rechne(); }
  if (ev.target.id === 'fPause' && F) {
    F.pause = /^\d+$/.test(ev.target.value.trim()) ? +ev.target.value : ev.target.value.trim() ? NaN : 0;
    document.querySelectorAll('#eintrag [data-f=pause]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.w === F.pause)));
    rechne();
  }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'eintrag') speichereEintrag();
  if (ev.target.id === 'einst') speichereEinst();
  if (ev.target.id === 'uhrF') speichereUhr();
  if (ev.target.id === 'planF') speicherePlan();
  if (ev.target.id === 'startF') speichereStartwert();
  if (ev.target.id === 'pwNeu') backupMachen();
  if (ev.target.id === 'pwAuf') backupOeffnen();
  if (ev.target.id === 'ausz') {
    const min = minAus($('zStd').value);
    if (!(min > 0 && min <= plusKonto() + 1)) { $('zFehler').textContent = `Möglich sind bis zu ${std(plusKonto())} Std.`; return; }
    D.auszahlungen.push({ id: neuId(), datum: iso(heute()), min, ct: Math.round(min / 60 * satzA()) });
    schliesse(); sichern(); zeige();
  }
});
// Bleibt die App über Mitternacht offen, stimmt danach das Datum wieder
let letzterTag = heute();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (heute() !== letzterTag) { letzterTag = heute(); monat = iso(letzterTag).slice(0, 7); fertig = null; }
  // Karten oben hängen von der Uhrzeit ab, darum beim Zurückkommen neu zeichnen
  if ($('sheet').hidden && seite !== 'einst') zeige();
});

zeige();
if (window.self === window.top && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
