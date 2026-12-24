import type { Metadata } from "next";
import "./health.css";
import Icon, { type IconName } from "@/components/admin/Icon";
import Again from "@/components/admin/Again";
import { Card, PageHead, Status, btn } from "@/components/admin/kit";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { AREAS, summary, type Check, type Verdict } from "@/lib/admin/health";
import { health } from "@/lib/admin/health-read";

export const metadata: Metadata = { title: "Site health" };
export const dynamic = "force-dynamic";

const LOOK: Record<Verdict, { icon: IconName; word: string; tone: "ok" | "warn" | "bad" | "off" }> = {
  ok: { icon: "live", word: "Working", tone: "ok" },
  warn: { icon: "warn", word: "Worth a look", tone: "warn" },
  bad: { icon: "bad", word: "Not working", tone: "bad" },
  off: { icon: "minus", word: "Not in use", tone: "off" },
  unknown: { icon: "unknown", word: "Can’t tell", tone: "off" },
};

function Line({ check }: { check: Check }) {
  const look = LOOK[check.verdict];
  const link = check.link;
  const to = link && (link.external ? { href: link.href, target: "_blank", rel: "noopener" } : { href: link.href });
  return (
    <div className={`he-check he-${check.verdict}`} id={check.id}>
      <Icon name={look.icon} size={20} />
      <h3>{check.title}</h3>
      <Status tone={look.tone} icon={look.icon}>{check.word ?? look.word}</Status>
      <div className="body">
        <p>{check.says}</p>
        {check.why && <p className="why">{check.why}</p>}
        {!check.fix && link && <a className="adm-link" {...to}>{link.label}</a>}
      </div>
      {check.fix && (
        <div className="steps">
          <b>What to do</b>
          {check.fix.length > 1 ? <ol>{check.fix.map((f) => <li key={f}>{f}</li>)}</ol> : <p>{check.fix[0]}</p>}
          {link && <a className={btn("", true)} {...to}>{link.label}{link.external && <Icon name="out" size={15} />}</a>}
        </div>
      )}
    </div>
  );
}

export default async function HealthPage() {
  await requireAdmin();
  const checks = await health(await createClient(), true);
  const { verdict, title, says } = summary(checks);
  return (
    <>
      <PageHead title="Site health" sub="Whether the site’s automatic work really gets done, and what to do when it doesn’t.">
        <Again />
      </PageHead>
      <Card>
        <div className={`he-sum he-${verdict}`}>
          <Icon name={LOOK[verdict].icon} size={46} />
          <div>
            <b>{title}</b>
            <p>{says}</p>
          </div>
        </div>
        <div style={{ marginTop: 22 }}>
          {AREAS.map((area) => {
            const own = checks.filter((c) => c.area === area.key);
            return own.length > 0 && (
              <section key={area.key} className="he-area">
                <h2>{area.title}</h2>
                <div>{own.map((c) => <Line key={c.id} check={c} />)}</div>
              </section>
            );
          })}
        </div>
      </Card>
    </>
  );
}
