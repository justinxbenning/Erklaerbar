"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import ImportView from "../components/ImportView";
import StudySession from "../components/StudySession";
import { SEED_CARDS, SEED_DECKS } from "../data/seedData";
import { getCardStatus, isCardDue, reviewCard } from "../lib/sm2";
import type {
  Card,
  DailyActivity,
  Deck,
  ExtractedCardDraft,
  ReviewRating,
} from "../types/anki";

const STORAGE_KEY = "erklaerbar_workspace_v2";

type WorkspaceView = "dashboard" | "deck" | "study" | "import";

interface StoredWorkspace {
  decks: Deck[];
  cards: Card[];
  activity: DailyActivity[];
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function Home() {
  const [decks, setDecks] = useState<Deck[]>(SEED_DECKS);
  const [cards, setCards] = useState<Card[]>(SEED_CARDS);
  const [activity, setActivity] = useState<DailyActivity[]>([]);
  const [nowMs, setNowMs] = useState<number>(Date.parse("2026-12-18T12:00:00Z"));
  const [hydrated, setHydrated] = useState(false);

  const [view, setView] = useState<WorkspaceView>("dashboard");
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [studyDeckId, setStudyDeckId] = useState<string | "all">("all");
  const [studySeed, setStudySeed] = useState(0);

  // Neues Deck Formular
  const [showNewDeckForm, setShowNewDeckForm] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");
  const [newDeckCode, setNewDeckCode] = useState("");

  // Neue Karte Formular (in der Deck-Ansicht)
  const [showNewCardForm, setShowNewCardForm] = useState(false);
  const [cardTopic, setCardTopic] = useState("");
  const [cardPrompt, setCardPrompt] = useState("");
  const [cardReference, setCardReference] = useState("");
  const [cardKeywords, setCardKeywords] = useState("");

  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredWorkspace;
        if (Array.isArray(parsed.decks) && Array.isArray(parsed.cards)) {
          setDecks(parsed.decks);
          setCards(parsed.cards);
          setActivity(Array.isArray(parsed.activity) ? parsed.activity : []);
        }
      }
    } catch {
      // Fallback auf Seed-Daten
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: StoredWorkspace = { decks, cards, activity };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignorieren
    }
  }, [decks, cards, activity, hydrated]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3500);
  }

  const decksById = useMemo(() => {
    const map: Record<string, Deck> = {};
    for (const deck of decks) map[deck.id] = deck;
    return map;
  }, [decks]);

  const stats = useMemo(() => {
    let dueTotal = 0;
    let newTotal = 0;
    let masteredTotal = 0;
    const dueByDeck: Record<string, number> = {};
    const totalByDeck: Record<string, number> = {};

    for (const card of cards) {
      totalByDeck[card.deckId] = (totalByDeck[card.deckId] ?? 0) + 1;
      const status = getCardStatus(card);
      if (status === "new") newTotal += 1;
      if (status === "mastered") masteredTotal += 1;
      if (isCardDue(card, nowMs)) {
        dueTotal += 1;
        dueByDeck[card.deckId] = (dueByDeck[card.deckId] ?? 0) + 1;
      }
    }

    const todayKey = getTodayKey();
    const reviewedToday =
      activity.find((entry) => entry.date === todayKey)?.reviews ?? 0;

    return {
      dueTotal,
      newTotal,
      masteredTotal,
      dueByDeck,
      totalByDeck,
      reviewedToday,
    };
  }, [cards, nowMs, activity]);

  function startStudy(deckId: string | "all") {
    const currentNow = Date.now();
    setNowMs(currentNow);
    setStudyDeckId(deckId);
    setStudySeed((prev) => prev + 1);
    setView("study");
  }

  const studyQueue = useMemo(() => {
    return cards.filter((card) => {
      const matchesDeck = studyDeckId === "all" || card.deckId === studyDeckId;
      return matchesDeck && isCardDue(card, nowMs);
    });
  }, [cards, studyDeckId, nowMs]);

  function handleRateCard(cardId: string, rating: ReviewRating) {
    const reviewTime = Date.now();
    setCards((prev) =>
      prev.map((card) =>
        card.id === cardId ? reviewCard(card, rating, reviewTime) : card
      )
    );

    const today = getTodayKey();
    setActivity((prev) => {
      const exists = prev.some((item) => item.date === today);
      if (exists) {
        return prev.map((item) =>
          item.date === today ? { ...item, reviews: item.reviews + 1 } : item
        );
      }
      return [...prev.slice(-29), { date: today, reviews: 1 }];
    });
  }

  function handleCreateDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newDeckName.trim().length < 2) return;

    const created: Deck = {
      id: `deck-${Date.now()}`,
      name: newDeckName.trim(),
      code:
        newDeckCode.trim().toUpperCase() ||
        newDeckName.trim().slice(0, 3).toUpperCase(),
      description: "Eigenes Lernfach",
      createdAt: new Date().toISOString(),
    };

    setDecks((prev) => [...prev, created]);
    setNewDeckName("");
    setNewDeckCode("");
    setShowNewDeckForm(false);
    setActiveDeckId(created.id);
    setView("deck");
    showToast(`Fach „${created.name}“ angelegt.`);
  }

  function handleCreateCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeDeckId || !cardTopic.trim() || !cardPrompt.trim()) return;

    const parsedKeywords = cardKeywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);

    const created: Card = {
      id: `card-${Date.now()}`,
      deckId: activeDeckId,
      topic: cardTopic.trim(),
      prompt: cardPrompt.trim(),
      referenceAnswer:
        cardReference.trim() ||
        "Keine Musterlösung hinterlegt – nutze deine eigenen Unterrichtsnotizen zum Abgleich.",
      keywords: parsedKeywords,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      dueAt: new Date().toISOString(),
      lastReviewedAt: null,
    };

    setCards((prev) => [created, ...prev]);
    setCardTopic("");
    setCardPrompt("");
    setCardReference("");
    setCardKeywords("");
    setShowNewCardForm(false);
    setNowMs(Date.now());
    showToast(`Karte „${created.topic}“ hinzugefügt.`);
  }

  function handleDeleteCard(cardId: string) {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
  }

  function handleImportCards(
    targetDeckId: string,
    createdDeckName: string | null,
    fileName: string,
    drafts: ExtractedCardDraft[]
  ) {
    let finalDeckId = targetDeckId;

    if (createdDeckName) {
      const newDeck: Deck = {
        id: `deck-${Date.now()}`,
        name: createdDeckName,
        code: createdDeckName.slice(0, 3).toUpperCase(),
        description: `Importiert aus ${fileName}`,
        createdAt: new Date().toISOString(),
      };
      setDecks((prev) => [...prev, newDeck]);
      finalDeckId = newDeck.id;
    }

    const nowIso = new Date().toISOString();
    const newCards: Card[] = drafts.map((draft, idx) => ({
      id: `card-imp-${Date.now()}-${idx}`,
      deckId: finalDeckId,
      topic: draft.topic,
      prompt: draft.prompt,
      referenceAnswer: draft.referenceAnswer,
      keywords: draft.keywords,
      sourceName: fileName,
      sourceExcerpt: draft.sourceExcerpt,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      dueAt: nowIso,
      lastReviewedAt: null,
    }));

    setCards((prev) => [...newCards, ...prev]);
    setNowMs(Date.now());
    setActiveDeckId(finalDeckId);
    setView("deck");
    showToast(
      `${newCards.length} ${
        newCards.length === 1 ? "Karte" : "Karten"
      } aus ${fileName} importiert.`
    );
  }

  function handleResetDemo() {
    setDecks(SEED_DECKS);
    setCards(SEED_CARDS);
    setActivity([]);
    setNowMs(Date.now());
    setActiveDeckId(null);
    setView("dashboard");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorieren
    }
    showToast("Demo-Datenbank auf Ausgangszustand zurückgesetzt.");
  }

  const activeDeck = activeDeckId ? decksById[activeDeckId] : null;
  const activeDeckCards = useMemo(
    () => (activeDeckId ? cards.filter((c) => c.deckId === activeDeckId) : []),
    [cards, activeDeckId]
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Linke Sidebar (Anki / Workspace Navigation) */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#E2E0D8] bg-[#ECEAE3]/70 md:w-64 md:border-b-0 md:border-r">
        <div className="flex flex-col gap-6 p-4">
          {/* Brand */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setActiveDeckId(null);
                setView("dashboard");
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 font-mono-code text-xs font-semibold text-[#F6F5F0]">
                E
              </span>
              <div>
                <span className="block text-sm font-semibold tracking-tight text-zinc-900">
                  Erklärbar
                </span>
                <span className="block font-mono-code text-[10px] text-zinc-500">
                  SM-2 · FEYNMAN
                </span>
              </div>
            </button>
          </div>

          {/* Primäre Navigation */}
          <nav className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveDeckId(null);
                setView("dashboard");
              }}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition ${
                view === "dashboard"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
              }`}
            >
              <span>Übersicht & Fächer</span>
              <span className="font-mono-code text-[11px] text-zinc-500">
                {decks.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => startStudy("all")}
              disabled={stats.dueTotal === 0}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition disabled:opacity-45 ${
                view === "study" && studyDeckId === "all"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
              }`}
            >
              <span>Heute fällig</span>
              <span className="font-mono-code rounded bg-[#1D4ED8]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                {stats.dueTotal}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setView("import")}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition ${
                view === "import"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
              }`}
            >
              <span>Unterlage importieren</span>
              <span className="font-mono-code text-[11px] text-zinc-500">↑</span>
            </button>
          </nav>

          {/* Fächer-Liste */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono-code text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Meine Fächer
              </span>
              <button
                type="button"
                onClick={() => setShowNewDeckForm((prev) => !prev)}
                className="font-mono-code text-xs text-zinc-600 hover:text-zinc-900"
                title="Neues Fach anlegen"
              >
                + Neu
              </button>
            </div>

            {showNewDeckForm && (
              <form
                onSubmit={handleCreateDeck}
                className="flex flex-col gap-2 rounded-lg border border-[#D8D5CC] bg-white p-2.5"
              >
                <input
                  type="text"
                  value={newDeckName}
                  onChange={(e) => setNewDeckName(e.target.value)}
                  placeholder="z. B. Betriebssysteme"
                  className="rounded border border-[#E2E0D8] px-2 py-1 text-xs outline-none focus:border-zinc-900"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newDeckCode}
                    onChange={(e) => setNewDeckCode(e.target.value)}
                    placeholder="Kürzel (OS)"
                    className="w-24 rounded border border-[#E2E0D8] px-2 py-1 font-mono-code text-[11px] outline-none focus:border-zinc-900"
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-zinc-800"
                  >
                    Anlegen
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-0.5">
              {decks.map((deck) => {
                const due = stats.dueByDeck[deck.id] ?? 0;
                const isSelected = view === "deck" && activeDeckId === deck.id;
                return (
                  <button
                    key={deck.id}
                    type="button"
                    onClick={() => {
                      setActiveDeckId(deck.id);
                      setShowNewCardForm(false);
                      setView("deck");
                    }}
                    className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs transition ${
                      isSelected
                        ? "bg-white font-medium text-zinc-900 shadow-xs"
                        : "text-zinc-700 hover:bg-white/60"
                    }`}
                  >
                    <span className="truncate pr-2">{deck.name}</span>
                    <span
                      className={`font-mono-code text-[11px] ${
                        due > 0 ? "font-semibold text-[#1D4ED8]" : "text-zinc-400"
                      }`}
                    >
                      {due}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="flex items-center justify-between border-t border-[#DFDDD5] px-4 py-3 text-[11px] text-zinc-500">
          <button
            type="button"
            onClick={handleResetDemo}
            className="transition hover:text-zinc-900"
          >
            Demo zurücksetzen
          </button>
          <a
            href="https://github.com/justinxbenning/Erklaerbar"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono-code transition hover:text-zinc-900"
          >
            GitHub ↗
          </a>
        </div>
      </aside>

      {/* Hauptarbeitsbereich */}
      <main className="flex-1 px-5 py-7 sm:px-10 sm:py-9">
        {toast && (
          <div className="mx-auto mb-5 max-w-4xl rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-medium text-zinc-800 shadow-xs">
            {toast}
          </div>
        )}

        {/* ANSICHT 1: DASHBOARD / FÄCHERÜBERSICHT */}
        {view === "dashboard" && (
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-7">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E0D8] pb-5">
              <div>
                <p className="font-mono-code text-xs uppercase tracking-wider text-zinc-500">
                  Lern-Workspace
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
                  Deine Fächer & fälligen Themen
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setView("import")}
                  className="rounded-lg border border-[#D8D5CC] bg-white px-4 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50"
                >
                  ↑ Vorlesung / Meeting hochladen
                </button>
                <button
                  type="button"
                  onClick={() => startStudy("all")}
                  disabled={stats.dueTotal === 0}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Alle fälligen lernen ({stats.dueTotal})
                </button>
              </div>
            </header>

            {/* Kompakte Kennzahlen-Leiste */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E2E0D8] bg-white p-4">
                <p className="text-xs text-zinc-500">Heute fällig</p>
                <p className="font-mono-code mt-1 text-2xl font-semibold text-[#1D4ED8]">
                  {stats.dueTotal}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E0D8] bg-white p-4">
                <p className="text-xs text-zinc-500">Heute wiederholt</p>
                <p className="font-mono-code mt-1 text-2xl font-semibold text-zinc-900">
                  {stats.reviewedToday}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E0D8] bg-white p-4">
                <p className="text-xs text-zinc-500">Karten gesamt</p>
                <p className="font-mono-code mt-1 text-2xl font-semibold text-zinc-900">
                  {cards.length}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E0D8] bg-white p-4">
                <p className="text-xs text-zinc-500">Gemeistert (14+ Tage)</p>
                <p className="font-mono-code mt-1 text-2xl font-semibold text-emerald-700">
                  {stats.masteredTotal}
                </p>
              </div>
            </section>

            {/* Anki-Deck-Tabelle */}
            <section className="overflow-hidden rounded-xl border border-[#E2E0D8] bg-white">
              <div className="grid grid-cols-12 border-b border-[#ECEAE3] bg-[#FAFAF8] px-5 py-3 font-mono-code text-[11px] uppercase tracking-wider text-zinc-500">
                <div className="col-span-6 sm:col-span-6">Fach / Deck</div>
                <div className="col-span-2 text-right">Fällig</div>
                <div className="hidden text-right sm:col-span-2 sm:block">
                  Gesamt
                </div>
                <div className="col-span-4 text-right sm:col-span-2">
                  Aktion
                </div>
              </div>

              <div className="divide-y divide-[#ECEAE3]">
                {decks.map((deck) => {
                  const due = stats.dueByDeck[deck.id] ?? 0;
                  const total = stats.totalByDeck[deck.id] ?? 0;

                  return (
                    <div
                      key={deck.id}
                      className="grid grid-cols-12 items-center px-5 py-4 transition hover:bg-[#FAFAF8]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDeckId(deck.id);
                          setView("deck");
                        }}
                        className="col-span-6 pr-3 text-left sm:col-span-6"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono-code rounded bg-[#F2F1EC] px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                            {deck.code}
                          </span>
                          <span className="text-sm font-semibold text-zinc-900">
                            {deck.name}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                          {deck.description}
                        </p>
                      </button>

                      <div className="col-span-2 text-right font-mono-code text-sm font-semibold">
                        <span
                          className={
                            due > 0 ? "text-[#1D4ED8]" : "text-zinc-400"
                          }
                        >
                          {due}
                        </span>
                      </div>

                      <div className="hidden text-right font-mono-code text-xs text-zinc-500 sm:col-span-2 sm:block">
                        {total}
                      </div>

                      <div className="col-span-4 flex justify-end gap-2 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => startStudy(deck.id)}
                          disabled={due === 0}
                          className="rounded-md border border-[#D8D5CC] bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:border-zinc-900 hover:bg-zinc-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Lernen
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Hinweisbox zur Funktionsweise */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E0D8] bg-[#FAFAF8] px-5 py-4 text-xs text-zinc-600">
              <p className="max-w-xl leading-relaxed">
                <strong className="text-zinc-900">So funktioniert&apos;s:</strong>{" "}
                Lade deine Vorlesungsmitschrift oder ein Besprechungsprotokoll
                hoch, bearbeite die extrahierten Karten und erkläre fällige
                Themen in eigenen Worten. Der SM-2-Algorithmus plant die nächste
                Wiederholung automatisch ein.
              </p>
              <button
                type="button"
                onClick={() => setView("import")}
                className="shrink-0 font-medium text-[#1D4ED8] hover:underline"
              >
                Import testen →
              </button>
            </section>
          </div>
        )}

        {/* ANSICHT 2: DECK-DETAIL & KARTENVERWALTUNG */}
        {view === "deck" && activeDeck && (
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E0D8] pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-code rounded bg-[#ECEAE3] px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                    {activeDeck.code}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {activeDeckCards.length} Karten ·{" "}
                    {stats.dueByDeck[activeDeck.id] ?? 0} fällig
                  </span>
                </div>
                <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900">
                  {activeDeck.name}
                </h1>
                <p className="mt-0.5 text-sm text-zinc-600">
                  {activeDeck.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setView("import")}
                  className="rounded-lg border border-[#D8D5CC] bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  ↑ Aus Datei importieren
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewCardForm((prev) => !prev)}
                  className="rounded-lg border border-[#D8D5CC] bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  + Karte anlegen
                </button>
                <button
                  type="button"
                  onClick={() => startStudy(activeDeck.id)}
                  disabled={(stats.dueByDeck[activeDeck.id] ?? 0) === 0}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
                >
                  Jetzt lernen ({stats.dueByDeck[activeDeck.id] ?? 0})
                </button>
              </div>
            </header>

            {showNewCardForm && (
              <form
                onSubmit={handleCreateCard}
                className="flex flex-col gap-3 rounded-xl border border-[#D8D5CC] bg-white p-5"
              >
                <h2 className="text-sm font-semibold text-zinc-900">
                  Neue Lernkarte in „{activeDeck.name}“
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={cardTopic}
                    onChange={(e) => setCardTopic(e.target.value)}
                    placeholder="Thema / Titel (z. B. Deadlock)"
                    className="rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] px-3 py-2 text-xs outline-none focus:border-zinc-900 focus:bg-white"
                  />
                  <input
                    type="text"
                    value={cardKeywords}
                    onChange={(e) => setCardKeywords(e.target.value)}
                    placeholder="Kernbegriffe, kommagetrennt (z. B. Sperre, Zyklus)"
                    className="rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] px-3 py-2 font-mono-code text-xs outline-none focus:border-zinc-900 focus:bg-white"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={cardPrompt}
                  onChange={(e) => setCardPrompt(e.target.value)}
                  placeholder="Frage / Erklärauftrag (z. B. Wann entsteht ein Deadlock in einem Betriebssystem?)"
                  className="rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] px-3 py-2 text-xs outline-none focus:border-zinc-900 focus:bg-white"
                />
                <textarea
                  rows={3}
                  value={cardReference}
                  onChange={(e) => setCardReference(e.target.value)}
                  placeholder="Musterlösung oder Auszug aus deinen Unterlagen..."
                  className="rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] px-3 py-2 text-xs outline-none focus:border-zinc-900 focus:bg-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewCardForm(false)}
                    className="rounded-lg border border-[#D8D5CC] px-3.5 py-1.5 text-xs text-zinc-600"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                  >
                    Karte speichern
                  </button>
                </div>
              </form>
            )}

            {/* Kartenliste */}
            {activeDeckCards.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D1C7] bg-white p-10 text-center text-sm text-zinc-500">
                Dieses Fach hat noch keine Karten. Lege oben eine Karte an oder
                importiere ein Vorlesungsskript.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {activeDeckCards.map((card) => {
                  const due = isCardDue(card, nowMs);
                  const status = getCardStatus(card);
                  return (
                    <div
                      key={card.id}
                      className="rounded-xl border border-[#E2E0D8] bg-white p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-zinc-900">
                              {card.topic}
                            </span>
                            <span
                              className={`font-mono-code rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                due
                                  ? "bg-[#1D4ED8]/10 text-[#1D4ED8]"
                                  : status === "mastered"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-[#F2F1EC] text-zinc-600"
                              }`}
                            >
                              {due
                                ? "FÄLLIG"
                                : `IN ${Math.max(1, card.intervalDays)} TAGEN`}
                            </span>
                            {card.sourceName && (
                              <span className="font-mono-code text-[11px] text-zinc-400">
                                {card.sourceName}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                            {card.prompt}
                          </p>
                          {card.keywords.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {card.keywords.map((kw) => (
                                <span
                                  key={kw}
                                  className="font-mono-code rounded bg-[#F6F5F0] px-2 py-0.5 text-[10px] text-zinc-600"
                                >
                                  {kw}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteCard(card.id)}
                          className="text-xs text-zinc-400 transition hover:text-red-600"
                          title="Karte löschen"
                        >
                          Entfernen
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ANSICHT 3: IMPORT */}
        {view === "import" && (
          <ImportView
            decks={decks}
            defaultDeckId={activeDeckId ?? decks[0]?.id ?? ""}
            onImportCards={handleImportCards}
            onCancel={() => setView(activeDeckId ? "deck" : "dashboard")}
          />
        )}

        {/* ANSICHT 4: LERNMODUS */}
        {view === "study" && (
          <StudySession
            key={`${studyDeckId}-${studySeed}`}
            title={
              studyDeckId === "all"
                ? "Alle fälligen Fächer"
                : decksById[studyDeckId]?.name ?? "Lernsession"
            }
            initialQueue={studyQueue}
            decksById={decksById}
            onRateCard={handleRateCard}
            onExit={() => {
              setNowMs(Date.now());
              setView(studyDeckId === "all" ? "dashboard" : "deck");
            }}
          />
        )}
      </main>
    </div>
  );
}