"use client";
import { useEffect, useRef, useState } from "react";
import { engrave, isSolid, motifFor } from "@/lib/engraving";
import { drawEngraving } from "@/lib/engraving-flat";
import { clip } from "@/lib/reader/passages";
import ToolGuide from "@/components/ToolGuide";
import type { ToolEvent } from "@/lib/companion/tools";
import { copyText } from "./dom";
import { Icon } from "./icons";

// A portrait picture: the shape that takes up most of a phone's screen on LinkedIn.
const WIDTH = 1080, HEIGHT = 1350, MARGIN = 84;
const PAPERS = {
  Light: { ground: "#faf9f5", plate: ["#f1f0e4", "#e3efe8"], text: "#102f35", sub: "#506465", inks: ["#006b61", "#b0602b"], light: true },
  Dark: { ground: "#102329", plate: ["#0b1b20", "#12313a"], text: "#f7f4eb", sub: "#bbcdcc", inks: ["#80d7c6", "#e7b576"], light: false },
} as const;
type Paper = keyof typeof PAPERS;

const SERIF = `"Source Serif 4", Georgia, "Times New Roman", serif`;
const SANS = "Inter, system-ui, sans-serif";

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return [...lines, line];
}

function draw(canvas: HTMLCanvasElement, quote: string, title: string, slug: string, name: Paper) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const paper = PAPERS[name];
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  ctx.fillStyle = paper.ground;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // The largest type that fits decides how much room is left for the figure.
  const words = `“${clip(quote, 340).replace(/^["“”']+|["“”']+$/g, "")}”`;
  const width = WIDTH - 2 * MARGIN;
  let size = 82, lines: string[];
  do {
    size -= 2;
    ctx.font = `400 ${size}px ${SERIF}`;
    lines = wrap(ctx, words, width);
  } while (size > 40 && lines.length * size * 1.26 > 560);
  const leading = size * 1.26;
  const foot = 172;
  const top = HEIGHT - foot - 84 - lines.length * leading;

  const ground = ctx.createLinearGradient(0, 0, WIDTH, top);
  paper.plate.forEach((color, i) => ground.addColorStop(i, color));
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, WIDTH, top);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, top);
  ctx.clip();
  const motif = motifFor(null, slug);
  drawEngraving(ctx, engrave(slug, { motif, aspect: WIDTH / top, focus: 0.5, density: 1.2, detail: 0.7, bare: isSolid(motif) && top < 460 }), {
    width: WIDTH, height: top, inks: [paper.inks[0], paper.inks[1]], ground: paper.plate[0], light: paper.light, lineWidth: 1.5,
  });
  ctx.restore();
  ctx.globalAlpha = 1;

  ctx.fillStyle = paper.text;
  ctx.textBaseline = "alphabetic";
  ctx.font = `400 ${size}px ${SERIF}`;
  lines.forEach((line, i) => ctx.fillText(line, MARGIN, top + 62 + size * 0.8 + i * leading));

  ctx.fillStyle = paper.inks[1];
  ctx.fillRect(MARGIN, HEIGHT - foot, 64, 4);
  ctx.fillStyle = paper.text;
  ctx.font = `600 28px ${SANS}`;
  ctx.fillText(wrap(ctx, title, width).length > 1 ? `${wrap(ctx, title, width - 30)[0]}…` : title, MARGIN, HEIGHT - foot + 56);
  ctx.fillStyle = paper.sub;
  ctx.font = `400 26px ${SANS}`;
  ctx.fillText("Amr Elharony · Fintech Bilinguals", MARGIN, HEIGHT - foot + 98);
}

const fileOf = (canvas: HTMLCanvasElement, slug: string) => new Promise<File | null>((resolve) =>
  canvas.toBlob((blob) => resolve(blob && new File([blob], `quote-${slug.slice(0, 48)}.png`, { type: "image/png" })), "image/png"));

/** A passage as a picture to post, with the article's own figure above it. */
export default function QuoteCard({ quote, title, slug, url, onClose }: { quote: string; title: string; slug: string; url: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paper, setPaper] = useState<Paper>(() => document.documentElement.classList.contains("light-mode") || document.documentElement.classList.contains("lb-sepia") ? "Light" : "Dark");
  const [said, setSaid] = useState("");
  const [did, setDid] = useState<Extract<ToolEvent, { tool: "quote" }>["did"]>("opened");
  const [canShare] = useState(() => {
    try {
      return !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] });
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    let gone = false;
    const paint = () => {
      if (!gone && canvas.current) draw(canvas.current, quote, title, slug, paper);
    };
    paint();
    // Drawn text does not change by itself when a font arrives.
    void Promise.all([`400 60px ${SERIF}`, `600 28px ${SANS}`].map((font) => document.fonts.load(font))).then(paint, () => {});
    return () => { gone = true; };
  }, [quote, title, slug, paper]);

  async function save() {
    const file = canvas.current && await fileOf(canvas.current, slug);
    if (!file) {
      setDid("failed");
      return setSaid("The picture could not be made");
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setDid("saved");
    setSaid("Saved to your downloads");
  }
  async function share() {
    const file = canvas.current && await fileOf(canvas.current, slug);
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: `${title}\n${url}` });
      setDid("shared");
    } catch (error) {
      if ((error as Error).name !== "AbortError") setSaid("Sharing did not work here. Save the picture instead.");
    }
  }

  return (
    <dialog ref={dialog} className="rd-quote" aria-label="Share a quote" onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="rd-quote-sheet">
        <div className="rd-panel-head">
          <ToolGuide event={{ tool: "quote", did }} />
          <h2>Share this quote</h2>
          <button type="button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
        <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img" aria-label={`A picture of the quote: ${clip(quote, 340)}`} />
        <div className="rd-choices" role="group" aria-label="Paper">
          {(Object.keys(PAPERS) as Paper[]).map((name) => (
            <button key={name} type="button" aria-pressed={paper === name} data-sample={name} onClick={() => {
              setPaper(name);
              setDid(name === "Light" ? "light" : "dark");
            }}>{name}</button>
          ))}
        </div>
        <div className="rd-quote-actions">
          {canShare && <button type="button" className="rd-primary" onClick={share}><Icon name="share" />Share picture</button>}
          <button type="button" className={canShare ? undefined : "rd-primary"} onClick={save}><Icon name="save" />Save picture</button>
          <button type="button" onClick={async () => {
            const copied = await copyText(url);
            setDid(copied ? "linked" : "failed");
            setSaid(copied ? "Link copied. It opens at this passage." : "Copying is blocked in this browser");
          }}><Icon name="link" />Copy link</button>
        </div>
        <p role="status">{said}</p>
      </div>
    </dialog>
  );
}
