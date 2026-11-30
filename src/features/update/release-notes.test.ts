import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { highlights, inlineParts, parseReleaseNotes, splitTitle } from "./release-notes";

/** Section « ## vX.Y.Z » de CHANGELOG.md, comme la met le workflow de release dans latest.json. */
function changelogSection(version: string): string {
  const lines = readFileSync("CHANGELOG.md", "utf8").split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `## v${version}`);
  const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join("\n")
    .trim();
}

describe("notes de version", () => {
  it("une puce par changement, lignes suivantes rattachées", () => {
    const notes = parseReleaseNotes("- Premier : début\n  et suite.\n- Second.");
    expect(notes.features).toEqual([
      { text: "Premier : début et suite.", title: "Premier", detail: "Début et suite.", highlight: false },
      { text: "Second.", title: "Second", detail: "", highlight: false },
    ]);
  });

  it("sépare titre et détail au « : », hors parenthèses et guillemets", () => {
    expect(splitTitle("Imprimer / PDF (menu ⋯ ou Ctrl+P) : fiche en thème clair.")).toEqual({
      title: "Imprimer / PDF (menu ⋯ ou Ctrl+P)",
      detail: "Fiche en thème clair.",
    });
    expect(splitTitle("Nouvelle interface. L'éditeur a deux zones.")).toEqual({
      title: "Nouvelle interface",
      detail: "L'éditeur a deux zones.",
    });
    expect(splitTitle("Bouton « Voir : tout » ajouté.").title).toBe("Bouton « Voir : tout » ajouté");
  });

  it("un texte trop long sans séparateur reste en détail", () => {
    const long = "mot ".repeat(40).trim();
    expect(splitTitle(long)).toEqual({ title: "", detail: long });
  });

  it("corrections à part, ★ mis en avant", () => {
    const notes = parseReleaseNotes(
      "- ★ Simulation : le courant s'affiche.\n- Correction : les constantes `16#FF`.\n- Thème clair.",
    );
    expect(notes.fixes).toMatchObject([{ text: "Les constantes `16#FF`." }]);
    expect(highlights(notes).map((n) => n.title)).toEqual(["Simulation"]);
  });

  it("sans ★, la notification montre les premiers changements", () => {
    const notes = parseReleaseNotes("- A.\n- B.\n- C.\n- D.");
    expect(highlights(notes).map((n) => n.title)).toEqual(["A", "B", "C"]);
  });

  it("garde le texte hors puces comme introduction", () => {
    expect(parseReleaseNotes("Version de test.\n\n- A.").intro).toBe("Version de test.");
    expect(parseReleaseNotes("Juste un paragraphe.").features).toEqual([]);
  });

  it("met en forme le code et les raccourcis", () => {
    expect(inlineParts("Ctrl+Z, Ctrl+Maj+Z ou `16#FF`.")).toEqual([
      { kind: "kbd", value: "Ctrl+Z" },
      { kind: "text", value: ", " },
      { kind: "kbd", value: "Ctrl+Maj+Z" },
      { kind: "text", value: " ou " },
      { kind: "code", value: "16#FF" },
      { kind: "text", value: "." },
    ]);
  });

  it("donne un titre à chaque changement de la v0.5.0", () => {
    const notes = parseReleaseNotes(changelogSection("0.5.0"));
    expect(notes.features).toHaveLength(16);
    expect(notes.fixes).toHaveLength(1);
    for (const n of notes.features) expect(n.title.length).toBeGreaterThan(0);
    expect(notes.features[0].title).toBe("Nouvelle interface");
    expect(notes.features.map((n) => n.title)).toContain("Simulation du LADDER");
  });

  it("la v0.6.0 a des changements mis en avant", () => {
    const notes = parseReleaseNotes(changelogSection("0.6.0"));
    expect(notes.features.some((n) => n.highlight)).toBe(true);
  });
});
