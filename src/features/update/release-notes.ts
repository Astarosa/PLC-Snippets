/**
 * Notes de version telles que les écrit CHANGELOG.md (section « ## vX.Y.Z »), découpées pour
 * l'affichage : une puce = un changement.
 *
 * Conventions reconnues dans une puce :
 * - « ★ » en tête : changement mis en avant dans la notification ;
 * - « Correction : » en tête : correction, affichée à part ;
 * - « Titre : détail » (ou « Titre. Détail ») : le titre s'affiche en gras, le détail se déplie.
 */
export type NoteItem = {
  /** Texte complet de la puce, sans « ★ » ni « Correction : ». */
  text: string;
  /** Vide si le début de la puce ne fait pas un titre : tout est alors dans le détail. */
  title: string;
  detail: string;
  highlight: boolean;
};

export type ReleaseNotes = {
  /** Texte avant la première puce, s'il y en a. */
  intro: string;
  features: NoteItem[];
  fixes: NoteItem[];
};

/** Au-delà, le début de la puce est une phrase, pas un titre. */
const MAX_TITLE = 110;
const BULLET = /^\s*[-*]\s+/;
const FIX = /^corrections?\s*:\s*/i;

export function parseReleaseNotes(body: string): ReleaseNotes {
  const intro: string[] = [];
  const bullets: string[] = [];
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (BULLET.test(raw)) bullets.push(raw.replace(BULLET, "").trim());
    else if (!line) continue;
    else if (bullets.length > 0) bullets[bullets.length - 1] += ` ${line}`;
    else if (!line.startsWith("#")) intro.push(line);
  }

  const notes: ReleaseNotes = { intro: intro.join(" "), features: [], fixes: [] };
  for (const bullet of bullets) {
    let text = bullet;
    const highlight = text.startsWith("★");
    if (highlight) text = text.slice(1).trim();
    const fix = FIX.test(text);
    if (fix) text = capitalize(text.replace(FIX, ""));
    if (!text) continue;
    (fix ? notes.fixes : notes.features).push({ text, ...splitTitle(text), highlight });
  }
  return notes;
}

/** Sépare le titre du détail : au premier « : » hors parenthèses, sinon à la fin de la première phrase. */
export function splitTitle(text: string): { title: string; detail: string } {
  let depth = 0;
  for (let i = 0; i < text.length && i <= MAX_TITLE; i++) {
    const c = text[i];
    if (c === "(" || c === "«") depth++;
    else if ((c === ")" || c === "»") && depth > 0) depth--;
    else if (depth === 0 && i > 0 && c === ":" && text[i - 1] === " " && text[i + 1] === " ") {
      return { title: text.slice(0, i).trim(), detail: capitalize(text.slice(i + 1).trim()) };
    } else if (
      depth === 0 &&
      i > 0 &&
      c === "." &&
      text[i + 1] === " " &&
      /[\p{L}\p{N})»]/u.test(text[i - 1])
    ) {
      return { title: text.slice(0, i).trim(), detail: text.slice(i + 1).trim() };
    }
  }
  const short = text.length <= MAX_TITLE;
  return short ? { title: text.replace(/\.$/, ""), detail: "" } : { title: "", detail: text };
}

function capitalize(s: string): string {
  return s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);
}

/** Changements à montrer dans la notification : ceux marqués « ★ », sinon les premiers. */
export function highlights(notes: ReleaseNotes, max = 3): NoteItem[] {
  const all = notes.features.filter((n) => n.title);
  const starred = all.filter((n) => n.highlight);
  return (starred.length > 0 ? starred : all).slice(0, max);
}

export type InlinePart = { kind: "text" | "code" | "kbd"; value: string };

/** Mise en forme dans une ligne : `code` et raccourcis clavier (Ctrl+S, Ctrl+Maj+Z). */
export function inlineParts(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  const pattern =
    /`([^`]+)`|\b((?:Ctrl|Maj|Alt|Shift)(?:\+(?:Ctrl|Maj|Alt|Shift))*\+(?:F\d{1,2}|[A-Z0-9]))\b/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ kind: "text", value: text.slice(last, at) });
    parts.push(m[1] !== undefined ? { kind: "code", value: m[1] } : { kind: "kbd", value: m[2] });
    last = at + m[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", value: text.slice(last) });
  return parts;
}
