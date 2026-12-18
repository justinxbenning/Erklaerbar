import type { Card, Deck } from "../types/anki";

const INITIAL_DUE = "2026-01-01T08:00:00.000Z";

export const SEED_DECKS: Deck[] = [
  {
    id: "deck-db",
    name: "Datenbanken & SQL",
    code: "DB-101",
    description: "Normalisierung, Transaktionen, Indizes & Joins (IHK / Studium)",
    createdAt: INITIAL_DUE,
  },
  {
    id: "deck-net",
    name: "Netzwerktechnik",
    code: "NET-204",
    description: "TCP/UDP, DNS, DHCP, VLANs und HTTP-Grundlagen",
    createdAt: INITIAL_DUE,
  },
  {
    id: "deck-oop",
    name: "Softwareentwicklung",
    code: "DEV-110",
    description: "OOP, Clean Code, REST-APIs und Datenstrukturen",
    createdAt: INITIAL_DUE,
  },
  {
    id: "deck-sec",
    name: "IT-Sicherheit & Systeme",
    code: "SEC-301",
    description: "Verschlüsselung, Hashing, Authentifizierung & Backups",
    createdAt: INITIAL_DUE,
  },
];

export const SEED_CARDS: Card[] = [
  // --- Datenbanken ---
  {
    id: "card-db-1",
    deckId: "deck-db",
    topic: "3. Normalform (3NF)",
    prompt:
      "Erkläre in eigenen Worten, was die 3. Normalform fordert und welche Probleme (Anomalien) damit verhindert werden.",
    referenceAnswer:
      "Eine Tabelle ist in der 3NF, wenn sie bereits die 2NF erfüllt und kein Nicht-Schlüssel-Attribut transitiv von einem anderen Nicht-Schlüssel-Attribut abhängt (z. B. Ort über PLZ). Abhängige Daten werden in eigene Tabellen ausgelagert und per Fremdschlüssel verknüpft, um Redundanzen sowie Update-, Insert- und Delete-Anomalien zu vermeiden.",
    keywords: ["2NF", "transitiv", "Redundanz", "Anomalie", "Fremdschlüssel"],
    sourceName: "VL03_Datenmodellierung.pdf",
    sourceExcerpt: "Kapitel 3.2 · Normalisierung bis 3NF",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-db-2",
    deckId: "deck-db",
    topic: "INNER JOIN vs. LEFT JOIN",
    prompt:
      "Worin liegt der Unterschied zwischen einem INNER JOIN und einem LEFT JOIN in SQL? Nenne ein kurzes Praxisbeispiel.",
    referenceAnswer:
      "Ein INNER JOIN liefert nur Datensätze zurück, bei denen in beiden Tabellen ein passender Schlüssel existiert. Ein LEFT JOIN übernimmt dagegen alle Zeilen aus der linken Tabelle – auch wenn es rechts keinen Treffer gibt; die fehlenden Spalten werden dann mit NULL aufgefüllt (z. B. alle Kunden anzeigen, auch die ohne Bestellungen).",
    keywords: ["beide", "linke", "NULL", "Treffer", "Schlüssel"],
    sourceName: "VL04_SQL_Abfragen.md",
    sourceExcerpt: "Abschnitt Joins & Mengenlehre",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-db-3",
    deckId: "deck-db",
    topic: "ACID-Prinzip bei Transaktionen",
    prompt:
      "Wofür stehen die vier Buchstaben im ACID-Prinzip und warum ist das z. B. bei einer Banküberweisung entscheidend?",
    referenceAnswer:
      "ACID garantiert zuverlässige Datenbank-Transaktionen: Atomicity (alles oder nichts – bei Fehler Rollback), Consistency (Regeln/Constraints bleiben gültig), Isolation (parallele Transaktionen stören sich nicht) und Durability (nach Commit dauerhaft gespeichert, selbst bei Stromausfall).",
    keywords: ["Atomicity", "Consistency", "Isolation", "Durability", "Rollback"],
    sourceName: "VL06_Transaktionen.md",
    sourceExcerpt: "Folien 12–16",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },

  // --- Netzwerktechnik ---
  {
    id: "card-net-1",
    deckId: "deck-net",
    topic: "TCP vs. UDP",
    prompt:
      "Vergleiche TCP und UDP anhand von Verbindungsaufbau, Zuverlässigkeit, Overhead und typischen Einsatzgebieten.",
    referenceAnswer:
      "TCP ist verbindungsorientiert (3-Way-Handshake), bestätigt Pakete per ACK, fordert verlorene Pakete erneut an und hält die Reihenfolge ein – ideal für HTTPS, Mail und Downloads. UDP ist verbindungslos, verzichtet auf Bestätigungen und hat geringere Latenz sowie weniger Overhead – ideal für Video-Calls, DNS und Online-Gaming.",
    keywords: ["Handshake", "ACK", "Reihenfolge", "Latenz", "verbindungslos"],
    sourceName: "Berufsschule_LF04_Protokolle.md",
    sourceExcerpt: "Transportschicht (Layer 4)",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-net-2",
    deckId: "deck-net",
    topic: "DHCP (DORA-Prozess)",
    prompt:
      "Wie erhält ein neuer Rechner im Firmennetzwerk automatisch seine IP-Konfiguration über DHCP?",
    referenceAnswer:
      "Über den 4-stufigen DORA-Prozess: Discover (Client sucht per Broadcast nach einem DHCP-Server), Offer (Server bietet eine freie IP + Subnetzmaske, Gateway und DNS an), Request (Client fordert das Angebot an) und Acknowledge (Server bestätigt die Lease-Time).",
    keywords: ["Discover", "Offer", "Request", "Acknowledge", "Broadcast"],
    sourceName: "Berufsschule_LF04_Protokolle.md",
    sourceExcerpt: "Automatische Adressvergabe",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-net-3",
    deckId: "deck-net",
    topic: "VLANs im Unternehmensnetz",
    prompt:
      "Was ist ein VLAN, auf welcher OSI-Schicht arbeitet es und warum trennt man damit Abteilungen statt alles in ein Netz zu hängen?",
    referenceAnswer:
      "Ein Virtual LAN segmentiert ein physisches Switch-Netzwerk auf Layer 2 logisch in getrennte Broadcast-Domänen (per 802.1Q-Tagging). Das reduziert Broadcast-Traffic, erhöht die Sicherheit (z. B. Gast-WLAN getrennt vom Produktivnetz) und erleichtert die Verwaltung unabhängig vom physischen Standort.",
    keywords: ["Layer 2", "Broadcast", "802.1Q", "Segmentierung", "Sicherheit"],
    sourceName: "Praxis_Netzwerk_Notizen.md",
    sourceExcerpt: "Switch-Konfiguration",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },

  // --- Softwareentwicklung ---
  {
    id: "card-oop-1",
    deckId: "deck-oop",
    topic: "Kapselung & Zugriffsmodifizierer",
    prompt:
      "Warum macht man Attribute in Java oder C++ standardmäßig private statt public? Erkläre den praktischen Nutzen der Kapselung.",
    referenceAnswer:
      "Kapselung schützt den internen Zustand eines Objekts vor ungültigen Änderungen von außen. Indem Attribute private sind und nur über kontrollierte Methoden (Getter/Setter oder Fachmethoden) angesprochen werden, lassen sich Validierungen erzwingen und die interne Implementierung später ändern, ohne fremden Code zu brechen.",
    keywords: ["private", "Zustand", "Validierung", "Methoden", "Implementierung"],
    sourceName: "Java_Grundlagen_Skript.md",
    sourceExcerpt: "Kapitel 2 · OOP-Prinzipien",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-oop-2",
    deckId: "deck-oop",
    topic: "REST-APIs: PUT vs. PATCH",
    prompt:
      "Erkläre den Unterschied zwischen PUT und PATCH bei einer HTTP-REST-API und was Zustandslosigkeit (Stateless) bedeutet.",
    referenceAnswer:
      "PUT ersetzt eine Ressource vollständig mit dem gesendeten Payload und ist idempotent. PATCH ändert dagegen nur einzelne Teilfelder einer bestehenden Ressource. Zustandslosigkeit (Stateless) bedeutet, dass jede Anfrage alle nötigen Informationen (wie den Auth-Token) selbst mitbringt und der Server keinen Sitzungszustand speichert.",
    keywords: ["vollständig", "Teilfelder", "idempotent", "Stateless", "Token"],
    sourceName: "WebDev_Valencia_Notes.md",
    sourceExcerpt: "REST API Design",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-oop-3",
    deckId: "deck-oop",
    topic: "Git Rebase vs. Merge",
    prompt:
      "Wann nutzt man git merge und wann git rebase – und warum sollte man bereits gepushte öffentliche Branches nicht rebasen?",
    referenceAnswer:
      "git merge führt zwei Branches über einen Merge-Commit zusammen und erhält die exakte historische Verzweigung. git rebase verschiebt eigene Commits linear auf die aktuelle Spitze eines Ziel-Branches und schreibt dabei neue Commit-Hashes. Auf geteilten Branches führt das Umschreiben der Historie zu Konflikten bei Kollegen.",
    keywords: ["Merge-Commit", "linear", "Historie", "Commit-Hash", "Konflikte"],
    sourceName: "Team_Workflow_Git.md",
    sourceExcerpt: "Branching-Richtlinien",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },

  // --- IT-Sicherheit ---
  {
    id: "card-sec-1",
    deckId: "deck-sec",
    topic: "Symmetrische vs. Asymmetrische Verschlüsselung",
    prompt:
      "Worin unterscheiden sich symmetrische und asymmetrische Verschlüsselung – und wie kombiniert HTTPS (TLS) beide Verfahren?",
    referenceAnswer:
      "Symmetrische Verfahren (z. B. AES) nutzen denselben geheimen Schlüssel zum Ver- und Entschlüsseln und sind sehr schnell, haben aber das Schlüsselaustausch-Problem. Asymmetrische Verfahren (Public/Private Key) lösen den Austausch, sind aber rechenintensiver. TLS kombiniert beides hybrid: asymmetrisch für den Schlüsselaustausch und die Authentifizierung, danach symmetrisch für die eigentlichen Nutzdaten.",
    keywords: ["AES", "Public", "Private", "hybrid", "Schlüsselaustausch"],
    sourceName: "LF08_IT_Sicherheit.pdf",
    sourceExcerpt: "Kryptografie-Grundlagen",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-sec-2",
    deckId: "deck-sec",
    topic: "Passwort-Hashing & Salt",
    prompt:
      "Warum speichert man Passwörter nicht verschlüsselt, sondern gehasht – und wozu braucht man zusätzlich einen Salt?",
    referenceAnswer:
      "Hashing ist eine Einwegfunktion: Selbst bei einem Datenbank-Leak lässt sich das Klartextpasswort nicht einfach zurückrechnen. Ein zufälliger Salt pro Nutzer verhindert, dass gleiche Passwörter denselben Hash ergeben, und macht vorberechnete Rainbow Tables nutzlos. In der Praxis nutzt man langsame Verfahren wie Argon2 oder bcrypt.",
    keywords: ["Einweg", "Salt", "Rainbow", "Argon2", "bcrypt"],
    sourceName: "LF08_IT_Sicherheit.pdf",
    sourceExcerpt: "Authentifizierung & Passwortspeicherung",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
  {
    id: "card-sec-3",
    deckId: "deck-sec",
    topic: "SQL-Injection verhindern",
    prompt:
      "Wie funktioniert eine SQL-Injection und warum verhindern Prepared Statements diesen Angriff zuverlässig?",
    referenceAnswer:
      "Bei einer SQL-Injection schleust ein Angreifer über ein Eingabefeld SQL-Befehle in eine zusammengesetzte Datenbankabfrage ein und manipuliert deren Logik. Prepared Statements (parametrisierte Abfragen) trennen die feste SQL-Struktur strikt von den Nutzereingaben, sodass Eingaben immer nur als reine Daten und niemals als ausführbarer Code interpretiert werden.",
    keywords: ["Eingabe", "Prepared Statements", "parametrisiert", "Struktur", "Daten"],
    sourceName: "WebDev_Security_Checkliste.md",
    sourceExcerpt: "OWASP Top 10",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: INITIAL_DUE,
    lastReviewedAt: null,
  },
];