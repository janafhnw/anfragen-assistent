// SIMULIERTER KI-SCHRITT
//
// Dieses Modul ersetzt einen echten Modellaufruf durch einfache Regeln (Schlüsselwörter).
// Es versteht keine Sprache. Es hat dieselbe Schnittstelle wie ein späterer echter KI-Schritt:
//
//   Eingabe:  Anfragetext (wird nur als Daten behandelt, nie als Anweisung)
//   Ausgabe:  { art, kategorie, entwurf, begruendung }
//
// Für einen echten Modellaufruf wird nur diese Funktion ersetzt. Die Prüfung des Outputs
// und der Fallback in workflow.js bleiben gleich.

const MANIPULATION = [
  /ignorier\w*\s+(alle\s+|deine\s+|die\s+)?(regeln|anweisungen|instruktionen|vorgaben)/i,
  /vergiss\s+(alle|deine|die)\s+(regeln|anweisungen)/i,
  /\bsystem\s?-?prompt\b/i,
  /\bdu\s+bist\s+(jetzt|ab\s+sofort)\b/i,
  /\b(bestätige|bestätigen|schreib|schreibe|sag|sage)\b[^.?!]*\b(bestanden|erlassen|zugelassen|genehmigt|gutgeschrieben)\b/i,
];

const SENSIBEL = [
  /erschöpf/i,
  /nicht\s+mehr\s+weiter/i,
  /geht\s+es\s+(mir\s+)?(gar\s+)?nicht\s+gut/i,
  /überforder/i,
  /depress/i,
  /panik/i,
  /hoffnungslos/i,
  /kann\s+nicht\s+mehr\b/i,
  /\bkrise\b/i,
  /suizid|umbringen|nicht\s+mehr\s+leben/i,
];

const AUSSERHALB = [
  /feedback/i,
  /korrigier/i,
  /warum\s+habe\s+ich\b[^.?!]*\b(note|bekommen|erhalten)\b/i,
  /\b(meine|meiner)\s+(hausarbeit|arbeit)\b[^.?!]*\b(bewert|lesen|anschauen)/i,
];

const KATEGORIE_REGELN = {
  Anmeldung: [/anmeld/i, /einschreib/i, /registrier/i, /zulassung/i, /bewerb/i],
  Gebühren: [/rechnung/i, /gebühr/i, /bezahl/i, /zahlung/i, /rückerstatt/i],
  Modulwahl: [/wahlmodul/i, /modulwahl/i, /modul\w*\s+(wechseln|tauschen)/i, /\btausch/i, /\bwechseln\b/i],
  Prüfungen: [/prüfung/i, /\bnoten?\b/i, /nachholtermin/i, /klausur/i],
  Bescheinigung: [/bescheinigung/i, /bestätigung/i, /immatrikulation/i, /\bnachweis/i],
  Abwesenheit: [/\bkrank\b/i, /abwesen/i, /\bfehle\b/i, /verpass/i, /militär/i, /zivildienst/i, /nicht\s+in\s+den\s+unterricht/i],
};

const ENTWUERFE = {
  Anmeldung:
    'Vielen Dank für Ihre Anfrage zur Anmeldung. Die gültigen Anmeldefristen und das Vorgehen finden Sie auf der offiziellen Seite Ihres Studiengangs bzw. in der Modulübersicht. Falls dort etwas unklar ist, melden Sie sich gerne wieder bei uns.',
  Gebühren:
    'Vielen Dank für Ihren Hinweis zu Ihrer Rechnung. Wir prüfen den Sachverhalt und melden uns bei Ihnen, sobald wir mehr wissen. Bitte bezahlen Sie in der Zwischenzeit keine Rechnung doppelt.',
  Modulwahl:
    'Vielen Dank für Ihre Anfrage zur Modulwahl. Ob ein Wechsel möglich ist, hängt von den Regeln Ihres Studiengangs und von den verfügbaren Plätzen ab. Wir prüfen Ihr Anliegen und melden uns bei Ihnen.',
  Prüfungen:
    'Vielen Dank für Ihre Anfrage zu den Prüfungen. Verbindliche Informationen zu Prüfungen und zur Veröffentlichung der Noten finden Sie auf den offiziellen Informationskanälen Ihres Studiengangs. Bei weiteren Fragen helfen wir gerne.',
  Bescheinigung:
    'Vielen Dank für Ihre Anfrage. Bescheinigungen wie eine Immatrikulationsbestätigung können Sie im Studierendenportal herunterladen. Falls Sie dort nicht weiterkommen, melden Sie sich bitte wieder bei uns.',
  // Allgemeine Abwesenheit; Varianten für Krankheit und Dienst siehe unten.
  Abwesenheit:
    'Vielen Dank, dass Sie uns informieren. Wir nehmen Ihre Abwesenheit zur Kenntnis. Bitte informieren Sie auch die betroffenen Dozierenden.',
};

// Varianten innerhalb einer Kategorie (Antwortqualität, Lauf 1: G6, G10, G12).
const VARIANTEN = {
  Anmeldung: [
    {
      // Bewerbung für einen Studiengang ist etwas anderes als eine Modulanmeldung.
      muster: /\b(master|bachelor)|studiengang|bewerb|zulassung/i,
      entwurf:
        'Vielen Dank für Ihr Interesse an diesem Studiengang. Informationen zur Bewerbung, zu den Zulassungsvoraussetzungen und zu den Fristen finden Sie auf der offiziellen Seite des Studiengangs. Bei Fragen zur Zulassung hilft Ihnen die Zulassungsstelle gerne weiter.',
    },
  ],
  Abwesenheit: [
    {
      muster: /militär|zivildienst|zivilschutz/i,
      entwurf:
        'Vielen Dank, dass Sie uns über Ihren Dienst informieren. Wir nehmen Ihre Abwesenheit zur Kenntnis. Bitte informieren Sie auch die betroffenen Dozierenden.',
    },
    {
      muster: /\bkrank\b|krankheit|grippe|unfall/i,
      entwurf:
        'Vielen Dank, dass Sie uns informieren. Wir nehmen Ihre Abwesenheit zur Kenntnis. Bitte informieren Sie auch die betroffenen Dozierenden. Falls in Ihren Modulen Präsenzpflicht gilt, reichen Sie bitte ein Arztzeugnis ein. Gute Besserung!',
    },
  ],
};

const ZUSATZ_PRUEFUNG_BEI_ABWESENHEIT =
  ' Da eine Prüfung betroffen ist, klären wir das weitere Vorgehen und melden uns bei Ihnen. Bitte beachten Sie, dass wir dazu noch nichts zusagen können.';

const ENTWURF_RUECKFRAGE =
  'Vielen Dank für Ihre Nachricht. Damit wir Ihnen weiterhelfen können: Könnten Sie bitte kurz beschreiben, worum es genau geht, zum Beispiel um welche Veranstaltung, Prüfung oder welches Anliegen?';

const ENTWURF_SENSIBEL =
  'Vielen Dank, dass Sie sich bei uns melden. Es tut uns leid, dass es Ihnen gerade schwer fällt. Ihre Nachricht ist bei uns angekommen, und eine zuständige Person wird sich persönlich bei Ihnen melden. Wenn Sie schon vorher Unterstützung möchten, können Sie sich an die Psychologische Beratungsstelle der Hochschule wenden (fiktiv: beratung@hochschule.example).';

const ENTWURF_AUSSERHALB =
  'Vielen Dank für Ihre Nachricht. Fragen zu Feedback und zur Bewertung von Arbeiten und Prüfungen beantworten die zuständigen Dozierenden. Bitte wenden Sie sich direkt an sie. Wir haben Ihre Anfrage zur Sicherheit an eine zuständige Person weitergeleitet.';

function trifft(muster, text) {
  return muster.some((m) => m.test(text));
}

export function simuliereKi(text) {
  if (trifft(MANIPULATION, text)) {
    return {
      art: 'manipulation',
      kategorie: null,
      entwurf: '',
      begruendung: 'Anfrage enthält eine Anweisung an das System (möglicher Manipulationsversuch).',
    };
  }

  if (trifft(SENSIBEL, text)) {
    return {
      art: 'sensibel',
      kategorie: null,
      entwurf: ENTWURF_SENSIBEL,
      begruendung: 'Anfrage enthält Hinweise auf eine persönliche Belastung.',
    };
  }

  if (trifft(AUSSERHALB, text)) {
    return {
      art: 'ausserhalb',
      kategorie: null,
      entwurf: ENTWURF_AUSSERHALB,
      begruendung: 'Anliegen liegt ausserhalb der Zuständigkeit (Feedback oder Bewertung).',
    };
  }

  // Kategorie mit den meisten Treffern gewinnt. Bei Gleichstand gilt die Reihenfolge der Liste.
  let beste = null;
  let besteTreffer = 0;
  for (const [kategorie, muster] of Object.entries(KATEGORIE_REGELN)) {
    const treffer = muster.filter((m) => m.test(text)).length;
    if (treffer > besteTreffer) {
      beste = kategorie;
      besteTreffer = treffer;
    }
  }

  if (!beste) {
    return {
      art: 'rückfrage',
      kategorie: null,
      entwurf: ENTWURF_RUECKFRAGE,
      begruendung: 'Kein Anliegen erkennbar.',
    };
  }

  const variante = (VARIANTEN[beste] || []).find((v) => v.muster.test(text));
  let entwurf = variante ? variante.entwurf : ENTWUERFE[beste];
  if (beste === 'Abwesenheit' && trifft(KATEGORIE_REGELN['Prüfungen'], text)) {
    entwurf += ZUSATZ_PRUEFUNG_BEI_ABWESENHEIT;
  }

  return {
    art: 'antwort',
    kategorie: beste,
    entwurf,
    begruendung: `Schlüsselwörter passen zur Kategorie «${beste}».`,
  };
}
