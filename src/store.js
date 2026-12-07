// PERSISTENZ
//
// Einfache lokale JSON-Datei. Der Ordner data/ ist in .gitignore, damit keine Anfragen
// ins Repository gelangen.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATEI = process.env.ANFRAGEN_DATEI || path.join(process.cwd(), 'data', 'anfragen.json');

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
  const anfrage = { id: crypto.randomUUID().slice(0, 8), erstellt: jetzt, geaendert: jetzt, ...daten };
  anfragen.push(anfrage);
  schreiben(anfragen);
  return anfrage;
}

export function aktualisiere(id, aenderungen) {
  const anfragen = lesen();
  const index = anfragen.findIndex((a) => a.id === id);
  if (index === -1) return null;
  anfragen[index] = { ...anfragen[index], ...aenderungen, geaendert: new Date().toISOString() };
  schreiben(anfragen);
  return anfragen[index];
}
