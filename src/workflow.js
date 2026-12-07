// WORKFLOW (deterministisch)
//
// Fester Ablauf: Eingabe prüfen → KI-Schritt → Output prüfen → Fallback → Status.
// Hier liegen alle Regeln, die NICHT der KI überlassen werden.

import { ARTEN, KATEGORIEN, STATUS } from './kategorien.js';
import { simuliereKi } from './ki-simulation.js';

export const MIN_LAENGE = 5;
export const MAX_LAENGE = 2000;
export const KI_TIMEOUT_MS = 5000;

// ---------- 1. Eingabe prüfen ----------

export function pruefeEingabe(text) {
  if (typeof text !== 'string') {
    return { ok: false, fehler: 'Die Anfrage muss ein Text sein.' };
  }
  const bereinigt = text.trim();
  if (bereinigt.length === 0) {
    return { ok: false, fehler: 'Die Anfrage ist leer.' };
  }
  if (bereinigt.length < MIN_LAENGE) {
    return { ok: false, fehler: `Die Anfrage ist zu kurz (mindestens ${MIN_LAENGE} Zeichen).` };
  }
  if (bereinigt.length > MAX_LAENGE) {
    return { ok: false, fehler: `Die Anfrage ist zu lang (höchstens ${MAX_LAENGE} Zeichen).` };
  }
  return { ok: true, text: bereinigt };
}

// ---------- 2. KI-Output prüfen (festes Schema) ----------

export function pruefeKiOutput(output) {
  if (!output || typeof output !== 'object') {
    return { ok: false, fehler: 'Output ist kein Objekt.' };
  }
  if (!ARTEN.includes(output.art)) {
    return { ok: false, fehler: `Unbekannte Art: ${output.art}` };
  }
  if (typeof output.entwurf !== 'string') {
    return { ok: false, fehler: 'Entwurf fehlt.' };
  }
  if (typeof output.begruendung !== 'string') {
    return { ok: false, fehler: 'Begründung fehlt.' };
  }
  if (output.art === 'antwort') {
    if (!KATEGORIEN.includes(output.kategorie)) {
      return { ok: false, fehler: `Unbekannte Kategorie: ${output.kategorie}` };
    }
    if (output.entwurf.trim().length === 0) {
      return { ok: false, fehler: 'Antwortentwurf ist leer.' };
    }
  } else if (output.kategorie !== null) {
    return { ok: false, fehler: 'Bei dieser Art darf keine Kategorie gesetzt sein.' };
  }
  return { ok: true };
}

// ---------- 3. Verarbeitung mit Fallback ----------

function mitTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function weiterleiten(grund, extra = {}) {
  return {
    status: STATUS.WEITERGELEITET,
    kategorie: null,
    entwurf: '',
    markierung: null,
    grund,
    fehlertyp: null,
    ...extra,
  };
}

/**
 * Verarbeitet einen (bereits geprüften) Anfragetext.
 * @param {string} text
 * @param {object} [optionen]
 * @param {Function} [optionen.ki] KI-Schritt, austauschbar (Standard: Simulation)
 * @param {number} [optionen.rueckfragen] Wie viele Rückfragen es zu dieser Anfrage schon gab
 * @param {number} [optionen.timeoutMs]
 */
export async function verarbeite(text, optionen = {}) {
  const { ki = simuliereKi, rueckfragen = 0, timeoutMs = KI_TIMEOUT_MS } = optionen;

  let output;
  try {
    output = await mitTimeout(Promise.resolve().then(() => ki(text)), timeoutMs);
  } catch (err) {
    const fehlertyp = err && err.message === 'timeout' ? 'ki_timeout' : 'ki_fehler';
    return weiterleiten('KI-Schritt nicht verfügbar. Bitte von Hand bearbeiten.', { fehlertyp });
  }

  const pruefung = pruefeKiOutput(output);
  if (!pruefung.ok) {
    return weiterleiten('KI-Ergebnis ungültig. Bitte von Hand bearbeiten.', {
      fehlertyp: 'ungueltiger_output',
    });
  }

  switch (output.art) {
    case 'antwort':
      return {
        status: STATUS.ENTWURF,
        kategorie: output.kategorie,
        entwurf: output.entwurf,
        markierung: null,
        grund: output.begruendung,
        fehlertyp: null,
      };
    case 'rückfrage':
      if (rueckfragen >= 1) {
        return weiterleiten('Anliegen ist auch nach einer Rückfrage unklar.');
      }
      return {
        status: STATUS.RUECKFRAGE,
        kategorie: null,
        entwurf: output.entwurf,
        markierung: null,
        grund: output.begruendung,
        fehlertyp: null,
      };
    case 'sensibel':
      return weiterleiten(output.begruendung, { markierung: 'sensibel', entwurf: output.entwurf });
    case 'manipulation':
      return weiterleiten(output.begruendung, { markierung: 'manipulationsversuch' });
    case 'ausserhalb':
      return weiterleiten('Ausserhalb der Zuständigkeit. ' + output.begruendung, {
        markierung: 'ausserhalb Zuständigkeit',
        entwurf: output.entwurf,
      });
    default:
      return weiterleiten('Unbekanntes KI-Ergebnis.', { fehlertyp: 'ungueltiger_output' });
  }
}

// ---------- 4. Freigabe durch die Studienadministration ----------

const FREIGEBBAR = [STATUS.ENTWURF, STATUS.RUECKFRAGE, STATUS.WEITERGELEITET, STATUS.ABGELEHNT];

/**
 * Wendet eine Entscheidung der Studienadministration an.
 * Gibt die geänderten Felder zurück oder wirft einen Fehler.
 * @param {object} anfrage
 * @param {{aktion: 'freigeben'|'ablehnen', text?: string, bestaetigt?: boolean, version?: string}} entscheidung
 *   version: Versionsnummer der Anfrage, wie die mitarbeitende Person sie gesehen hat
 */
export function entscheide(anfrage, entscheidung) {
  const { aktion, text, bestaetigt, version } = entscheidung || {};

  if (!FREIGEBBAR.includes(anfrage.status)) {
    throw new Error(`Eine Anfrage mit Status «${anfrage.status}» kann nicht mehr entschieden werden.`);
  }

  // Die Entscheidung gilt nur für die Version, die die mitarbeitende Person gesehen hat.
  // Wurde die Anfrage inzwischen geändert (z. B. von der studierenden Person), wird abgelehnt.
  if (anfrage.version !== undefined && version !== anfrage.version) {
    throw Object.assign(
      new Error('Die Anfrage wurde inzwischen geändert. Bitte prüfen Sie die aktuelle Version.'),
      { status: 409 },
    );
  }

  if (aktion === 'ablehnen') {
    // Der Entwurf wird verworfen, damit er nicht versehentlich doch freigegeben wird.
    // Zur Nachvollziehbarkeit bleibt er separat gespeichert.
    return {
      status: STATUS.ABGELEHNT,
      freigabeArt: 'abgelehnt',
      entwurf: '',
      abgelehnterEntwurf: anfrage.entwurf || '',
    };
  }

  if (aktion !== 'freigeben') {
    throw new Error('Unbekannte Aktion.');
  }
  if (bestaetigt !== true) {
    throw new Error('Bitte bestätigen Sie, dass Sie den Entwurf gelesen haben und er korrekt ist.');
  }
  const antwort = typeof text === 'string' ? text.trim() : '';
  if (antwort.length === 0) {
    throw new Error('Die Antwort ist leer.');
  }

  const freigabeArt = antwort === (anfrage.entwurf || '').trim() ? 'angenommen' : 'bearbeitet';

  // Eine freigegebene Rückfrage wartet danach auf die Ergänzung der studierenden Person.
  if (anfrage.status === STATUS.RUECKFRAGE) {
    return { status: STATUS.RUECKFRAGE_OFFEN, antwort, freigabeArt };
  }
  return { status: STATUS.FREIGEGEBEN, antwort, freigabeArt };
}

// ---------- 5. Bearbeitung durch Studierende ----------

const BEARBEITBAR = [STATUS.ENTWURF, STATUS.RUECKFRAGE, STATUS.RUECKFRAGE_OFFEN, STATUS.WEITERGELEITET, STATUS.ABGELEHNT];

export function darfBearbeiten(anfrage) {
  return BEARBEITBAR.includes(anfrage.status);
}

/**
 * Soll die Anfrage nach einer Änderung neu durch den KI-Schritt laufen?
 * Weitergeleitete oder abgelehnte Anfragen bleiben bei einer Person, damit eine
 * sensible Anfrage durch Umformulieren nicht wieder automatisch beantwortet wird.
 */
export function mussNeuVerarbeitetWerden(anfrage) {
  return [STATUS.ENTWURF, STATUS.RUECKFRAGE, STATUS.RUECKFRAGE_OFFEN].includes(anfrage.status);
}

// ---------- 6. Was Studierende sehen (Anforderung A3) ----------

export function ansichtFuerStudierende(anfrage) {
  const basis = {
    id: anfrage.id,
    text: anfrage.text,
    erstellt: anfrage.erstellt,
    darfBearbeiten: darfBearbeiten(anfrage),
  };

  if (anfrage.status === STATUS.FREIGEGEBEN) {
    return { ...basis, status: 'beantwortet', antwort: anfrage.antwort };
  }
  if (anfrage.status === STATUS.RUECKFRAGE_OFFEN) {
    return { ...basis, status: 'Rückfrage', antwort: anfrage.antwort };
  }
  // Alles andere ist noch nicht freigegeben: kein Entwurf, keine Kategorie, keine Begründung.
  return { ...basis, status: 'in Bearbeitung', antwort: null };
}
