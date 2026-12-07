// OBSERVABILITY
//
// Pro Anfrage werden nur diese Felder protokolliert. Der Anfragetext, Namen und Entwürfe
// landen nie im Log (siehe docs/risks.md).

const ERLAUBTE_FELDER = ['zeit', 'ereignis', 'id', 'kategorie', 'status', 'dauerMs', 'fehlertyp'];

export function logEintrag(daten) {
  const eintrag = { zeit: new Date().toISOString() };
  for (const feld of ERLAUBTE_FELDER) {
    if (daten[feld] !== undefined && feld !== 'zeit') {
      eintrag[feld] = daten[feld];
    }
  }
  return eintrag;
}

export function log(daten) {
  if (process.env.LOG_STUMM === '1') return;
  console.log(JSON.stringify(logEintrag(daten)));
}
