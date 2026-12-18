"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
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

// Minimale Typen für die Browser Web Speech API (damit TypeScript sauber baut)
interface BrowserSpeechEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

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
  const [interimTranscript, setInterimTranscript] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);

  // Sprachmemo-Status
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const currentCard = queue[0] ?? null;
  const currentDeck = currentCard ? decksById[currentCard.deckId] : undefined;
  const fullText = `${explanation} ${interimTranscript}`.trim();
  const wordCount = countWords(fullText);
  const intervals = currentCard ? previewIntervals(currentCard) : null;

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignorieren
      }
      recognitionRef.current = null;
    }
    setIsRecording(false);
    setInterimTranscript("");
  }, []);

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  function toggleRecording() {
    setSpeechError(null);
    if (isRecording) {
      stopRecording();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setSpeechError(
        "Dein Browser unterstützt keine direkte Spracheingabe. Nutze Chrome, Edge oder Safari."
      );
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = "de-DE";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: BrowserSpeechEvent) => {
      let finalChunk = "";
      let interimChunk = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript ?? "";
        if (event.results[i].isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk.trim()) {
        setExplanation((prev) =>
          prev.trim() ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()
        );
      }
      setInterimTranscript(interimChunk);
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setSpeechError(
          "Mikrofonzugriff wurde blockiert. Bitte erlaube das Mikrofon in den Browser-Einstellungen."
        );
      } else if (event.error !== "aborted") {
        setSpeechError(`Sprachaufnahme gestoppt (${event.error}).`);
      }
      setIsRecording(false);
      setInterimTranscript("");
    };

    recognition.onend = () => {
      setIsRecording(false);
      setInterimTranscript("");
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  }

  const handleAnalyzeAndReveal = useCallback(async () => {
    if (!currentCard || isAnalyzing) return;
    stopRecording();

    const textToEvaluate = fullText.trim();
    if (!textToEvaluate) {
      setEvaluation(null);
      setRevealed(true);
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          card: currentCard,
          explanation: textToEvaluate,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as EvaluationResult;
        setEvaluation(data);
      } else {
        setEvaluation(evaluateCardExplanation(currentCard, textToEvaluate));
      }
    } catch {
      setEvaluation(evaluateCardExplanation(currentCard, textToEvaluate));
    } finally {
      setIsAnalyzing(false);
      setRevealed(true);
    }
  }, [currentCard, fullText, isAnalyzing, stopRecording]);

  const handleSelectRating = useCallback(
    (rating: ReviewRating) => {
      if (!currentCard) return;
      stopRecording();
      onRateCard(currentCard.id, rating);

      setQueue((prev) => {
        const [first, ...rest] = prev;
        if (!first) return [];
        if (rating === "again") {
          return [...rest, { ...first, repetitions: 0, intervalDays: 0 }];
        }
        return rest;
      });

      if (rating !== "again") {
        setCompletedCount((prev) => prev + 1);
      }

      setExplanation("");
      setInterimTranscript("");
      setEvaluation(null);
      setRevealed(false);
    },
    [currentCard, onRateCard, stopRecording]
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
      void handleAnalyzeAndReveal();
    }
  }

  function formatSeconds(sec: number): string {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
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
  const suggestedMeta = evaluation
    ? RATING_CONFIG.find((r) => r.rating === evaluation.suggestedRating)
    : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      {/* Kopfzeile */}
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

        <span className="font-mono-code text-xs text-zinc-600">
          Offen: <strong className="text-zinc-900">{totalRemaining}</strong> ·
          Erledigt: <strong className="text-emerald-700">{completedCount}</strong>
        </span>
      </div>

      {/* Fortschrittsbalken */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E3DC]">
        <div
          className="h-full bg-zinc-900 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Lernkarte */}
      <article className="rounded-xl border border-[#E2E0D8] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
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

        <div className="px-6 py-6">
          <p className="text-lg font-medium leading-snug text-zinc-900">
            {currentCard.prompt}
          </p>

          {!revealed ? (
            <div className="mt-6 flex flex-col gap-3">
              {/* Sprachmemo-Leiste */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={toggleRecording}
                    disabled={!speechSupported || isAnalyzing}
                    className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      isRecording
                        ? "bg-red-600 text-white hover:bg-red-700"
                        : "border border-[#D8D5CC] bg-white text-zinc-800 hover:bg-zinc-100"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isRecording ? "animate-pulse bg-white" : "bg-red-500"
                      }`}
                    />
                    {isRecording
                      ? `Aufnahme stoppen (${formatSeconds(recordingSeconds)})`
                      : "Sprachmemo aufnehmen"}
                  </button>
                  <span className="text-xs text-zinc-500">
                    {isRecording
                      ? "Sprich einfach frei – Text erscheint live unten…"
                      : speechSupported
                        ? "Erkläre es laut per Mikrofon oder tippe unten."
                        : "Spracheingabe nur in Chrome/Edge/Safari verfügbar."}
                  </span>
                </div>
                <span className="font-mono-code text-[11px] text-zinc-500">
                  {wordCount} {wordCount === 1 ? "Wort" : "Wörter"}
                </span>
              </div>

              {speechError && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {speechError}
                </p>
              )}

              <textarea
                id="feynman-answer"
                rows={6}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Erkläre das Thema hier frei in eigenen Worten – oder nutze oben die Sprachmemo-Aufnahme..."
                className="w-full rounded-lg border border-[#D8D5CC] bg-[#FAFAF8] p-3.5 text-sm leading-relaxed text-zinc-900 placeholder-zinc-400 outline-none focus:border-zinc-900 focus:bg-white"
              />

              {interimTranscript && (
                <p className="rounded-md bg-blue-50/70 px-3 py-1.5 text-xs italic text-blue-900">
                  Live erkannt: „{interimTranscript}“
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExplanation(currentCard.referenceAnswer)}
                  className="text-xs text-zinc-500 underline decoration-zinc-300 underline-offset-4 transition hover:text-zinc-800"
                >
                  Demo-Antwort einfügen
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopRecording();
                      setEvaluation(null);
                      setRevealed(true);
                    }}
                    disabled={isAnalyzing}
                    className="rounded-lg border border-[#D8D5CC] bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                  >
                    Direkt aufdecken
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeAndReveal()}
                    disabled={wordCount === 0 || isAnalyzing}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isAnalyzing
                      ? "KI analysiert Verständnis…"
                      : "Mit KI prüfen & bewerten"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Aufgedeckte Rückseite mit KI-Urteil & Fehlinterpretationen */
            <div className="mt-6 flex flex-col gap-5 border-t border-[#ECEAE3] pt-5">
              {evaluation && (
                <div className="flex flex-col gap-4 rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] p-4">
                  {/* Automatisches Verständnis-Urteil */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                          evaluation.understood
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-red-200 bg-red-50 text-red-800"
                        }`}
                      >
                        {evaluation.understood ? "✓ Gewusst" : "✕ Noch unsicher"}
                      </span>
                      <span className="font-mono-code text-base font-bold text-zinc-900">
                        {evaluation.score}%
                      </span>
                      <span className="text-xs font-medium text-zinc-700">
                        {evaluation.verdict}
                      </span>
                    </div>

                    <span className="font-mono-code rounded border border-[#D8D5CC] bg-white px-2 py-0.5 text-[10px] text-zinc-500">
                      {evaluation.mode === "ai" ? "KI-Analyse" : "Lokaler Check"}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-zinc-700">
                    {evaluation.feedback}
                  </p>

                  {/* Fehlinterpretationen hervorheben */}
                  {evaluation.misconceptions.length > 0 && (
                    <div className="rounded-lg border border-red-200 bg-red-50/70 p-3.5">
                      <p className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-red-800">
                        Erkannte Fehlinterpretation / Korrektur
                      </p>
                      <ul className="mt-2 flex flex-col gap-1.5 text-xs leading-relaxed text-red-900">
                        {evaluation.misconceptions.map((item, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="shrink-0">!</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Getroffene & fehlende Punkte */}
                  {(evaluation.matchedKeywords.length > 0 ||
                    evaluation.missingKeywords.length > 0) && (
                    <div className="flex flex-wrap gap-1.5">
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
                  )}

                  {/* 1-Klick Übernahme der automatischen KI-Bewertung */}
                  {suggestedMeta && intervals && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E0D8] pt-3">
                      <p className="text-xs text-zinc-600">
                        Automatische Einschätzung:{" "}
                        <strong className="text-zinc-900">
                          {suggestedMeta.label} ({intervals[suggestedMeta.rating]})
                        </strong>
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectRating(suggestedMeta.rating)}
                        className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
                      >
                        KI-Bewertung übernehmen & weiter →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Musterlösung */}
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

              {evaluation?.followUpQuestion && (
                <div className="rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] px-4 py-3 text-xs text-zinc-700">
                  <span className="font-mono-code font-semibold text-zinc-500">
                    VERTIEFUNGSFRAGE:{" "}
                  </span>
                  {evaluation.followUpQuestion}
                </div>
              )}

              {/* Manuelle Anki-Bewertung (falls man die KI überschreiben will) */}
              <div className="border-t border-[#ECEAE3] pt-4">
                <p className="mb-3 text-center text-xs text-zinc-500">
                  Oder manuell bewerten (Tasten{" "}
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