"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Again from "@/components/admin/Again";
import Icon from "@/components/admin/Icon";
import { useConsole } from "@/components/admin/Console";
import { Button, Card, Field } from "@/components/admin/kit";
import { getBrowserClient } from "@/lib/supabase/browser";
import { logActivity } from "@/lib/activity";
import { atDomain, isBig, readDomain, type Person } from "@/lib/admin/subscribers";
import { count } from "@/lib/admin/time";

export interface Blocked { id: string; domain: string }

const MANY = 12, SHOWN = 40;

/** Email domains whose people can't sign up. */
export default function Domains({ blocked, people }: { blocked: Blocked[] | null; people: Person[] }) {
  const router = useRouter();
  const { toast, ask } = useConsole();
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState("");
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [, refresh] = useTransition();
  const sb = getBrowserClient();

  if (!blocked) return <Card title="Blocked domains"><p className="su-foot">They could not be loaded.</p><div style={{ marginTop: 12 }}><Again>Try again</Again></div></Card>;

  const block = async (domain: string, undone = false) => {
    setBusy("new");
    const { error } = await sb.from("blocked_email_domains").insert({ domain });
    setBusy(null);
    if (error) {
      const why = error.code === "23505" ? `${domain} is blocked already.` : `Could not block ${domain}: ${error.message}`;
      return undone ? toast(why, "bad") : setProblem(why);
    }
    if (!undone) setTyped("");
    await logActivity(sb, "block", "domain", null, domain);
    toast(undone ? `${domain} is blocked again.` : `Blocked ${domain}.`, "ok", undone ? undefined : { label: "Undo", run: () => unblock(domain, true) });
    refresh(() => router.refresh());
  };
  const unblock = async (domain: string, undone = false) => {
    setBusy(domain);
    const { data, error } = await sb.from("blocked_email_domains").delete().eq("domain", domain).select("id");
    setBusy(null);
    if (error || !data?.length) toast(`Could not unblock ${domain}: ${error?.message ?? "it was not on the list any more"}`, "bad");
    else {
      await logActivity(sb, "unblock", "domain", null, domain);
      toast(`Unblocked ${domain}.`, "ok", undone ? undefined : { label: "Undo", run: () => block(domain, true) });
    }
    if (!undone) document.getElementById("su-domain")?.focus({ preventScroll: true }); // its button goes away
    refresh(() => router.refresh());
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const read = readDomain(typed, blocked.map((b) => b.domain.toLowerCase()));
    if ("problem" in read) return setProblem(read.problem);
    const { domain } = read, there = atDomain(people, domain);
    setProblem("");
    if (isBig(domain) && !(await ask({
      title: `Block everyone at ${domain}?`,
      body: `Very many people have their address there. None of them could sign up any more.${there ? ` The ${count(there, "person", "people")} on your list with such an address ${there === 1 ? "stays" : "stay"} on it.` : ""}`,
      yes: `Block ${domain}`, danger: true,
    }))) return;
    await block(domain);
  };

  const found = blocked.filter((b) => b.domain.toLowerCase().includes(q.trim().toLowerCase()));
  const shown = all ? found : found.slice(0, SHOWN);
  return (
    <Card title="Blocked domains" sub="Nobody with an address at one of these can sign up. People already on the list stay." className="su-dom">
      <form onSubmit={submit} noValidate>
        <Field label="Block another" htmlFor="su-domain" error={problem || undefined}>
          <div className="su-add">
            <input id="su-domain" className="adm-input" value={typed} onChange={(e) => { setTyped(e.target.value); setProblem(""); }} placeholder="mailinator.com" aria-invalid={!!problem} autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="url" />
            <Button type="submit" busy={busy === "new"}>Block</Button>
          </div>
        </Field>
      </form>
      {blocked.length > MANY && (
        <label className="adm-search su-find"><Icon name="search" size={17} /><input className="adm-input" type="search" aria-label="Find a blocked domain" placeholder={`Find among ${blocked.length}`} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></label>
      )}
      {blocked.length === 0 ? <p className="su-foot">None yet. Throwaway mail services are the usual ones to block.</p>
        : found.length === 0 ? <p className="su-foot">None of them contains “{q.trim()}”.</p> : (
          <ul className="adm-list su-doms">
            {shown.map((b) => (
              <li key={b.id}><span>{b.domain}</span><Button look="quiet" small icon="close" label={`Unblock ${b.domain}`} busy={busy === b.domain} onClick={() => unblock(b.domain)} /></li>
            ))}
          </ul>
        )}
      {found.length > shown.length && <Button look="quiet" small onClick={() => setAll(true)}>Show all {found.length}</Button>}
    </Card>
  );
}
