import type { ExtractedCardDraft } from "../types/anki";

const GERMAN_STOPWORDS = new Set([
  "aber", "alle", "allem", "allen", "aller", "alles", "also", "auch", "auf",
  "aus", "bei", "beim", "bereits", "bis", "dabei", "dadurch", "dafür", "dagegen",
  "daher", "damit", "danach", "dann", "daran", "darauf", "daraus", "darin",
  "darüber", "darum", "das", "dass", "davon", "dazu", "dein", "deine", "dem",
  "den", "denen", "denn", "der", "deren", "des", "deshalb", "dessen", "dich",
  "die", "dies", "diese", "diesem", "diesen", "dieser", "dieses", "doch", "dort",
  "durch", "ein", "eine", "einem", "einen", "einer", "eines", "einfach", "einige",
  "etwa", "etwas", "euch", "euer", "eure", "falls", "fast", "für", "ganz",
  "gegen", "genau", "gibt", "haben", "hatte", "hatten", "hier", "hinter", "ich",
  "ihm", "ihn", "ihnen", "ihr", "ihre", "ihrem", "ihren", "ihrer", "immer",
  "indem", "ins", "ist", "jede", "jedem", "jeden", "jeder", "jedes", "jedoch",
  "jetzt", "kann", "kein", "keine", "keinem", "keinen", "keiner", "können",
  "könnte", "machen", "man", "mehr", "mein", "meine", "mit", "muss", "müssen",
  "nach", "nicht", "nichts", "noch", "nun", "nur", "oder", "ohne", "sehr",
  "sein", "seine", "seinem", "seinen", "seiner", "seit", "selbst", "sich", "sie",
  "sind", "sogar", "solche", "soll", "sollen", "sollte", "sondern", "sonst",
  "sowie", "über", "und", "uns", "unser", "unsere", "unter", "viel", "viele",
  "vom", "von", "vor", "während", "wann", "war", "waren", "warum", "was",
  "weder", "wegen", "weil", "weiter", "welche", "welchem", "welchen", "welcher",
  "wenn", "wer", "werden", "wie", "wieder", "wird", "wir", "wobei", "wofür",
  "wollen", "womit", "worauf", "wurde", "wurden", "zum", "zur", "zwar", "zwischen",
  "thema", "beispiel", "kapitel", "abschnitt", "vorlesung", "besprechung", "folie",
]);

export interface FileReadOutcome {
  fileName: string;
  text: string;
  warning?: string;
}

export async function readUploadedFile(file: File): Promise<FileReadOutcome> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".pdf")) {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const decoded = new TextDecoder("latin1").decode(bytes);

    // Best-Effort-Extraktion für unkomprimierte Text-PDFs ohne Server/Zusatzpaket
    const matches = decoded.match(/\(([^()\\]{4,140})\)/g) ?? [];
    const cleanedLines = matches
      .map((item) => item.slice(1, -1).replace(/\s+/g, " ").trim())
      .filter((line) => /[A-Za-zÄÖÜäöüß]{3,}/.test(line) && !/^[\d\s.,-]+$/.test(line));

    const extracted = cleanedLines.join("\n").trim();

    if (extracted.length < 80) {
      return {
        fileName: file.name,
        text: "",
        warning:
          "Dieses PDF nutzt komprimierte Text-Streams (Standard bei PowerPoint/LaTeX-Exports). Kopiere den Folientext kurz in das Feld unten oder lade .md, .txt bzw. .vtt hoch.",
      };
    }

    return {
      fileName: file.name,
      text: extracted,
      warning:
        "PDF-Text wurde lokal im Browser ausgelesen – prüfe die extrahierten Karten unten kurz vor dem Import.",
    };
  }

  const rawText = await file.text();

  if (lowerName.endsWith(".vtt") || lowerName.endsWith(".srt")) {
    const cleaned = cleanTranscript(rawText);
    return { fileName: file.name, text: cleaned };
  }

  return { fileName: file.name, text: rawText };
}

function cleanTranscript(raw: string): string {
  return raw
    .replace(/^WEBVTT.*$/gim, "")
    .replace(/^\d+\s*$/gm, "")
    .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}.*$/gm, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractKeywordsFromText(text: string, topicTitle: string): string[] {
  const combined = `${topicTitle} ${text}`;
  const tokens = combined.match(/[A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9-]{2,}/g) ?? [];
  const scores = new Map<string, { display: string; score: number }>();

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (GERMAN_STOPWORDS.has(lower) || /^\d+$/.test(token)) continue;

    const isAcronym = /^[A-Z0-9-]{2,}$/.test(token) && /[A-Z]/.test(token);
    const isCapitalized = /^[A-ZÄÖÜ]/.test(token);
    const weight = isAcronym ? 3 : isCapitalized ? 2 : 1;

    const existing = scores.get(lower);
    if (existing) {
      existing.score += weight;
    } else {
      scores.set(lower, { display: token, score: weight });
    }
  }

  return Array.from(scores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((entry) => entry.display);
}

interface RawSection {
  title: string;
  body: string;
}

function splitIntoSections(rawText: string): RawSection[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const sections: RawSection[] = [];
  let currentTitle = "";
  let currentBody: string[] = [];

  const headingRegex = /^(#{1,3}\s+|(\d+\.)+\s+|[A-ZÄÖÜ][^:.!?]{2,60}:(?:\s|$))/;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentBody.length > 0) currentBody.push("");
      continue;
    }

    const mdMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    const numMatch = trimmed.match(/^(?:\d+\.)+\s+(.+)$/);
    const colonMatch =
      !trimmed.startsWith("-") &&
      !trimmed.startsWith("*") &&
      trimmed.match(/^([A-ZÄÖÜ][A-Za-zÄÖÜäöüß0-9\s/()-]{2,55}):\s*(.*)$/);

    if (mdMatch || numMatch) {
      if (currentTitle && currentBody.join(" ").trim().length >= 20) {
        sections.push({
          title: currentTitle,
          body: currentBody.join("\n").trim(),
        });
      }
      currentTitle = (mdMatch ? mdMatch[1] : numMatch![1]).replace(/\*\*/g, "").trim();
      currentBody = [];
      continue;
    }

    if (colonMatch && headingRegex.test(trimmed) && colonMatch[2].length > 15) {
      if (currentTitle && currentBody.join(" ").trim().length >= 20) {
        sections.push({
          title: currentTitle,
          body: currentBody.join("\n").trim(),
        });
        currentTitle = "";
        currentBody = [];
      }
      sections.push({
        title: colonMatch[1].trim(),
        body: colonMatch[2].trim(),
      });
      continue;
    }

    currentBody.push(trimmed);
  }

  if (currentTitle && currentBody.join(" ").trim().length >= 20) {
    sections.push({
      title: currentTitle,
      body: currentBody.join("\n").trim(),
    });
  }

  // Fallback für unstrukturierte Texte / Transkripte ohne Überschriften
  if (sections.length === 0) {
    const paragraphs = normalized
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter((p) => p.length >= 40);

    for (let i = 0; i < paragraphs.length && i < 8; i++) {
      const p = paragraphs[i];
      const firstSentence = p.split(/[.!?]/)[0]?.trim() ?? "";
      const shortTitle =
        firstSentence.length > 52
          ? `${firstSentence.slice(0, 49).trim()}…`
          : firstSentence || `Abschnitt ${i + 1}`;
      sections.push({ title: shortTitle, body: p });
    }
  }

  return sections.slice(0, 12);
}

export function extractCardsFromText(
  rawText: string,
  fileName: string
): ExtractedCardDraft[] {
  const sections = splitIntoSections(rawText);

  return sections.map((section, index) => {
    const cleanBody = section.body.replace(/^[-*]\s+/gm, "").trim();
    const keywords = extractKeywordsFromText(cleanBody, section.title);

    return {
      id: `draft-${index}-${section.title.slice(0, 12)}`,
      selected: true,
      topic: section.title,
      prompt: `Erkläre „${section.title}“ in eigenen Worten – worum geht es und warum ist das in der Praxis relevant?`,
      referenceAnswer: cleanBody,
      keywords,
      sourceExcerpt: `${fileName} · Abschnitt ${index + 1}`,
    };
  });
}

export const SAMPLE_LECTURE_MD = `# VL 05 – Subnetting & Routing (Netzwerktechnik)

## Subnetzmaske & CIDR-Notation
Die Subnetzmaske trennt eine IPv4-Adresse in den Netzanteil und den Hostanteil. Mit der CIDR-Notation wie /24 wird angegeben, wie viele führende Bits zum Netzanteil gehören. Dadurch lassen sich große Netze flexibel in kleinere Subnetze aufteilen, statt starr an alte Netzklassen gebunden zu sein.

## Default Gateway & Routing-Tabelle
Wenn ein Endgerät ein Paket an eine IP-Adresse außerhalb des eigenen Subnetzes senden möchte, schickt es die Daten an das Default Gateway (meist ein Router). Der Router prüft in seiner Routing-Tabelle nach dem Prinzip Longest Prefix Match, über welche Schnittstelle das Paket als Nächstes weitergeleitet wird.

## NAT (Network Address Translation)
Weil öffentliche IPv4-Adressen knapp sind, übersetzt NAT private lokale Adressen (z. B. 192.168.x.x) an der Grenze zum Internet in eine gemeinsame öffentliche IP-Adresse. Bei PAT (Port Address Translation) werden zusätzlich Portnummern in einer Übersetzungstabelle gespeichert, damit Antworten wieder dem richtigen Client im LAN zugeordnet werden können.`;

export const SAMPLE_MEETING_VTT = `WEBVTT

00:00:04.000 --> 00:00:18.500
# Sprint-Review & Architektur-Besprechung (Interhydraulik IT)

00:00:19.000 --> 00:00:46.000
## Reverse Proxy & TLS-Terminierung
In unserer Besprechung haben wir festgehalten, dass alle internen Web-Services hinter einem Reverse Proxy laufen. Der Proxy übernimmt die TLS-Terminierung mit zentralen Zertifikaten, filtert Anfragen und leitet Traffic erst danach per internem HTTP an die jeweiligen Container weiter.

00:00:47.000 --> 00:01:15.000
## 3-2-1-Backup-Regel
Für produktive Datenbanken gilt die 3-2-1-Regel: Es existieren mindestens drei Kopien der Daten auf zwei unterschiedlichen Speichermedien, davon mindestens eine Kopie räumlich getrennt als Offsite- oder Immutable-Backup gegen Ransomware. Regelmäßige Restore-Tests sind Pflicht, weil ein ungeprüftes Backup im Ernstfall wertlos ist.`;