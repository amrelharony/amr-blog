import { ImageResponse } from "next/og";
import { engrave, type Motif } from "@/lib/engraving";
import { engravingSvg } from "@/lib/engraving-flat";

// One layout for every generated share image. The engraving comes from the same
// seed as the on-site plate, so a shared link and the page behind it match. No
// image or font is fetched: next/og's bundled Geist keeps generation reliable.
export const ogSize = { width: 1200, height: 630 };

const INK = { ground: "#0c1d22", text: "#f7f4eb", sub: "#bbcdcc", tech: "#80d7c6", business: "#e7b576" };
const PLATE = 520;

function titleSize(length: number): number {
  if (length > 100) return 42;
  if (length > 70) return 48;
  if (length > 45) return 56;
  if (length > 22) return 66;
  return 84;
}

export function shareImage({ title, label, detail, seed, motif, footer }: {
  title: string;
  label: string;
  detail?: string;
  seed: string;
  motif: Motif;
  footer: string;
}) {
  // The one thing next/og would fetch is a picture for each emoji, and without that server
  // the whole share image fails.
  title = title.replace(/(?![©®™])[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0f\u20e3]/gu, "").replace(/\s+/g, " ").trim() || label;
  const svg = engravingSvg(
    engrave(seed, { motif, aspect: PLATE / ogSize.height, focus: 0.5, density: 1.15, detail: 0.45 }),
    { width: PLATE, height: ogSize.height, inks: [INK.tech, INK.business], ground: "#13343c", light: false, lineWidth: 1.15 },
  );
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: INK.ground, color: INK.text }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: ogSize.width - PLATE, padding: "60px 44px 56px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 26, color: INK.tech }}>
            <div style={{ display: "flex", width: 44, height: 3, background: INK.business, marginRight: 18 }} />
            {label}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: titleSize(title.length), lineHeight: 1.12, letterSpacing: -1.8 }}>{title}</div>
            {detail ? <div style={{ display: "flex", fontSize: 27, lineHeight: 1.4, color: INK.sub, marginTop: 24 }}>{detail}</div> : null}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: INK.sub }}>{footer}</div>
        </div>
        <div style={{ display: "flex", width: PLATE, height: "100%", background: "linear-gradient(135deg, #10282e, #17414a)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- rendered by satori, not a browser */}
          <img width={PLATE} height={ogSize.height} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
        </div>
      </div>
    ),
    ogSize,
  );
}
