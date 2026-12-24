"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";
import { isAdminId } from "@/lib/auth/is-admin";
import { Button, Field, Notice } from "@/components/admin/kit";

/** What went wrong, in words that say what to do. */
function reason(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don’t match. Check both and try again.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Wait a minute, then try again.";
  if (/fetch|network|load failed/i.test(message)) return "The sign-in service can’t be reached. Check your connection and try again.";
  return message;
}

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const auth = getBrowserClient().auth;
    const { data, error: failed } = await auth.signInWithPassword({ email: email.trim(), password });
    if (failed || !isAdminId(data.user?.id)) {
      if (!failed) await auth.signOut();
      setError(failed ? reason(failed.message) : "This account can’t open the console.");
      setBusy(false);
      return;
    }
    router.replace("/admin");
    router.refresh();
  };

  return (
    <form className="adm-card" onSubmit={submit}>
      <h1>Sign in</h1>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Email" htmlFor="email">
        <input id="email" className="adm-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
      </Field>
      <Field label="Password" htmlFor="password">
        <input id="password" className="adm-input" type={shown ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </Field>
      <label className="adm-check"><input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} />Show the password</label>
      <Button look="primary" type="submit" busy={busy}>{busy ? "Signing in" : "Sign in"}</Button>
    </form>
  );
}
