import type { Card, EvaluationResult, ReviewRating } from "../types/anki";

const EXAMPLE_MARKERS = [
  "zum beispiel",
  "z. b.",
  "z.b.",
  "beispielsweise",
  "beispiel",
  "ähnlich wie",
  "wie wenn",
  "stell dir vor",
];

const REASONING_MARKERS = [
  "weil",
  "deshalb",
  "darum",
  "damit",
  "dadurch",
  "sodass",
  "so dass",
  "daher",
  "bedeutet",
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(text: string, keyword: string): boolean {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized) return false;
  const escaped = escapeRegExp(normalized);
  const endBoundary = normalized.length <= 3 ? "([^\\p{L}\\p{N}]|$)" : "";
  const regex = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}${endBoundary}`, "iu");
  return regex.test(text);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function evaluateCardExplanation(
  card: Card,
  explanation: string
): EvaluationResult {
  const normalized = explanation.toLowerCase();
  const wordCount = countWords(explanation);
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of card.keywords) {
    if (matchesKeyword(normalized, kw)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const hasExample = EXAMPLE_MARKERS.some((marker) =>
    normalized.includes(marker)
  );
  const hasReasoning = REASONING_MARKERS.some((marker) =>
    normalized.includes(marker)
  );

  let score = 0;
  if (card.keywords.length > 0) {
    const keywordRatio = matchedKeywords.length / card.keywords.length;
    score = Math.round(keywordRatio * 85);
    if (hasExample) score += 8;
    if (hasReasoning) score += 7;
    score = Math.min(100, score);
  } else {
    if (wordCount >= 15) score += 40;
    if (wordCount >= 35) score += 20;
    if (hasExample) score += 20;
    if (hasReasoning) score += 20;
  }

  let suggestedRating: ReviewRating = "again";
  if (score >= 85) {
    suggestedRating = "easy";
  } else if (score >= 60) {
    suggestedRating = "good";
  } else if (score >= 35) {
    suggestedRating = "hard";
  }

  const understood = score >= 60;

  return {
    score,
    understood,
    verdict: understood
      ? "Verstanden (lokaler Check)"
      : "Noch Lücken vorhanden (lokaler Check)",
    feedback: understood
      ? "Die wichtigsten Kernbegriffe sind abgedeckt. Hinterlege einen GEMINI_API_KEY für eine tiefere KI-Fehleranalyse."
      : "Es fehlen noch zentrale Begriffe aus der Musterlösung. Vergleiche deine Antwort unten und versuche es erneut.",
    matchedKeywords,
    missingKeywords,
    misconceptions: [],
    followUpQuestion: `Kannst du „${card.topic}“ noch an einem konkreten Praxisbeispiel aus dem Alltag erklären?`,
    wordCount,
    suggestedRating,
    mode: "local",
  };
}