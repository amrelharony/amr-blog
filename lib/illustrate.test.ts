import { describe, expect, it } from "vitest";
import { engrave, isSolid, motifFor, MOTIFS, type Motif } from "./engraving";
import { illustrate } from "./illustrate";

const filler = (words: number) => `<p>${"some ordinary text ".repeat(words / 3)}</p>`;
const section = (heading: string, words = 60) => `<h2>${heading}</h2>${filler(words)}`;
const chosen = (html: string) => [...html.matchAll(/data-figure="(\w+)" aria-hidden="true"><\/div><h2>([^<]*)/g)].map((m) => [m[2], m[1]]);

describe("drawings inside an article", () => {
  it("picks a figure that fits what the section says", () => {
    const one = (heading: string) => chosen(illustrate(filler(60) + section(heading), "x"))[0]?.[1];
    expect(one("The Supply Chain Squeeze")).toBe("chain");
    expect(one("Lawmakers and the Court")).toBe("colonnade");
    expect(one("Why Customers Leave")).toBe("target");
    expect(one("The Six-Day Pause 🕰️")).toBe("hourglass");
    expect(one("Sparks 🔋")).toBe("turbine");
  });

  it("leaves out sections that say nothing it knows, are very short or wrap up", () => {
    for (const html of [section("Odds and ends"), section("The Bank Card", 6), section("Conclusion: Money"), section("Introduction 💰")]) {
      expect(illustrate(html, "x")).toBe(html);
    }
    expect(illustrate(filler(300), "x")).toBe(filler(300));
  });

  it("keeps drawings apart, repeats none, and never repeats the figure at the top", () => {
    const headings = ["Money", "Banks 🏦", "Global trade", "Growth", "Security", "Goals", "Deadlines", "Factories", "Mergers", "Careers", "Dreams", "Crisis"];
    const html = headings.map((h) => section(h, 90)).join("");
    for (const slug of ["a", "b", "c", "d", "e", "f"]) {
      const out = illustrate(html, slug), figures = chosen(out).map(([, figure]) => figure);
      expect(figures.length).toBe(5);
      expect(new Set(figures).size).toBe(figures.length);
      expect(figures).not.toContain(motifFor(null, slug));
      expect(figures.every((f) => isSolid(f as Motif))).toBe(true);
      expect(out.replace(/<div class="fb-vignette"[^>]*><\/div>/g, "")).toBe(html);
    }
  });
});

describe("a figure on its own", () => {
  it("fits the plate, whatever the figure, and brings no ground", () => {
    for (const motif of MOTIFS.filter(isSolid)) for (const aspect of [0.9, 1.2, 1.8]) {
      const { surfaces, strokes } = engrave("open-banking", { motif, aspect, focus: 0.5, bare: true, detail: 0.4 });
      let across = 0;
      for (const { points } of surfaces) for (let i = 0; i < points.length; i += 3) {
        const near = 2.6 / (2.6 - points[i + 2]);
        across = Math.max(across, (Math.abs(points[i] - aspect / 2) * near) / (aspect / 2), Math.abs(points[i + 1] - 0.5) * near * 2);
      }
      expect(across, motif).toBeLessThan(1);
      expect(across, motif).toBeGreaterThan(0.6);
      expect(strokes.every((s) => s.points[2] > -0.6), motif).toBe(true);
    }
  });
});
