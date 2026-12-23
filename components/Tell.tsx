"use client";
import { useEffect } from "react";
import { tell, type Signal } from "@/lib/companion/signals";

/** Tells Amr about a page that is rendered on the server. */
export default function Tell({ type }: { type: Extract<Signal, { type: "lost" }>["type"] }) {
  useEffect(() => tell({ type }), [type]);
  return null;
}
