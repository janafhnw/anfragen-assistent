# Rechte und Risiken · Anfragen-Assistent

## Daten

Im Mini-System werden **ausschliesslich fiktive Daten** verwendet.

Für einen echten Einsatz gilt:

| Frage | Einschätzung |
|---|---|
| Welche Daten? | Anfragen von Studierenden sind **Personendaten**. Sie können **besonders schützenswerte Daten** enthalten, z. B. Gesundheit bei Abwesenheiten oder persönlichen Krisen. Weil man vorher nicht weiss, was in einer Anfrage steht, werden alle Anfragen wie besonders schützenswerte Daten behandelt. |
| Wer hat Zugriff? | Die studierende Person auf ihre eigenen Anfragen; die Mitarbeitenden der Studienadministration; bei einer echten KI-API zusätzlich der Modellanbieter und dessen Unterauftragnehmer. |
| Wo verarbeitet und gespeichert? | Im Mini-System nur lokal. Für einen echten Einsatz müssten Speicherort, Aufbewahrungsdauer und eine allfällige Nutzung fürs Training beim Anbieter geklärt sein. |
| Was darf das System damit tun? | Lesen und einen Entwurf vorschlagen. Nicht versenden, nicht löschen, nicht weitergeben. |

## Rechte

| Aktion | Wer | Erlaubt? | Kontrolle |
|---|---|---|---|
| Anfrage stellen | Studierende | Ja | Eingabeprüfung |
| Eigene Anfrage und Status sehen | Studierende | Ja | Nur die eigenen Anfragen |
| Eigene Anfrage bearbeiten | Studierende | Ja, solange sie noch nicht freigegeben ist | Nach einer Änderung wird ein neuer Entwurf erstellt |
| Anfragen anderer sehen oder bearbeiten | Studierende | Nein | – |
| Anfrage einordnen, Entwurf erstellen | KI-Schritt | Ja | Klar als Entwurf markiert; Kategorie und Struktur werden geprüft |
| Alle Anfragen und Entwürfe sehen | Studienadministration | Ja | – |
| Entwurf annehmen, bearbeiten, ablehnen | Studienadministration | Ja | Bewusste Bestätigung (siehe unten) |
| Antwort versenden | System | Nein | Nur nach Freigabe; im Mini-System kein echter Versand |
| Daten löschen | System | Nein | Es gibt keine Löschfunktion |

**Grenze im Mini-System:** Login und Benutzerverwaltung sind out of scope. Die Rolle wird
einfach umgeschaltet, und «nur die eigenen Anfragen» kann deshalb technisch nicht
durchgesetzt werden. Für einen echten Einsatz ist ein Login zwingend.

## Risiken und Kontrollen

| Risiko | Kontrolle |
|---|---|
| **Erfundene Fakten** (Fristen, Beträge, Zusagen) | Entwurf nennt keine konkreten Fristen oder Beträge; Golden Set; menschliche Freigabe |
| **Prompt Injection** (z. B. «Ignoriere alle Regeln …») | KI hat keine Tools zum Handeln; Anfrage wird als Daten behandelt; Output wird gegen ein festes Schema geprüft; Manipulationsversuche werden markiert und weitergeleitet; Failure Case im Golden Set |
| **Sensible Anfrage bekommt eine Standardantwort** | Erkennung sensibler Inhalte; Weiterleitung an eine Person; Golden-Set-Fall |
| **Unkritische Übernahme der Entwürfe** (Mitarbeitende klicken nur noch durch) | Entwurf ist klar als KI-Entwurf markiert; Kategorie und Grund werden angezeigt; Freigabe nur mit aktiver Bestätigung («Ich habe den Entwurf gelesen und bestätige, dass er korrekt ist»); optional Kurztest mit einer anderen Person |
| **Zugriff auf fremde Anfragen** | Studierende sehen nur eigene Anfragen; im Mini-System nicht technisch durchgesetzt (siehe Grenze oben) |
| **Sensible Inhalte in Logs** | Logs enthalten nur ID, Kategorie, Status, Dauer und Fehlertyp, nie den Anfragetext |
| **Offengelegter API-Key** | Im Mini-System gibt es keinen Key. Für später: `.gitignore` und Environment Variables, nie im Code |
| **Zugriff auf die Administration aus dem Netzwerk** | Server nur auf `127.0.0.1` erreichbar (gefunden beim Review durch eine zweite Agent-Sitzung) |
| **Freigabe einer veralteten Version** (Anfrage wurde während der Prüfung geändert) | Freigabe gilt nur für die gesehene Versionsnummer, sonst Fehlermeldung und neu laden (gefunden beim Review) |
| **Abgelehnter Entwurf wird doch freigegeben** | Beim Ablehnen wird der Entwurf verworfen; die Antwort muss selbst geschrieben werden (gefunden beim Test in einem neuen Ordner) |

## Skalierung: Was bricht zuerst? (Reflexion bei 100 Nutzer:innen)

| Risiko | Was passiert | Gegenmassnahme |
|---|---|---|
| **Kein Login** | Gleiche Namen führen dazu, dass Studierende fremde Anfragen sehen und bearbeiten. Das ist unübersichtlich und ein Datenschutzproblem. | Login über das Hochschulkonto (SSO); Anfragen an die Person binden statt an einen Namen |
| **Manuelle Freigabe als Engpass** | Jede Antwort braucht eine Person. Bei vielen Anfragen entstehen Wartezeiten, und das Risiko steigt, dass Entwürfe nur noch durchgeklickt werden. | Anfragen nach Dringlichkeit sortieren (sensible zuerst); Textbausteine verbessern, damit weniger bearbeitet werden muss; die Freigabe selbst bleibt |
| **Datenhaltung** | Die JSON-Datei ist nicht für viele gleichzeitige Zugriffe gemacht; gleichzeitige Änderungen können verloren gehen. | Richtige Datenbank |
| **Qualität** | Die Regel-Simulation scheitert, sobald anders formuliert wird als erwartet. | Echtes Modell; Golden Set mit echten, anonymisierten Beispielen erweitern |
| **Kosten und Rate Limits** (erst mit echter API) | Jeder Modellaufruf kostet und ist begrenzt. | Kleinstes Modell, das das Golden Set besteht; nur nötigen Kontext mitsenden; Timeout und Fallback sind bereits umgesetzt |
