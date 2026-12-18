"use client";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { countWords, evaluateCardExplanation } from "../lib/evaluator";
import { previewIntervals } from "../lib/sm2";
import type {
  Card,
  Deck,
  EvaluationResult,
  ReviewRating,
} from "../types/anki";

interface StudySessionProps {
  title: string;
  initialQueue: Card[];
  decksById: Record<string, Deck>;
  onRateCard: (cardId: string, rating: ReviewRating) => void;
  onExit: () => void;
}

const RATING_CONFIG: {
  rating: ReviewRating;
  keyHint: string;
  label: string;
  classes: string;
}[] = [
  {
    rating: "again",
    keyHint: "1",
    label: "Nochmal",
    classes:
      "border-red-200 bg-red-50 text-red-800 hover:bg-red-100 hover:border-red-300",
  },
  {
    rating: "hard",
    keyHint: "2",
    label: "Schwer",
    classes:
      "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 hover:border-amber-300",
  },
  {
    rating: "good",
    keyHint: "3",
    label: "Gut",
    classes:
      "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 hover:border-emerald-300",
  },
  {
    rating: "easy",
    keyHint: "4",
    label: "Einfach",
    classes:
      "border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 hover:border-blue-300",
  },
];

export default function StudySession({
  title,
  initialQueue,
  decksById,
  onRateCard,
  onExit,
}: StudySessionProps) {
  const [queue, setQueue] = useState<Card[]>(initialQueue);
  const [completedCount, setCompletedCount] = useState(0);
  const [explanation, setExplanation] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);

  const currentCard = queue[0] ?? null;
  const currentDeck = currentCard ? decksById[currentCard.deckId] : undefined;
  const wordCount = countWords(explanation);
  const intervals = currentCard ? previewIntervals(currentCard) : null;

  const handleRevealAndCheck = useCallback(() => {
    if (!currentCard) return;
    if (explanation.trim().length > 0) {
      setEvaluation(evaluateCardExplanation(currentCard, explanation));
    } else {
      setEvaluation(null);
    }
    setRevealed(true);
  }, [currentCard, explanation]);

  const handleSelectRating = useCallback(
    (rating: ReviewRating) => {
      if (!currentCard) return;
      onRateCard(currentCard.id, rating);

      setQueue((prev) => {
        const [first, ...rest] = prev;
        if (!first) return [];
        // Wie bei Anki: "Nochmal" legt die Karte ans Ende der aktuellen Session
        if (rating === "again") {
          return [...rest, { ...first, repetitions: 0, intervalDays: 0 }];
        }
        return rest;
      });

      if (rating !== "again") {
        setCompletedCount((prev) => prev + 1);
      }

      setExplanation("");
      setEvaluation(null);
      setRevealed(false);
    },
    [currentCard, onRateCard]
  );

  useEffect(() => {
    function onWindowKeyDown(event: globalThis.KeyboardEvent) {
      if (!revealed || !currentCard) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) {
        return;
      }

      if (event.key === "1") handleSelectRating("again");
      if (event.key === "2") handleSelectRating("hard");
      if (event.key === "3") handleSelectRating("good");
      if (event.key === "4") handleSelectRating("easy");
    }

    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, [revealed, currentCard, handleSelectRating]);

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      handleRevealAndCheck();
    }
  }

  if (!currentCard) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 rounded-xl border border-[#E2E0D8] bg-white px-8 py-14 text-center">
        <span className="font-mono-code rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
          Session abgeschlossen
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Alle fälligen Karten in „{title}“ erledigt
        </h1>
        <p className="max-w-md text-sm text-zinc-600">
          Du hast {completedCount}{" "}
          {completedCount === 1 ? "Karte" : "Karten"} aktiv erklärt und nach
          Spaced Repetition neu terminiert.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          Zurück zu den Fächern
        </button>
      </div>
    );
  }

  const totalRemaining = queue.length;
  const progressPercent = Math.round(
    (completedCount / Math.max(1, completedCount + totalRemaining)) * 100
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      {/* Kopfzeile der Lernsession */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-[#D8D5CC] bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            ← Beenden
          </button>
          <div>
            <p className="text-sm font-semibold text-zinc-900">{title}</p>
            <p className="font-mono-code text-[11px] text-zinc-500">
              {currentDeck ? `${currentDeck.code} · ${currentDeck.name}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono-code text-xs text-zinc-600">
            Offen: <strong className="text-zinc-900">{totalRemaining}</strong> ·
            Erledigt: <strong className="text-emerald-700">{completedCount}</strong>
          </span>
        </div>
      </div>

      {/* Dünner Fortschrittsbalken */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E3DC]">
        <div
          className="h-full bg-zinc-900 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Hauptkarte */}
      <article className="rounded-xl border border-[#E2E0D8] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {/* Karten-Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE3] px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="font-mono-code rounded bg-[#F2F1EC] px-2 py-0.5 text-[11px] font-medium text-zinc-700">
              {currentCard.repetitions === 0 ? "NEU" : `WDH #${currentCard.repetitions}`}
            </span>
            <h2 className="text-sm font-semibold text-zinc-900">
              {currentCard.topic}
            </h2>
          </div>

          {currentCard.sourceName && (
            <span className="font-mono-code text-[11px] text-zinc-500">
              Quelle: {currentCard.sourceName}
            </span>
          )}
        </div>

        {/* Frage */}
        <div className="px-6 py-6">
          <p className="text-lg font-medium leading-snug text-zinc-900">
            {currentCard.prompt}
          </p>

          {/* Feynman-Eingabebereich */}
          {!revealed ? (
            <div className="mt-6 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <label htmlFor="feynman-answer" className="font-medium text-zinc-700">
                  Deine freie Erklärung (Feynman-Check)
                </label>
                <span className="font-mono-code">
                  {wordCount} {wordCount === 1 ? "Wort" : "Wörter"} · Strg+Enter
                </span>
              </div>

              <textarea
                id="feynman-answer"
                rows={6}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Erkläre das Thema kurz aus dem Kopf – oder klicke unten auf „Direkt aufdecken“ für klassisches Anki-Lernen..."
                className="w-full rounded-lg border border-[#D8D5CC] bg-[#FAFAF8] p-3.5 text-sm leading-relaxed text-zinc-900 placeholder-zinc-400 outline-none focus:border-zinc-900 focus:bg-white"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExplanation(currentCard.referenceAnswer)}
                  className="text-xs text-zinc-500 underline decoration-zinc-300 underline-offset-4 transition hover:text-zinc-800"
                >
                  Demo-Antwort zum Testen einfügen
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEvaluation(null);
                      setRevealed(true);
                    }}
                    className="rounded-lg border border-[#D8D5CC] bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                  >
                    Direkt aufdecken
                  </button>
                  <button
                    type="button"
                    onClick={handleRevealAndCheck}
                    disabled={wordCount === 0}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Erklärung prüfen & aufdecken
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Aufgedeckte Rückseite: Auswertung + Musterlösung + Anki-Bewertung */
            <div className="mt-6 flex flex-col gap-5 border-t border-[#ECEAE3] pt-5">
              {evaluation && (
                <div className="rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-code text-lg font-bold text-zinc-900">
                        {evaluation.score}%
                      </span>
                      <span className="text-xs text-zinc-600">
                        Begriffsabdeckung ({evaluation.matchedKeywords.length}/
                        {currentCard.keywords.length}) · {evaluation.wordCount}{" "}
                        Wörter
                      </span>
                    </div>
                    <span className="font-mono-code rounded border border-[#D8D5CC] bg-white px-2 py-0.5 text-[11px] text-zinc-700">
                      Vorschlag:{" "}
                      {
                        RATING_CONFIG.find(
                          (r) => r.rating === evaluation.suggestedRating
                        )?.label
                      }
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {evaluation.matchedKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="font-mono-code rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-800"
                      >
                        ✓ {kw}
                      </span>
                    ))}
                    {evaluation.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="font-mono-code rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-900"
                      >
                        Fehlt: {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Musterlösung / Vorlesungsauszug */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono-code text-xs uppercase tracking-wider text-zinc-500">
                    Musterlösung / Unterlagen-Auszug
                  </h3>
                  {currentCard.sourceExcerpt && (
                    <span className="text-xs text-zinc-400">
                      {currentCard.sourceExcerpt}
                    </span>
                  )}
                </div>
                <p className="rounded-lg border border-[#E2E0D8] bg-white p-4 text-sm leading-relaxed text-zinc-800">
                  {currentCard.referenceAnswer}
                </p>
              </div>

              {explanation.trim() && (
                <details className="text-xs text-zinc-600">
                  <summary className="cursor-pointer font-medium text-zinc-700">
                    Deine eingegebene Antwort vergleichen
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap rounded-lg border border-[#ECEAE3] bg-[#FAFAF8] p-3 leading-relaxed">
                    {explanation}
                  </p>
                </details>
              )}

              {/* Anki SM-2 Bewertungsleiste */}
              <div className="border-t border-[#ECEAE3] pt-4">
                <p className="mb-3 text-center text-xs text-zinc-500">
                  Wie sicher saß das Thema? (Tasten{" "}
                  <span className="font-mono-code">1–4</span>)
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {RATING_CONFIG.map((item) => {
                    const isSuggested =
                      evaluation?.suggestedRating === item.rating;
                    return (
                      <button
                        key={item.rating}
                        type="button"
                        onClick={() => handleSelectRating(item.rating)}
                        className={`flex flex-col items-center gap-0.5 rounded-lg border px-3 py-2.5 text-center transition ${
                          item.classes
                        } ${isSuggested ? "ring-2 ring-zinc-900 ring-offset-1" : ""}`}
                      >
                        <span className="text-xs font-semibold">
                          <span className="font-mono-code mr-1 opacity-60">
                            [{item.keyHint}]
                          </span>
                          {item.label}
                        </span>
                        <span className="font-mono-code text-[11px] opacity-80">
                          {intervals ? intervals[item.rating] : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}