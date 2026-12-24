"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Icon from "@/components/admin/Icon";
import { useConsole } from "@/components/admin/Console";
import { Button, Card } from "@/components/admin/kit";
import { failureSays } from "@/lib/admin/newsletter";

const WIDE = 680, NARROW = 375;

/** The email as it arrives, on a computer's width or a phone's, made smaller where the page is narrower. */
export default function Letter({ html, subject, from, example, email }: { html: string; subject: string; from: string; example: boolean; email: boolean }) {
  const { toast } = useConsole();
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [picked, setPicked] = useState<"computer" | "phone" | null>(null);
  const [tall, setTall] = useState(800);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setRoom(e.contentRect.width));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const device = picked ?? (room && room < 480 ? "phone" : "computer");
  const width = device === "phone" ? NARROW : WIDE;
  const scale = room ? Math.min(1, room / width) : 1;
  const height = Math.min(tall, (room < 480 ? 560 : 760) / scale);

  const test = async () => {
    setBusy(true);
    let status = 0, said: { to?: string; error?: string } = {};
    try {
      const res = await fetch("/api/admin/newsletter/test", { method: "POST" });
      status = res.status;
      said = (await res.json().catch(() => null)) ?? {};
    } catch { /* status stays 0 */ }
    setBusy(false);
    if (status === 200) toast(`Test sent to ${said.to}.`);
    else toast(`No test was sent. ${failureSays(status, said.error)}`, status === 429 ? "warn" : "bad");
  };

  return (
    <Card title={example ? "An example" : "The email"} className="nl-letter" action={
      <div className="adm-seg" role="group" aria-label="Width of the email">
        {(["computer", "phone"] as const).map((d) => <button key={d} type="button" aria-pressed={device === d} onClick={() => setPicked(d)}><Icon name={d === "phone" ? "phone" : "device"} size={16} />{d === "phone" ? "Phone" : "Computer"}</button>)}
      </div>
    }>
      <div className="nl-mail">
        <dl>
          <div><dt>Subject</dt><dd><b>{subject}</b></dd></div>
          <div><dt>From</dt><dd>{from.split(" <")[0]} <span>{from.split("<")[1]?.replace(">", "")}</span></dd></div>
        </dl>
        <div className="nl-room" ref={box}>
          {room > 0 && (
            <div className="nl-frame" style={{ width: width * scale, height: height * scale }}>
              <iframe key={device} title={`The email at the width of a ${device}`} srcDoc={html.replace("<head>", '<head><base target="_blank">')} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                style={{ width, height, transform: `scale(${scale})` } as CSSProperties}
                onLoad={(e) => setTall(e.currentTarget.contentDocument?.body.scrollHeight ?? 800)} />
            </div>
          )}
        </div>
      </div>
      <div className="nl-test">
        {email ? <><Button icon="send" busy={busy} onClick={test}>Send a test to me</Button><p>It goes only to the address you sign in with, with “[Test]” before the subject.</p></>
          : <p>Once email is set up, you can send yourself a test from here.</p>}
      </div>
    </Card>
  );
}
