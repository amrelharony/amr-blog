import { author, community } from "@/lib/community";
import { shareImage } from "@/lib/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Fintech Bilinguals • Articles and podcast by Amr Elharony";

export default function Image() {
  return shareImage({
    title: community.name,
    label: "Articles and podcast",
    seed: "fintech-bilinguals",
    motif: "rosette",
    footer: `With ${author.name}`,
  });
}
