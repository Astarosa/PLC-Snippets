import { type ReactNode, useEffect, useRef, useState } from "react";
import { ChevronRightIcon, CloseIcon } from "../../components/icons";
import { inlineParts, type NoteItem, type ReleaseNotes } from "./release-notes";

/** Texte d'une note avec le `code` et les raccourcis clavier mis en forme. */
export function NoteText({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((part, i) => {
        const key = `${i}-${part.value}`;
        if (part.kind === "code")
          return (
            <code key={key} className="rounded bg-slate-800 px-1 font-mono text-[0.9em] text-slate-200">
              {part.value}
            </code>
          );
        if (part.kind === "kbd")
          return (
            <kbd
              key={key}
              className="rounded border border-slate-600 bg-slate-800 px-1 font-mono text-[0.85em] text-slate-200"
            >
              {part.value}
            </kbd>
          );
        return <span key={key}>{part.value}</span>;
      })}
    </>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * Panneau des nouveautés d'une mise à jour : un changement par ligne (titre en gras, détail
 * dépliable), les corrections à part, et les boutons de la notification en pied.
 */
export function ReleaseNotesPanel({
  notes,
  version,
  current,
  onClose,
  onLater,
  onInstall,
}: {
  notes: ReleaseNotes;
  version: string;
  current: string;
  onClose: () => void;
  onLater: () => void;
  onInstall: () => void;
}) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const closeRef = useRef<HTMLButtonElement>(null);
  const starred = notes.features.map((n, i) => ({ n, i })).filter(({ n }) => n.highlight && n.title);

  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  const reveal = (i: number) => {
    setOpen((prev) => new Set(prev).add(i));
    document.getElementById(`note-${i}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const counts = [
    notes.features.length > 0 && plural(notes.features.length, "nouveauté"),
    notes.fixes.length > 0 && plural(notes.fixes.length, "correction"),
  ].filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="release-notes-title"
        className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl"
      >
        <header className="space-y-3 border-b border-slate-800 px-6 pt-5 pb-4">
          <div className="flex items-start gap-4">
            <div className="flex-1">
              <h2 id="release-notes-title" className="text-lg font-semibold text-slate-100">
                Nouveautés de la v{version}
              </h2>
              <p className="text-sm text-slate-400">
                Installée : v{current}
                {counts.length > 0 && ` · ${counts.join(", ")}`}
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              aria-label="Fermer"
              className="rounded-md p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              onClick={onClose}
            >
              <CloseIcon />
            </button>
          </div>
          {starred.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400 text-xs">À essayer d'abord</span>
              {starred.map(({ n, i }) => (
                <button
                  key={i}
                  type="button"
                  className="max-w-64 truncate rounded-full bg-sky-950 px-2.5 py-1 font-semibold text-sky-300 text-xs hover:bg-sky-900"
                  title={n.title}
                  onClick={() => reveal(i)}
                >
                  {n.title}
                </button>
              ))}
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-4 pt-2 pb-5">
          {notes.intro && (
            <p className="px-3 pt-3 text-slate-300 text-sm">
              <NoteText text={notes.intro} />
            </p>
          )}
          {notes.features.length > 0 && (
            <Section label={`Nouveautés · ${notes.features.length}`}>
              {notes.features.map((note, i) => (
                <FeatureRow
                  key={note.text}
                  id={`note-${i}`}
                  note={note}
                  expanded={open.has(i)}
                  onToggle={() => toggle(i)}
                />
              ))}
            </Section>
          )}
          {notes.fixes.length > 0 && (
            <Section label={`Corrections · ${notes.fixes.length}`}>
              {notes.fixes.map((note) => (
                <li key={note.text} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                  <span className="mt-0.5 shrink-0 rounded bg-amber-950 px-1.5 py-px font-semibold text-[11px] text-amber-300">
                    Corrigé
                  </span>
                  <span className="text-slate-300">
                    <NoteText text={note.text} />
                  </span>
                </li>
              ))}
            </Section>
          )}
        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            className="rounded px-3 py-1.5 text-slate-300 text-sm hover:bg-slate-800"
            onClick={onLater}
          >
            Plus tard
          </button>
          <button
            type="button"
            className="rounded bg-sky-600 px-3 py-1.5 font-medium text-sm text-white hover:bg-sky-500"
            onClick={onInstall}
          >
            Mettre à jour vers v{version}
          </button>
        </footer>
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="pt-4">
      <h3 className="px-3 pb-1 font-bold text-[11px] text-slate-400 uppercase tracking-wider">{label}</h3>
      <ul>{children}</ul>
    </section>
  );
}

function FeatureRow({
  id,
  note,
  expanded,
  onToggle,
}: {
  id: string;
  note: NoteItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  // Sans titre ou sans détail, il n'y a rien à déplier : la note s'affiche en entier.
  if (!note.title || !note.detail) {
    return (
      <li id={id} className="scroll-mt-4 px-3 py-2.5 pl-[38px] text-sm">
        <span className={note.title ? "font-semibold text-slate-100" : "text-slate-300"}>
          <NoteText text={note.title || note.detail} />
        </span>
      </li>
    );
  }
  return (
    <li id={id} className="scroll-mt-4">
      <button
        type="button"
        aria-expanded={expanded}
        className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-800/60"
        onClick={onToggle}
      >
        <span
          className={`mt-1 shrink-0 transition-transform ${expanded ? "rotate-90 text-sky-400" : "text-slate-500"}`}
        >
          <ChevronRightIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-100">
            <NoteText text={note.title} />
          </span>
          <span className={expanded ? "block text-slate-300" : "line-clamp-1 text-slate-400"}>
            <NoteText text={note.detail} />
          </span>
        </span>
      </button>
    </li>
  );
}
