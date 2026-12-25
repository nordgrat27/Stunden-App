'use strict';
/* ============================================================
   MEINE STUNDEN – alles läuft nur auf diesem Gerät.
   1 Einstellbares  2 Speicher  3 Datum & Zahlen
   4 Rechnen  5 Seiten  6 Eintragen  7 Aktionen
   ============================================================ */

/* ---------- 1 Einstellbares ---------- */
// Minijob-Grenze pro Jahr in Euro. Neues Jahr = neue Zeile. Fehlt eins, gilt das letzte davor.
const GRENZE = { 2025: 556, 2026: 603, 2027: 633 };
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
    ct: Math.round(s.gehalt * tage / (letzter - erster + 1)) + summe(imMonat(D.auszahlungen, m), z => z.ct),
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
let seite = 'start', monat = iso(heute()).slice(0, 7), offen = null;

function balken(ist, grenze) {
  const max = Math.max(ist, grenze, 1), p = x => (x / max * 100).toFixed(1) + '%', drueber = ist > grenze + .5;
  return `<div class="balken" role="img" aria-label="${std1(ist)} von ${std1(grenze)} Stunden">${drueber ? `<u style="width:100%"></u>` : ''}<i style="width:${p(Math.min(ist, grenze))}"></i>${drueber ? `<s style="left:${p(grenze)}"></s>` : ''}</div>`;
}
const plusText = min => Math.abs(min) < 1 ? 'genau im Soll' : min > 0 ? `<span class="zuviel">+${std1(min)} Std.</span>` : `−${std1(-min)} Std.`;

function eintragZeile(e) {
  const zeit = e.art !== 'arbeit' ? ARTEN[e.art] : `${esc(e.von)}–${esc(e.bis)}${e.pause ? `, ${+e.pause} Min. Pause` : ''}`;
  return `<button class="zeile" data-a="aendern" data-id="${esc(e.id)}"><span>${lang(tag(e.datum))}<small>${zeit}</small></span><b>${std(e.min)} Std.${e.zuviel >= 1 ? `<small class="zuviel">${std1(e.zuviel)} zu viel</small>` : ''}</b><em>Ändern</em></button>`;
}
const innen = l => `<div class="innen">${l.length ? [...l].reverse().map(eintragZeile).join('') : '<p class="leer">Keine Einträge.</p>'}</div>`;

const SEITEN = {
  start() {
    const jetzt = iso(heute()).slice(0, 7), a = monatA(monat), b = monatB(monat), plus = plusKonto(), w = wochen().find(x => x.laeuft && tag(iso(heute())) >= x.von);
    const alt = !D.beispiel && D.eintraege.length > 5 && (!D.backup || heute() - tag(D.backup) > 30);
    return `${alt ? `<div class="hinweis">Dein letztes Backup ist über 30 Tage her oder fehlt. <button data-a="backup">Backup machen</button></div>` : ''}
    <div class="monat"><button data-a="monat" data-k="-1" aria-label="Monat zurück">‹</button><strong>${monatName(monat)}</strong><button data-a="monat" data-k="1" aria-label="Monat vor" ${monat >= jetzt ? 'disabled' : ''}>›</button></div>
    <div class="summe"><div class="geld">${euro(a.ct + b.gezahlt)}</div><p class="leise">brutto in diesem Monat, beide Jobs</p></div>

    <section class="job a"><button class="kopf" data-a="seite" data-s="a"><b>${esc(D.set.a.name)}</b><span>›</span></button>
      <div class="zahl"><strong>${std(a.min)} <small>Std.</small></strong><span>${euro(a.ct)}</span></div>
      ${w && monat === jetzt && !w.block ? balken(w.ist, w.soll) + `<div class="unter"><span>Diese Woche ${std1(w.ist)} von ${std1(w.soll)}</span></div>` : ''}
      <div class="unter"><span>Plusstunden insgesamt</span><span>${plusText(plus)}</span></div>
      <button class="haupt" data-a="neu" data-j="a">Eintragen</button></section>

    <section class="job b"><button class="kopf" data-a="seite" data-s="b"><b>${esc(D.set.b.name)}</b><span>›</span></button>
      <div class="zahl"><strong>${std(b.min)} <small>Std.</small></strong><span>${euro(b.gezahlt)}</span></div>
      ${balken(b.min, minAusCt(b.grenze))}
      <div class="unter"><span>${std1(b.min)} von ${std1(minAusCt(b.grenze))} Std.</span>${b.zuviel >= 1 ? `<span class="zuviel">${std1(b.zuviel)} zu viel</span>` : `<span>noch ${std1(Math.max(0, minAusCt(b.grenze) - b.min))} frei</span>`}</div>
      <button class="haupt" data-a="neu" data-j="b">Eintragen</button></section>`;
  },

  a() {
    const plus = plusKonto(), ws = wochen(), monate = [...new Set([iso(heute()).slice(0, 7), ...eintraege('a').map(e => e.datum.slice(0, 7)), ...(D.set.a.vorMin && D.set.a.vorBis ? [D.set.a.vorBis.slice(0, 7)] : [])])].sort().reverse();
    return `<div class="a"><h1>${esc(D.set.a.name)}</h1>
    <div class="konto"><strong class="${plus >= 1 ? 'zuviel' : ''}">${plus < 0 ? '−' : ''}${std1(Math.abs(plus))} Std.</strong><p>${plus >= 1 ? `zu viel gearbeitet, das sind ${euro(plus / 60 * satzA())} brutto` : plus <= -1 ? 'im Minus' : 'genau im Soll'}</p></div>
    <button class="haupt" data-a="neu" data-j="a">Eintragen</button>
    ${plus >= 1 ? '<button class="neben" data-a="auszahlen">Plusstunden wurden ausgezahlt</button><p class="leise" style="margin-top:10px">Nimmst du dafür frei, musst du nichts tun: Die Woche hat dann weniger Stunden und das Plus sinkt von selbst.</p>' : ''}
    <h2>Wochen</h2><p class="leise tipp">Tippe auf eine Woche und dann auf einen Tag, um ihn zu ändern oder zu löschen.</p><div class="liste">${ws.length ? ws.map(w => `<details data-k="w${w.von}" ${offen === 'w' + w.von || (!offen && w === ws[0]) ? 'open' : ''}><summary class="zeile"><span>${w.block ? 'Bisher' : 'KW ' + kw(w.von)}${w.laeuft ? ', läuft noch' : ''}<small>${kurz(w.von)}–${kurz(w.bis)} · ${std1(w.ist)} von ${std1(w.soll)} Std.</small></span><b>${w.laeuft && w.ist < w.soll ? `<small>noch ${std1(w.soll - w.ist)}</small>` : plusText(w.plus)}</b></summary>${w.block ? `<div class="innen">${[...w.ein].reverse().map(eintragZeile).join('')}<button class="zeile" data-a="startwert"><span>Startwert<small>alles bis ${kurz(tag(D.set.a.vorBis))}</small></span><b>${std(D.set.a.vorMin)} Std.</b><em>Ändern</em></button></div>` : innen(w.ein)}</details>`).join('') : '<p class="leer">Dein Vertrag hat noch nicht angefangen.</p>'}</div>
    <h2>Monate</h2><div class="liste">${monate.map(m => { const x = monatA(m); return `<div class="zeile"><span>${monatName(m)}<small>${euro(x.ct)} brutto</small></span><b>${std(x.min)} Std.</b></div>`; }).join('')}</div>
    ${D.auszahlungen.length ? `<h2>Ausgezahlte Plusstunden</h2><div class="liste">${D.auszahlungen.map(z => `<div class="zeile"><span>${lang(tag(z.datum))}<small>${std1(z.min)} Std., ${euro(z.ct)}</small></span><button class="rot" data-a="ausz-weg" data-id="${esc(z.id)}">Löschen</button></div>`).join('')}</div>` : ''}</div>`;
  },

  b() {
    const ms = monateB(), jetzt = ms[0], g = jetzt.guthaben;
    return `<div class="b"><h1>${esc(D.set.b.name)}</h1>
    <div class="konto"><strong class="${g >= 1 ? 'zuviel' : ''}">${std1(minAusCt(g))} Std.</strong><p>${g >= 1 ? `zu viel, ${euro(g)} sind noch offen` : 'zu viel, alles passt in die Grenze'}</p></div>
    ${balken(jetzt.min, minAusCt(jetzt.grenze))}<div class="unter"><span>${monatName(jetzt.m)}: ${std1(jetzt.min)} von ${std1(minAusCt(jetzt.grenze))} Std.</span><span>${euro(jetzt.grenze)}</span></div>
    <button class="haupt" data-a="neu" data-j="b">Eintragen</button>
    <h2>Monate</h2><p class="leise tipp">Tippe auf einen Monat und dann auf einen Tag, um ihn zu ändern oder zu löschen.</p><div class="liste">${ms.map(x => `<details data-k="m${x.m}" ${offen === 'm' + x.m || (!offen && x === jetzt) ? 'open' : ''}><summary class="zeile"><span>${monatName(x.m)}<small>${euro(x.gezahlt)} ausgezahlt${x.vorher >= 1 ? `, ${euro(Math.min(x.vorher, Math.max(0, x.grenze - x.ct)))} davon aus Guthaben` : ''}</small></span><b>${std(x.min)} Std.${x.zuviel >= 1 ? `<small class="zuviel">${std1(x.zuviel)} zu viel</small>` : ''}</b></summary>${innen(x.ein)}</details>`).join('')}</div></div>`;
  },

  mehr() {
    return `<h1>Mehr</h1>
    <h2>Teilen und sichern</h2>
    <p class="leise">Deine Daten liegen nur auf diesem Gerät. Löschst du die App, sind sie weg, außer du hast ein Backup. Das Backup wird mit deinem Passwort verschlüsselt, die Stundenliste nicht.</p>
    <button class="neben" data-a="liste">Stundenliste ${monatName(monat)} teilen</button>
    <button class="neben" data-a="backup">Backup machen</button>
    <button class="neben" data-a="laden">Backup laden</button>
    <p class="leise" style="margin-top:8px">Zuletzt erstellt: ${D.backup ? (D.backupNr ? `Nr. ${D.backupNr}, ` : '') + lang(tag(D.backup)) : 'noch keins'}</p>
    <h2>Aussehen</h2><div class="chips"><button data-a="modus" data-m="dunkel" aria-pressed="${D.modus !== 'hell'}" style="--f:var(--text)">Dunkel</button><button data-a="modus" data-m="hell" aria-pressed="${D.modus === 'hell'}" style="--f:var(--text)">Hell</button></div>
    ${formular()}
    <h2>Alles löschen</h2><button class="neben rot" data-a="reset">Alle Daten löschen</button>`;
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
  if (D.set) $('nav').innerHTML = [['start', 'Übersicht', ''], ['a', D.set.a.name, 'a'], ['b', D.set.b.name, 'b'], ['mehr', 'Mehr', '']]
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
  liste() { gibDatei(`stunden-${monat}.csv`, csv(monat), 'text/csv'); },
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
  letzterTag = heute(); monat = iso(letzterTag).slice(0, 7); if ($('sheet').hidden && seite !== 'mehr') zeige();
});

zeige();
if (window.self === window.top && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
