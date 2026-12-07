// PERSISTENZ
//
// Einfache lokale JSON-Datei. Der Ordner data/ ist in .gitignore, damit keine Anfragen
// ins Repository gelangen.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Immer im Projektordner, egal aus welchem Ordner der Server gestartet wird.
const PROJEKT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATEI = process.env.ANFRAGEN_DATEI || path.join(PROJEKT, 'data', 'anfragen.json');

function lesen() {
  try {
    return JSON.parse(fs.readFileSync(DATEI, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

function schreiben(anfragen) {
  fs.mkdirSync(path.dirname(DATEI), { recursive: true });
  const tmp = DATEI + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(anfragen, null, 2));
  fs.renameSync(tmp, DATEI);
}

export function alle() {
  return lesen();
}

export function finde(id) {
  return lesen().find((a) => a.id === id) || null;
}

export function erstelle(daten) {
  const anfragen = lesen();
  const jetzt = new Date().toISOString();
  const anfrage = { id: crypto.randomUUID().slice(0, 8), erstellt: jetzt, geaendert: jetzt, version: 1, ...daten };
  anfragen.push(anfrage);
  schreiben(anfragen);
  return anfrage;
}

export function aktualisiere(id, aenderungen) {
  const anfragen = lesen();
  const index = anfragen.findIndex((a) => a.id === id);
  if (index === -1) return null;
  // Die Version zählt bei jeder Änderung hoch (für die Prüfung bei der Freigabe).
  const version = (anfragen[index].version || 0) + 1;
  anfragen[index] = { ...anfragen[index], ...aenderungen, geaendert: new Date().toISOString(), version };
  schreiben(anfragen);
  return anfragen[index];
}
