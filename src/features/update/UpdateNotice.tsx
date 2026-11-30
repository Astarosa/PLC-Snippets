import { getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatBytes, progressPercent } from "./progress";
import { ReleaseNotesPanel } from "./ReleaseNotesPanel";
import { highlights, parseReleaseNotes } from "./release-notes";

type State =
  | { step: "idle" }
  | { step: "available"; update: Update; current: string }
  | { step: "downloading"; update: Update; current: string; done: number; total: number | null }
  | { step: "installing"; update: Update; current: string }
  | { step: "error"; update: Update; current: string; message: string };

/**
 * À l'ouverture : vérifie s'il existe une release plus récente (latest.json de la dernière release
 * GitHub) et propose « Mettre à jour » ou « Plus tard ». « Plus tard » masque la notification
 * jusqu'au prochain lancement. Sans réseau ou hors Tauri, rien ne s'affiche.
 *
 * La notification résume les changements phares ; « Voir les N changements » ouvre le panneau
 * des nouveautés (texte de CHANGELOG.md mis en forme).
 */
export function UpdateNotice() {
  const [state, setState] = useState<State>({ step: "idle" });
  const [showNotes, setShowNotes] = useState(false);
  const body = state.step === "idle" ? "" : (state.update.body ?? "");
  const notes = useMemo(() => parseReleaseNotes(body), [body]);
  const closeNotes = useCallback(() => setShowNotes(false), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const update = await check();
        if (!update || cancelled) return;
        const current = await getVersion();
        setState({ step: "available", update, current });
      } catch (e) {
        console.warn("Vérification des mises à jour impossible :", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.step === "idle") return null;
  const { update, current } = state;

  const install = async () => {
    let done = 0;
    let total: number | null = null;
    setState({ step: "downloading", update, current, done, total });
    try {
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") total = event.data.contentLength ?? null;
        else if (event.event === "Progress") done += event.data.chunkLength;
        else if (event.event === "Finished") {
          setState({ step: "installing", update, current });
          return;
        }
        setState({ step: "downloading", update, current, done, total });
      });
      // Sous Windows, l'installeur ferme l'application ; ailleurs on relance.
      await relaunch();
    } catch (e) {
      setState({ step: "error", update, current, message: String(e) });
    }
  };

  const busy = state.step === "downloading" || state.step === "installing";
  const top = highlights(notes);
  const total = notes.features.length + notes.fixes.length;
  const percent = state.step === "downloading" ? progressPercent(state.done, state.total) : null;

  return (
    <>
      <div
        role="dialog"
        aria-label="Mise à jour disponible"
        className="fixed right-4 bottom-4 z-50 w-96 rounded-lg border border-sky-700 bg-slate-900 p-4 shadow-2xl"
      >
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-medium text-sky-300">Mise à jour disponible</p>
          <p className="font-mono text-slate-400 text-xs">
            v{current} → <span className="text-sky-300">v{update.version}</span>
          </p>
        </div>

        {top.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-slate-300 text-sm">
            {top.map((n) => (
              <li key={n.title} className="flex items-center gap-2">
                <span className="size-1.5 shrink-0 rounded-full bg-sky-400" aria-hidden="true" />
                <span className="truncate">{n.title}</span>
              </li>
            ))}
          </ul>
        )}
        {body.trim() && !busy && (
          <button
            type="button"
            className="mt-3 text-sky-400 text-sm hover:underline"
            onClick={() => setShowNotes(true)}
          >
            {total > 0 ? `Voir les ${total} changement${total > 1 ? "s" : ""} →` : "Voir les nouveautés →"}
          </button>
        )}

        {state.step === "downloading" && (
          <div className="mt-3">
            <div className="h-1.5 overflow-hidden rounded bg-slate-800">
              <div
                className="h-full bg-sky-500 transition-all"
                style={{ width: percent === null ? "100%" : `${percent}%` }}
              />
            </div>
            <p className="mt-1 text-slate-400 text-xs">
              Téléchargement… {formatBytes(state.done)}
              {state.total ? ` / ${formatBytes(state.total)}` : ""}
            </p>
          </div>
        )}
        {state.step === "installing" && (
          <p className="mt-3 text-slate-300 text-sm">Installation… l'application va redémarrer.</p>
        )}
        {state.step === "error" && (
          <p className="mt-3 text-red-400 text-sm">Échec de la mise à jour : {state.message}</p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            className="rounded px-3 py-1.5 text-slate-300 text-sm hover:bg-slate-800 disabled:opacity-40"
            onClick={() => setState({ step: "idle" })}
          >
            Plus tard
          </button>
          <button
            type="button"
            disabled={busy}
            className="rounded bg-sky-600 px-3 py-1.5 font-medium text-sm text-white hover:bg-sky-500 disabled:opacity-40"
            onClick={install}
          >
            {state.step === "error" ? "Réessayer" : "Mettre à jour"}
          </button>
        </div>
      </div>
      {showNotes && (
        <ReleaseNotesPanel
          notes={notes}
          version={update.version}
          current={current}
          onClose={closeNotes}
          onLater={() => {
            setShowNotes(false);
            setState({ step: "idle" });
          }}
          onInstall={() => {
            setShowNotes(false);
            install();
          }}
        />
      )}
    </>
  );
}
