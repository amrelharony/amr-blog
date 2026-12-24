"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./kit";

/** Loads the page's figures again. */
export default function Again({ children = "Check again" }: { children?: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return <Button icon="refresh" busy={busy} onClick={() => start(() => router.refresh())}>{children}</Button>;
}
