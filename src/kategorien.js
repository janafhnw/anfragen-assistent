// Feste Listen, die an mehreren Stellen gebraucht werden.

export const KATEGORIEN = [
  'Anmeldung',
  'Gebühren',
  'Modulwahl',
  'Prüfungen',
  'Bescheinigung',
  'Abwesenheit',
];

// Mögliche Arten eines KI-Ergebnisses.
export const ARTEN = ['antwort', 'rückfrage', 'sensibel', 'manipulation', 'ausserhalb'];

// Status einer Anfrage.
export const STATUS = {
  ENTWURF: 'entwurf', // KI-Antwortentwurf wartet auf Freigabe
  RUECKFRAGE: 'rückfrage', // KI-Rückfrage wartet auf Freigabe
  RUECKFRAGE_OFFEN: 'rückfrage offen', // Rückfrage freigegeben, wartet auf Ergänzung der studierenden Person
  WEITERGELEITET: 'weitergeleitet', // wartet auf Bearbeitung durch eine Person
  FREIGEGEBEN: 'freigegeben', // Antwort freigegeben und für Studierende sichtbar
  ABGELEHNT: 'abgelehnt', // Entwurf verworfen, Anfrage wird von Hand bearbeitet
};
