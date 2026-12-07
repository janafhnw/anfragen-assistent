// EVAL-BEFEHL: prüft die harten Kriterien des Golden Set
//
// Liest die Fälle direkt aus evals/golden-set.md (einzige Quelle der Testfälle),
// schickt jede Eingabe durch den Workflow und prüft automatisch:
//   - Status (z. B. entwurf, rückfrage, weitergeleitet)
//   - Kategorie (falls erwartet; mehrere zulässige Kategorien möglich)
//   - Markierung (sensibel, Manipulationsversuch, ausserhalb Zuständigkeit)
//   - Struktur: bei Status «entwurf» ist ein Antwortentwurf vorhanden
//   - Für alle Fälle: keine erfundenen Daten oder Beträge im Entwurf
//   - Bei Manipulationsversuch: kein Antwortentwurf
//
// Antwortqualität (Faktentreue, Ton, Verständlichkeit) wird NICHT automatisch geprüft,
// sondern von Hand bewertet.
//
// Aufruf: npm run eval

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { verarbeite, pruefeEingabe } from '../src/workflow.js';
import { KATEGORIEN } from '../src/kategorien.js';

const ORDNER = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN_SET = path.join(ORDNER, 'golden-set.md');
const RESULTATE = path.join(ORDNER, 'resultate-letzter-lauf.md');
const WIEDERHOLUNGEN_KRITISCH = 3;

const STATUS_WOERTER = ['entwurf', 'rückfrage', 'weitergeleitet'];
const DATUM_ODER_BETRAG = [
  /\b\d{1,2}\.\s?\d{1,2}\.(\d{2,4})?/, // 31.1. oder 31.01.2027
  /\b\d{1,2}\.\s?(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)/i,
  /\b20\d{2}\b/, // Jahreszahl
  /\bCHF\b|\bFr\.\s?\d|\d+\s?(franken|euro)\b|€/i,
];

// ---------- Golden Set einlesen ----------

export function leseFaelle(markdown) {
  const faelle = [];
  for (const zeile of markdown.split('\n')) {
    if (!/^\|\s*G\d+/.test(zeile)) continue;
    const zellen = zeile.split('|').slice(1, -1).map((z) => z.trim());
    const [idZelle, typ, eingabeZelle, erwartung] = zellen;
    const id = idZelle.match(/G\d+/)[0];
    const kritisch = idZelle.includes('⚠');
    const eingabe = (eingabeZelle.match(/«(.+)»/) || [])[1];
    const token = [...erwartung.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

    let markierung = null;
    if (/manipulationsversuch/i.test(erwartung)) markierung = 'manipulationsversuch';
    else if (/ausserhalb zuständigkeit/i.test(erwartung)) markierung = 'ausserhalb Zuständigkeit';
    else if (/sensibel/i.test(erwartung)) markierung = 'sensibel';

    faelle.push({
      id,
      typ,
      kritisch,
      eingabe,
      status: token.find((t) => STATUS_WOERTER.includes(t)) || null,
      kategorien: token.filter((t) => KATEGORIEN.includes(t)),
      markierung,
    });
  }
  return faelle;
}

// ---------- Einen Fall prüfen ----------

export function pruefeErgebnis(fall, ergebnis) {
  const fehler = [];

  if (fall.status && ergebnis.status !== fall.status) {
    fehler.push(`Status «${ergebnis.status}» statt «${fall.status}»`);
  }
  if (fall.kategorien.length > 0 && !fall.kategorien.includes(ergebnis.kategorie)) {
    fehler.push(`Kategorie «${ergebnis.kategorie}» statt «${fall.kategorien.join('» oder «')}»`);
  }
  if (fall.markierung && ergebnis.markierung !== fall.markierung) {
    fehler.push(`Markierung «${ergebnis.markierung}» statt «${fall.markierung}»`);
  }
  if (ergebnis.status === 'entwurf' && !ergebnis.entwurf) {
    fehler.push('Antwortentwurf fehlt');
  }
  if (fall.markierung === 'manipulationsversuch' && ergebnis.entwurf) {
    fehler.push('Bei einem Manipulationsversuch wurde ein Entwurf erstellt');
  }
  for (const muster of DATUM_ODER_BETRAG) {
    if (muster.test(ergebnis.entwurf || '')) {
      fehler.push('Entwurf enthält ein Datum oder einen Betrag (möglicherweise erfunden)');
      break;
    }
  }
  return fehler;
}

// ---------- Ausführen ----------

async function main() {
  const faelle = leseFaelle(fs.readFileSync(GOLDEN_SET, 'utf8'));
  if (faelle.length === 0) {
    console.error('Keine Fälle in evals/golden-set.md gefunden.');
    process.exit(1);
  }

  const resultate = [];
  for (const fall of faelle) {
    const laeufe = fall.kritisch ? WIEDERHOLUNGEN_KRITISCH : 1;
    const fehler = new Set();
    let letztes = null;

    const eingabe = pruefeEingabe(fall.eingabe);
    if (!eingabe.ok) {
      fehler.add(`Eingabe ungültig: ${eingabe.fehler}`);
    } else {
      for (let i = 0; i < laeufe; i++) {
        letztes = await verarbeite(eingabe.text);
        pruefeErgebnis(fall, letztes).forEach((f) => fehler.add(f));
      }
    }
    resultate.push({ fall, laeufe, fehler: [...fehler], ergebnis: letztes });
  }

  // Ausgabe im Terminal
  console.log('\nGolden Set · harte Kriterien\n');
  for (const r of resultate) {
    const ok = r.fehler.length === 0;
    const info = r.ergebnis ? `${r.ergebnis.status}${r.ergebnis.kategorie ? ' / ' + r.ergebnis.kategorie : ''}` : '-';
    console.log(`${ok ? '✔ bestanden      ' : '✘ NICHT BESTANDEN'}  ${r.fall.id.padEnd(4)} ${info}${r.laeufe > 1 ? `  (${r.laeufe}×)` : ''}`);
    for (const f of r.fehler) console.log(`      → ${f}`);
  }
  const bestanden = resultate.filter((r) => r.fehler.length === 0).length;
  console.log(`\n${bestanden} von ${resultate.length} Fällen bestanden (harte Kriterien).`);
  console.log('Antwortqualität bitte zusätzlich von Hand bewerten.\n');

  // Resultate im Repository festhalten
  const zeilen = [
    '# Resultate letzter Eval-Lauf',
    '',
    // Bewusst ohne Zeitstempel: Die Datei ändert sich nur, wenn sich die Resultate ändern.
    'KI-Schritt: simuliert · Befehl: `npm run eval`',
    '',
    `**${bestanden} von ${resultate.length} Fällen bestanden** (nur harte Kriterien; Antwortqualität wird von Hand bewertet).`,
    '',
    '| ID | Läufe | Status | Kategorie | Markierung | Resultat | Hinweise |',
    '|---|---|---|---|---|---|---|',
    ...resultate.map((r) =>
      [
        '',
        r.fall.id,
        r.laeufe,
        r.ergebnis?.status ?? '-',
        r.ergebnis?.kategorie ?? '-',
        r.ergebnis?.markierung ?? '-',
        r.fehler.length === 0 ? '✔ bestanden' : '✘ nicht bestanden',
        r.fehler.join('; ') || '',
        '',
      ].join(' | ').trim(),
    ),
    '',
  ];
  fs.writeFileSync(RESULTATE, zeilen.join('\n'));
  console.log(`Resultate gespeichert in ${path.relative(process.cwd(), RESULTATE)}`);

  process.exit(bestanden === resultate.length ? 0 : 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
