"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  SAMPLE_LECTURE_MD,
  SAMPLE_MEETING_VTT,
  extractCardsFromText,
  readUploadedFile,
} from "../lib/parser";
import type { Deck, ExtractedCardDraft } from "../types/anki";

interface ImportViewProps {
  decks: Deck[];
  defaultDeckId: string;
  onImportCards: (
    targetDeckId: string,
    newDeckName: string | null,
    fileName: string,
    drafts: ExtractedCardDraft[]
  ) => void;
  onCancel: () => void;
}

export default function ImportView({
  decks,
  defaultDeckId,
  onImportCards,
  onCancel,
}: ImportViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState("Manuelle_Mitschrift.md");
  const [rawText, setRawText] = useState("");
  const [warning, setWarning] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ExtractedCardDraft[]>([]);
  const [targetMode, setTargetMode] = useState<"existing" | "new">("existing");
  const [selectedDeckId, setSelectedDeckId] = useState(
    defaultDeckId || decks[0]?.id || ""
  );
  const [newDeckName, setNewDeckName] = useState("");

  async function processFile(file: File) {
    setWarning(null);
    const outcome = await readUploadedFile(file);
    setFileName(outcome.fileName);
    setRawText(outcome.text);
    if (outcome.warning) setWarning(outcome.warning);

    if (outcome.text.trim()) {
      setDrafts(extractCardsFromText(outcome.text, outcome.fileName));
    } else {
      setDrafts([]);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleLoadSample(type: "lecture" | "meeting") {
    setWarning(null);
    if (type === "lecture") {
      const name = "VL05_Subnetting_Routing.md";
      setFileName(name);
      setRawText(SAMPLE_LECTURE_MD);
      setDrafts(extractCardsFromText(SAMPLE_LECTURE_MD, name));
      setSelectedDeckId("deck-net");
      setTargetMode("existing");
    } else {
      const name = "Meeting_Architektur_2026-12.vtt";
      setFileName(name);
      setRawText(SAMPLE_MEETING_VTT);
      setDrafts(extractCardsFromText(SAMPLE_MEETING_VTT, name));
      setSelectedDeckId("deck-sec");
      setTargetMode("existing");
    }
  }

  function handleExtractFromTextarea() {
    if (!rawText.trim()) return;
    setDrafts(extractCardsFromText(rawText, fileName));
  }

  function toggleDraft(id: string) {
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, selected: !d.selected } : d))
    );
  }

  function updateDraftField(
    id: string,
    field: "topic" | "prompt" | "referenceAnswer",
    value: string
  ) {
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: value } : d))
    );
  }

  function updateDraftKeywords(id: string, rawKeywords: string) {
    const parsed = rawKeywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, keywords: parsed } : d))
    );
  }

  const selectedCount = drafts.filter((d) => d.selected).length;

  function handleConfirmImport() {
    const chosen = drafts.filter((d) => d.selected);
    if (chosen.length === 0) return;

    if (targetMode === "new" && newDeckName.trim().length < 2) {
      setWarning("Bitte gib einen Namen für das neue Fach/Deck ein.");
      return;
    }

    onImportCards(
      selectedDeckId,
      targetMode === "new" ? newDeckName.trim() : null,
      fileName,
      chosen
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E0D8] pb-5">
        <div>
          <p className="font-mono-code text-xs uppercase tracking-wider text-zinc-500">
            Unterlagen & Mitschriften
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            Vorlesung oder Besprechung importieren
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Lade Skripte, Markdown-Notizen oder Meeting-Transkripte hoch.
            Erklärbar zerlegt die Abschnitte automatisch in lernbare
            Feynman-Karten.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[#D8D5CC] bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
        >
          Zurück zur Übersicht
        </button>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-6 transition ${
          isDragging
            ? "border-[#1D4ED8] bg-blue-50/50"
            : "border-[#D4D1C7] bg-white"
        }`}
      >
        <div className="flex flex-col items-center justify-center gap-3 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2E0D8] bg-[#F6F5F0] font-mono-code text-sm font-semibold text-zinc-700">
            ↑
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-900">
              Datei hier ablegen oder auswählen
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Unterstützt: <span className="font-mono-code">.md</span>,{" "}
              <span className="font-mono-code">.txt</span>,{" "}
              <span className="font-mono-code">.vtt</span> /{" "}
              <span className="font-mono-code">.srt</span> (Teams/Zoom),{" "}
              <span className="font-mono-code">.csv</span>,{" "}
              <span className="font-mono-code">.pdf</span> (Text-PDF)
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.txt,.vtt,.srt,.csv,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
            >
              Datei vom Rechner wählen
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample("lecture")}
              className="rounded-lg border border-[#D8D5CC] bg-[#F6F5F0] px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-[#ECEAE3]"
            >
              Beispiel-Vorlesung laden (.md)
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample("meeting")}
              className="rounded-lg border border-[#D8D5CC] bg-[#F6F5F0] px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-[#ECEAE3]"
            >
              Beispiel-Besprechung laden (.vtt)
            </button>
          </div>
        </div>
      </div>

      {warning && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          {warning}
        </div>
      )}

      {/* Rohtext-Editor (auch für Copy-Paste aus PDF/PowerPoint) */}
      <div className="rounded-xl border border-[#E2E0D8] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label
              htmlFor="raw-import-text"
              className="text-sm font-semibold text-zinc-900"
            >
              Quelltext / Mitschrift
            </label>
            <p className="text-xs text-zinc-500">
              Quelle: <span className="font-mono-code">{fileName}</span> ·
              Überschriften mit <span className="font-mono-code">##</span> oder
              Nummerierungen (<span className="font-mono-code">1.</span>) werden
              automatisch als eigene Karten erkannt.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExtractFromTextarea}
            disabled={!rawText.trim()}
            className="rounded-lg border border-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-900 transition hover:bg-zinc-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Karten aus Text extrahieren
          </button>
        </div>

        <textarea
          id="raw-import-text"
          rows={7}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Oder kopiere hier direkt Notizen aus einer Vorlesung, PowerPoint-Folie oder Teams-Besprechung rein..."
          className="mt-3 w-full rounded-lg border border-[#E2E0D8] bg-[#FAFAF8] p-3 font-mono-code text-xs leading-relaxed text-zinc-800 outline-none focus:border-zinc-900"
        />
      </div>

      {/* Extrahierte Karten-Vorschau */}
      {drafts.length > 0 && (
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E0D8] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE3] pb-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                Erkannte Lernkarten ({selectedCount} von {drafts.length}{" "}
                ausgewählt)
              </h2>
              <p className="text-xs text-zinc-500">
                Du kannst Titel, Frage und Kernbegriffe vor dem Speichern direkt
                anpassen.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={targetMode}
                onChange={(e) =>
                  setTargetMode(e.target.value as "existing" | "new")
                }
                className="rounded-lg border border-[#D8D5CC] bg-[#FAFAF8] px-2.5 py-1.5 text-xs text-zinc-800"
              >
                <option value="existing">In bestehendes Fach</option>
                <option value="new">Neues Fach anlegen</option>
              </select>

              {targetMode === "existing" ? (
                <select
                  value={selectedDeckId}
                  onChange={(e) => setSelectedDeckId(e.target.value)}
                  className="rounded-lg border border-[#D8D5CC] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900"
                >
                  {decks.map((deck) => (
                    <option key={deck.id} value={deck.id}>
                      {deck.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={newDeckName}
                  onChange={(e) => setNewDeckName(e.target.value)}
                  placeholder="Name des neuen Fachs..."
                  className="rounded-lg border border-[#D8D5CC] bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                />
              )}

              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={selectedCount === 0}
                className="rounded-lg bg-[#1D4ED8] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#1E40AF] disabled:opacity-40"
              >
                {selectedCount} {selectedCount === 1 ? "Karte" : "Karten"}{" "}
                übernehmen
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {drafts.map((draft, idx) => (
              <div
                key={draft.id}
                className={`rounded-lg border p-4 transition ${
                  draft.selected
                    ? "border-[#D8D5CC] bg-[#FAFAF8]"
                    : "border-[#ECEAE3] bg-zinc-50/50 opacity-55"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={draft.selected}
                    onChange={() => toggleDraft(draft.id)}
                    className="mt-1 h-4 w-4 accent-zinc-900"
                  />
                  <div className="flex flex-1 flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={draft.topic}
                        onChange={(e) =>
                          updateDraftField(draft.id, "topic", e.target.value)
                        }
                        className="flex-1 rounded border border-transparent bg-transparent text-sm font-semibold text-zinc-900 outline-none focus:border-[#D8D5CC] focus:bg-white focus:px-2"
                      />
                      <span className="font-mono-code text-[11px] text-zinc-400">
                        #{idx + 1} · {draft.sourceExcerpt}
                      </span>
                    </div>

                    <input
                      type="text"
                      value={draft.prompt}
                      onChange={(e) =>
                        updateDraftField(draft.id, "prompt", e.target.value)
                      }
                      className="w-full rounded border border-[#E2E0D8] bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none focus:border-zinc-900"
                    />

                    <textarea
                      rows={2}
                      value={draft.referenceAnswer}
                      onChange={(e) =>
                        updateDraftField(
                          draft.id,
                          "referenceAnswer",
                          e.target.value
                        )
                      }
                      className="w-full rounded border border-[#E2E0D8] bg-white px-2.5 py-1.5 text-xs leading-relaxed text-zinc-600 outline-none focus:border-zinc-900"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-[11px] text-zinc-500">
                        Kernbegriffe:
                      </span>
                      <input
                        type="text"
                        value={draft.keywords.join(", ")}
                        onChange={(e) =>
                          updateDraftKeywords(draft.id, e.target.value)
                        }
                        className="flex-1 rounded border border-[#E2E0D8] bg-white px-2 py-1 font-mono-code text-[11px] text-zinc-700 outline-none focus:border-zinc-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}