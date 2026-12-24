"use client";
import { useEffect, useState } from "react";
import { same, type ThoughtForm } from "@/lib/admin/thought-form";

const read = (key: string): ThoughtForm | null => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as ThoughtForm | null;
    return v && typeof v.text === "string" ? { text: v.text, poll: v.poll ?? null, later: !!v.later, at: v.at ?? "" } : null;
  } catch {
    return null;
  }
};

/** What is typed, kept in this browser until it is saved or thrown away. Only for parts that never render on the server. */
export function useThoughtForm(key: string, base: ThoughtForm) {
  const [first] = useState(() => read(key));
  const [form, setForm] = useState(first ?? base);
  const [restored, setRestored] = useState(!!first && !same(first, base));
  const dirty = !same(form, base);
  useEffect(() => {
    try {
      if (dirty) localStorage.setItem(key, JSON.stringify(form));
      else localStorage.removeItem(key);
    } catch {
      // Private windows may refuse. Only coming back later is lost.
    }
  }, [key, form, dirty]);
  const reset = () => {
    setForm(base);
    setRestored(false);
    // Here as well as above: a window that closes in the same moment has no effects left to run.
    try { localStorage.removeItem(key); } catch { /* then nothing is kept there */ }
  };
  return { form, setForm, dirty, restored, reset };
}
