"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/admin/Icon";
import Again from "@/components/admin/Again";
import { useConsole } from "@/components/admin/Console";
import { useNow, useZone } from "@/components/admin/When";
import { Button, Notice, Skeleton, btn } from "@/components/admin/kit";
import { brokeSays, endSays, outlook, skippedSays, type Answer, type Facts, type Tale } from "@/lib/admin/newsletter";
import { count } from "@/lib/admin/time";

/** What happens next, and sending by hand. */
export default function Next({ facts, subject, first }: { facts: Facts; subject: string; /** None has gone out yet. */ first: boolean }) {
  const router = useRouter();
  const { ask } = useConsole();
  const zone = useZone(), now = useNow();
  const [going, setGoing] = useState<{ done: number; of: number } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [tale, setTale] = useState<Tale | null>(null);
  const [, refresh] = useTransition();
  const stop = useRef(false);
  useEffect(() => {
    stop.current = false;
    return () => { stop.current = true; }; // leaving the page ends the sending after the round that runs
  }, []);

  if (now == null) return <section className="adm-card nl-next"><Skeleton h={46} w={46} /><div className="adm-stack" style={{ gap: 10 }}><Skeleton h={26} w="min(100%, 420px)" /><Skeleton h={18} w="min(100%, 560px)" /></div></section>;
  const o = outlook(facts, now, zone);

  const run = async (of: number, fresh: boolean) => {
    setTale(null);
    setStopping(false);
    stop.current = false;
    let goal = of, left = of, sent = 0, told: Tale | null = null;
    for (;;) {
      setGoing({ done: goal - left, of: goal });
      let status = 0, a: Answer = {};
      try {
        const res = await fetch("/api/admin/newsletter", { method: "POST" });
        status = res.status;
        a = ((await res.json().catch(() => null)) ?? {}) as Answer;
      } catch { /* status stays 0 */ }
      if (status !== 200) {
        told = brokeSays(status, a.error, sent);
        break;
      }
      if (a.skipped) {
        if (!sent) told = { tone: "info", title: skippedSays(a.reason) };
        break;
      }
      // The list can have grown or shrunk since the page was read, so the sender's own numbers count.
      if (fresh && !sent) goal = left = a.totalSubscribers ?? of;
      const before = left;
      sent += a.sent ?? 0;
      left = Math.max(0, a.remaining ?? 0);
      if (left && left < before && a.sent && !stop.current) continue;
      break;
    }
    setGoing(null);
    setTale(told ?? endSays({ sent, tried: goal - left, left }));
    refresh(() => router.refresh());
  };

  const press = async () => {
    const { does, to } = o.send!;
    if (does === "send" && !(await ask({
      title: `Send it to ${count(to, "reader")} now?`,
      body: (
        <div className="nl-ask">
          <p>They get “{subject}” within minutes, and it can’t be called back. The next one then holds only what comes out after today.</p>
          {first && <p>It would be the first one ever, so send a test to yourself before this.</p>}
          {to > facts.batch && <p>It goes out {facts.batch} at a time. Keep this page open until all are done.</p>}
        </div>
      ),
      yes: `Send to ${count(to, "reader")}`, type: String(to),
    }))) return;
    if (does === "carry" && !(await ask({ title: `Send to the other ${count(to, "reader")}?`, body: "Those who already got it are left out.", yes: `Send to ${count(to, "reader")}` }))) return;
    await run(to, does === "send");
  };

  return (
    <section className={`adm-card nl-next nl-${o.tone}`} aria-label="What happens next">
      <Icon name={going ? "send" : o.icon} size={46} />
      <div className="nl-say">
        {going ? (
          <div role="status">
            <h2>{going.of ? `Sending to ${count(going.of, "reader")}` : "Closing it"}</h2>
            <p>{going.done ? `${going.done.toLocaleString("en")} done. ` : ""}Each round of {facts.batch} takes up to a minute. Keep this page open; if you leave, you can carry on later.</p>
          </div>
        ) : <><h2>{o.title}</h2><p>{o.says}</p></>}
      </div>
      {going ? going.of > facts.batch && <Button disabled={stopping} onClick={() => { stop.current = true; setStopping(true); }}>{stopping ? "Stopping after this round" : "Stop after this round"}</Button>
        : o.kind === "sending" ? <Again>Look again</Again> : (o.send || o.link) && (
          <div className="adm-actions">
            {o.link && <Link className={btn()} href={o.link.href}>{o.link.label}</Link>}
            {o.send && <Button look="primary" icon="send" onClick={press}>{o.send.does === "send" ? `Send now to ${count(o.send.to, "reader")}` : o.send.does === "carry" ? `Carry on with ${count(o.send.to, "reader")}` : "Close it"}</Button>}
          </div>
        )}
      {going && <progress className="nl-bar" max={going.of || 1} value={going.done || undefined} aria-label="Readers written to" />}
      {tale && !going && <div className="nl-told"><Notice tone={tale.tone} title={tale.title} action={<Button look="quiet" small icon="close" label="Close" onClick={() => setTale(null)} />}>{tale.says}</Notice></div>}
      {o.needs && !going && (
        <ol className="nl-needs">
          {o.needs.map((n) => (
            <li key={n.id} className={n.done ? "done" : ""}>
              <Icon name={n.done ? "live" : "draft"} size={20} title={n.done ? "In place" : "Missing"} />
              <div><b>{n.label}</b>{!n.done && n.says && <p>{n.says}</p>}</div>
              {!n.done && n.href && <Link className={btn("", true)} href={n.href} aria-label={`${n.link}: ${n.label}`}>{n.link}</Link>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
