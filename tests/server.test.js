// Test des Servers über HTTP, mit einer temporären Datendatei.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'anfragen-test-'));
process.env.ANFRAGEN_DATEI = path.join(ordner, 'anfragen.json');
process.env.LOG_STUMM = '1';

// Erst nach dem Setzen der Umgebungsvariablen laden.
const { erstelleServer } = await import('../src/server.js');

let server;
let basis;

before(async () => {
  server = erstelleServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  basis = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(ordner, { recursive: true, force: true });
});

async function anfrage(methode, pfad, daten) {
  const res = await fetch(basis + pfad, {
    method: methode,
    headers: daten ? { 'Content-Type': 'application/json' } : {},
    body: daten ? JSON.stringify(daten) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

test('Server: Kernablauf mit Schutz vor fremden Namen, veralteter Freigabe und späterer Bearbeitung', async () => {
  // Studierende stellt eine Anfrage
  const neu = await anfrage('POST', '/api/anfragen', { name: 'Alex', text: 'Meine Semesterrechnung kam doppelt.' });
  assert.equal(neu.status, 201);
  assert.equal(neu.json.status, 'in Bearbeitung');
  const id = neu.json.id;

  // Nur eigene Anfragen sichtbar
  assert.equal((await anfrage('GET', '/api/anfragen?name=Alex')).json.length, 1);
  assert.equal((await anfrage('GET', '/api/anfragen?name=Bob')).json.length, 0);

  // Fremder Name darf nicht bearbeiten
  const fremd = await anfrage('PUT', `/api/anfragen/${id}`, { name: 'Bob', text: 'Andere Frage hier' });
  assert.equal(fremd.status, 403);

  // Administration lädt die Anfrage …
  const gesehen = (await anfrage('GET', '/api/admin/anfragen')).json.find((a) => a.id === id);
  assert.equal(gesehen.status, 'entwurf');

  // … in der Zwischenzeit ändert die studierende Person den Text …
  const geaendert = await anfrage('PUT', `/api/anfragen/${id}`, { name: 'Alex', text: 'Meine Semesterrechnung kam leider doppelt.' });
  assert.equal(geaendert.status, 200);

  // … die Freigabe der alten Version wird abgelehnt
  const veraltet = await anfrage('POST', `/api/admin/anfragen/${id}/entscheidung`, {
    aktion: 'freigeben', text: gesehen.entwurf, bestaetigt: true, version: gesehen.version,
  });
  assert.equal(veraltet.status, 409);

  // Freigabe der aktuellen Version klappt
  const aktuell = (await anfrage('GET', '/api/admin/anfragen')).json.find((a) => a.id === id);
  const frei = await anfrage('POST', `/api/admin/anfragen/${id}/entscheidung`, {
    aktion: 'freigeben', text: aktuell.entwurf, bestaetigt: true, version: aktuell.version,
  });
  assert.equal(frei.status, 200);

  // Studierende sieht die Antwort und kann nicht mehr bearbeiten
  const sicht = (await anfrage('GET', '/api/anfragen?name=Alex')).json[0];
  assert.equal(sicht.status, 'beantwortet');
  assert.equal(sicht.antwort, aktuell.entwurf);
  const zuSpaet = await anfrage('PUT', `/api/anfragen/${id}`, { name: 'Alex', text: 'Noch eine Änderung bitte' });
  assert.equal(zuSpaet.status, 409);
});

test('Server: leere Anfrage wird abgelehnt', async () => {
  const r = await anfrage('POST', '/api/anfragen', { name: 'Alex', text: '   ' });
  assert.equal(r.status, 400);
});
