import { ImageResponse } from "next/og";
import { author, community } from "@/lib/community";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Fintech Bilinguals • Articles and podcast by Amr Elharony";

export default function Image() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, width: "100%", height: "100%", background: "#102329", color: "#faf9f5", borderTop: "14px solid #e7b576" }}>
      <div style={{ fontSize: 36, color: "#80d7c6" }}>Articles and podcast</div>
      <div style={{ fontSize: 108, letterSpacing: -6 }}>{community.name}</div>
      <div style={{ display: "flex", fontSize: 44 }}>With {author.name}</div>
    </div>,
    size,
  );
}
