// SERVER
//
// Kleiner Webserver ohne zusätzliche Pakete. Stellt die Oberfläche (public/index.html)
// und eine JSON-API für Studierende und die Studienadministration bereit.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as store from './store.js';
import {
  pruefeEingabe,
  verarbeite,
  entscheide,
  darfBearbeiten,
  mussNeuVerarbeitetWerden,
  ansichtFuerStudierende,
} from './workflow.js';
import { STATUS } from './kategorien.js';
import { log } from './log.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '127.0.0.1';
const MAX_BODY = 10 * 1024;
const HTML = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'index.html');

function sende(res, status, daten) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(daten));
}

function leseJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > MAX_BODY) {
        reject(Object.assign(new Error('Anfrage zu gross.'), { status: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(Object.assign(new Error('Ungültiges JSON.'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function pruefeName(name) {
  return typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 100;
}

// Führt Eingabe durch den Workflow und speichert das Ergebnis.
async function verarbeiteUndSpeichere(id, text, rueckfragen) {
  const start = Date.now();
  const ergebnis = await verarbeite(text, { rueckfragen });
  const neuerStand = {
    text,
    status: ergebnis.status,
    kategorie: ergebnis.kategorie,
    entwurf: ergebnis.entwurf,
    markierung: ergebnis.markierung,
    grund: ergebnis.grund,
    antwort: null,
    freigabeArt: null,
    rueckfragen: rueckfragen + (ergebnis.status === STATUS.RUECKFRAGE ? 1 : 0),
  };
  log({
    ereignis: 'verarbeitet',
    id,
    kategorie: ergebnis.kategorie,
    status: ergebnis.status,
    dauerMs: Date.now() - start,
    fehlertyp: ergebnis.fehlertyp,
  });
  return neuerStand;
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const teile = url.pathname.split('/').filter(Boolean); // z. B. ['api', 'anfragen', 'abc123']

  // Oberfläche
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(HTML).pipe(res);
  }

  // ----- Studierende -----

  // Eigene Anfragen ansehen
  if (req.method === 'GET' && url.pathname === '/api/anfragen') {
    const name = url.searchParams.get('name');
    if (!pruefeName(name)) return sende(res, 400, { fehler: 'Bitte einen Namen angeben.' });
    const eigene = store
      .alle()
      .filter((a) => a.name === name.trim())
      .map(ansichtFuerStudierende)
      .reverse();
    return sende(res, 200, eigene);
  }

  // Neue Anfrage stellen
  if (req.method === 'POST' && url.pathname === '/api/anfragen') {
    const { name, text } = await leseJson(req);
    if (!pruefeName(name)) return sende(res, 400, { fehler: 'Bitte einen Namen angeben.' });
    const eingabe = pruefeEingabe(text);
    if (!eingabe.ok) return sende(res, 400, { fehler: eingabe.fehler });

    const anfrage = store.erstelle({ name: name.trim(), text: eingabe.text, status: 'neu', rueckfragen: 0 });
    const stand = await verarbeiteUndSpeichere(anfrage.id, eingabe.text, 0);
    const gespeichert = store.aktualisiere(anfrage.id, stand);
    return sende(res, 201, ansichtFuerStudierende(gespeichert));
  }

  // Eigene Anfrage bearbeiten oder nach einer Rückfrage ergänzen
  if (req.method === 'PUT' && teile[0] === 'api' && teile[1] === 'anfragen' && teile.length === 3) {
    const anfrage = store.finde(teile[2]);
    if (!anfrage) return sende(res, 404, { fehler: 'Anfrage nicht gefunden.' });
    const { name, text } = await leseJson(req);
    // Ohne Login nur simuliert: Der Name muss passen (siehe docs/risks.md).
    if (!pruefeName(name) || anfrage.name !== name.trim()) {
      return sende(res, 403, { fehler: 'Sie können nur Ihre eigenen Anfragen bearbeiten.' });
    }
    if (!darfBearbeiten(anfrage)) {
      return sende(res, 409, { fehler: 'Diese Anfrage ist bereits beantwortet und kann nicht mehr bearbeitet werden.' });
    }
    const eingabe = pruefeEingabe(text);
    if (!eingabe.ok) return sende(res, 400, { fehler: eingabe.fehler });

    let aenderungen;
    if (mussNeuVerarbeitetWerden(anfrage)) {
      aenderungen = await verarbeiteUndSpeichere(anfrage.id, eingabe.text, anfrage.rueckfragen || 0);
    } else {
      // Bleibt bei einer Person, nur der Text wird aktualisiert.
      aenderungen = { text: eingabe.text };
      log({ ereignis: 'text geändert', id: anfrage.id, status: anfrage.status });
    }
    const gespeichert = store.aktualisiere(anfrage.id, aenderungen);
    return sende(res, 200, ansichtFuerStudierende(gespeichert));
  }

  // ----- Studienadministration -----

  if (req.method === 'GET' && url.pathname === '/api/admin/anfragen') {
    return sende(res, 200, store.alle().slice().reverse());
  }

  if (
    req.method === 'POST' &&
    teile[0] === 'api' &&
    teile[1] === 'admin' &&
    teile[2] === 'anfragen' &&
    teile[4] === 'entscheidung'
  ) {
    const anfrage = store.finde(teile[3]);
    if (!anfrage) return sende(res, 404, { fehler: 'Anfrage nicht gefunden.' });
    const entscheidung = await leseJson(req);
    let aenderungen;
    try {
      aenderungen = entscheide(anfrage, entscheidung);
    } catch (err) {
      return sende(res, err.status || 400, { fehler: err.message });
    }
    const gespeichert = store.aktualisiere(anfrage.id, aenderungen);
    log({ ereignis: 'entschieden', id: anfrage.id, kategorie: anfrage.kategorie, status: gespeichert.status });
    return sende(res, 200, gespeichert);
  }

  return sende(res, 404, { fehler: 'Nicht gefunden.' });
}

export function erstelleServer() {
  return http.createServer(async (req, res) => {
    try {
      await route(req, res);
    } catch (err) {
      log({ ereignis: 'fehler', fehlertyp: 'server_fehler' });
      if (!res.headersSent) sende(res, err.status || 500, { fehler: err.status ? err.message : 'Interner Fehler.' });
    }
  });
}

// Nur starten, wenn die Datei direkt ausgeführt wird (nicht in Tests).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  // Nur auf diesem Computer erreichbar (127.0.0.1), nicht im ganzen Netzwerk:
  // Es gibt kein Login, die Administrationsfunktionen dürfen nicht von aussen erreichbar sein.
  erstelleServer().listen(PORT, HOST, () => {
    console.log(`Anfragen-Assistent läuft auf http://localhost:${PORT}`);
    console.log('Hinweis: Der KI-Schritt ist simuliert (regelbasiert). Nur fiktive Daten verwenden.');
  });
}
