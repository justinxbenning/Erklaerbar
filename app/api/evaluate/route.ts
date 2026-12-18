import { NextResponse } from "next/server";
import { countWords, evaluateCardExplanation } from "../../../lib/evaluator";
import type { Card, EvaluationResult, ReviewRating } from "../../../types/anki";

interface EvaluateRequestBody {
  card: Card;
  explanation: string;
}

interface GeminiEvalPayload {
  score: number;
  understood: boolean;
  verdict: string;
  feedback: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  misconceptions: string[];
  followUpQuestion: string;
  suggestedRating: ReviewRating;
}

const VALID_RATINGS: ReviewRating[] = ["again", "hard", "good", "easy"];

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as EvaluateRequestBody;
    const { card, explanation } = body;

    if (!card || typeof explanation !== "string" || !explanation.trim()) {
      return NextResponse.json(
        { error: "Karte oder Erklärung fehlt." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const wordCount = countWords(explanation);

    // Fallback auf lokale Auswertung, falls kein API-Key konfiguriert ist
    if (!apiKey) {
      const localResult = evaluateCardExplanation(card, explanation);
      return NextResponse.json(localResult);
    }

    const prompt = `Du bist ein strenger, aber hilfreicher Informatik-Prüfer nach der Feynman-Methode.
Bewerte die Erklärung eines Lernenden anhand der Frage und der Musterlösung.
Achte besonders darauf, ob der Lernende das Konzept wirklich verstanden hat oder etwas FALSCH interpretiert / verwechselt hat.

THEMA: ${card.topic}
FRAGE: ${card.prompt}
MUSTERLÖSUNG: ${card.referenceAnswer}
KERNBEGRIFFE: ${card.keywords.join(", ")}

ANTWORT DES LERNENDEN (kann per Spracheingabe diktiert sein, ignoriere leichte Grammatik- oder Transkriptionsfehler):
"""
${explanation}
"""

Antworte AUSSCHLIESSLICH als gültiges JSON-Objekt mit genau diesem Schema:
{
  "score": number (0 bis 100),
  "understood": boolean (true nur wenn der Kern wirklich korrekt verstanden wurde),
  "verdict": string (kurzes Urteil, z. B. "Sicher verstanden", "Teilweise verstanden", "Fehlinterpretation erkannt"),
  "feedback": string (2-3 präzise Sätze auf Deutsch: was war gut, was fehlt, ggf. Korrektur),
  "matchedKeywords": string[] (welche Kernpunkte/Begriffe korrekt erklärt wurden),
  "missingKeywords": string[] (welche wichtigen Punkte fehlen),
  "misconceptions": string[] (konkrete inhaltliche Fehler oder Verwechslungen in der Antwort – leeres Array [], wenn nichts falsch war),
  "followUpQuestion": string (eine gezielte Rückfrage zum Vertiefen),
  "suggestedRating": "again" | "hard" | "good" | "easy"
}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!response.ok) {
      const fallback = evaluateCardExplanation(card, explanation);
      return NextResponse.json(fallback);
    }

    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawJson) {
      const fallback = evaluateCardExplanation(card, explanation);
      return NextResponse.json(fallback);
    }

    const parsed = JSON.parse(rawJson) as Partial<GeminiEvalPayload>;
    const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
    const rating: ReviewRating = VALID_RATINGS.includes(
      parsed.suggestedRating as ReviewRating
    )
      ? (parsed.suggestedRating as ReviewRating)
      : score >= 85
        ? "easy"
        : score >= 60
          ? "good"
          : score >= 35
            ? "hard"
            : "again";

    const result: EvaluationResult = {
      score,
      understood:
        typeof parsed.understood === "boolean" ? parsed.understood : score >= 60,
      verdict: parsed.verdict || (score >= 60 ? "Verstanden" : "Noch unsicher"),
      feedback: parsed.feedback || "Auswertung abgeschlossen.",
      matchedKeywords: Array.isArray(parsed.matchedKeywords)
        ? parsed.matchedKeywords
        : [],
      missingKeywords: Array.isArray(parsed.missingKeywords)
        ? parsed.missingKeywords
        : [],
      misconceptions: Array.isArray(parsed.misconceptions)
        ? parsed.misconceptions
        : [],
      followUpQuestion:
        parsed.followUpQuestion ||
        `Kannst du „${card.topic}“ an einem konkreten Beispiel erklären?`,
      wordCount,
      suggestedRating: rating,
      mode: "ai",
    };

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Auswertung fehlgeschlagen." },
      { status: 500 }
    );
  }
}