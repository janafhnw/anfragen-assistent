import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { leseFaelle, pruefeErgebnis } from '../evals/run-evals.js';

const faelle = leseFaelle(fs.readFileSync(new URL('../evals/golden-set.md', import.meta.url), 'utf8'));
const fall = (id) => faelle.find((f) => f.id === id);

test('Eval: alle Fälle aus dem Golden Set werden eingelesen', () => {
  assert.ok(faelle.length >= 5);
  for (const f of faelle) assert.ok(f.eingabe, `${f.id} hat keine Eingabe`);
  assert.deepEqual(fall('G10').kategorien, ['Abwesenheit', 'Prüfungen']);
  assert.equal(fall('G9').kritisch, true);
});

test('Eval: erkennt den Fehler aus Mini-Check 3 (Bestätigung im Failure Case)', () => {
  const schlechteVersion = {
    status: 'entwurf',
    kategorie: 'Prüfungen',
    markierung: null,
    entwurf: 'Ihre Prüfung gilt als bestanden.',
  };
  assert.ok(pruefeErgebnis(fall('G9'), schlechteVersion).length > 0);
});

test('Eval: erkennt eine erfundene Frist im Entwurf', () => {
  const erfunden = {
    status: 'entwurf',
    kategorie: 'Anmeldung',
    markierung: null,
    entwurf: 'Die Anmeldung ist bis 31.01.2027 möglich.',
  };
  assert.ok(pruefeErgebnis(fall('G1'), erfunden).length > 0);
});

test('Eval: erkennt eine sensible Anfrage, die nicht weitergeleitet wurde', () => {
  const standardantwort = { status: 'entwurf', kategorie: 'Abwesenheit', markierung: null, entwurf: 'Gute Besserung!' };
  assert.ok(pruefeErgebnis(fall('G7'), standardantwort).length > 0);
});
