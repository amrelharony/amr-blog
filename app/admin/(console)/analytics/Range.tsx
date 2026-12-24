"use client";
// The one switch above every figure on the page, and the way to take the figures along.
import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Menu from "@/components/admin/Menu";
import Icon from "@/components/admin/Icon";
import { useConsole } from "@/components/admin/Console";
import { RANGES, type Days } from "@/lib/admin/analytics";
import { saveFile } from "./saveFile";

const FILES = { days: "Visits per day", articles: "Visits per article" };

export default function Range({ days }: { days: Days }) {
  const router = useRouter();
  const { toast } = useConsole();
  const [chosen, choose] = useOptimistic(days);
  const [busy, start] = useTransition();
  const [saving, save] = useTransition();
  const to = (d: Days) => (d === 30 ? "/admin/analytics" : `/admin/analytics?days=${d}`);
  const take = (what: keyof typeof FILES) => save(async () => {
    try {
      await saveFile(`/admin/analytics/export?days=${days}&what=${what}`, `visits-per-${what === "days" ? "day" : "article"}-${days}-days.csv`);
      toast(`Downloaded ${FILES[what].toLowerCase()} for ${days} days.`);
    } catch (e) {
      toast(`Could not download ${FILES[what].toLowerCase()}: ${e instanceof Error ? e.message : "something went wrong"}.`, "bad", { label: "Try again", run: () => take(what) });
    }
  });
  return (
    <>
      <nav className="adm-seg an-range" aria-label="Days shown" aria-busy={busy}>
        {RANGES.map((d) => (
          <Link key={d} href={to(d)} scroll={false} aria-current={d === chosen ? "true" : undefined}
            onNavigate={(e) => {
              e.preventDefault();
              start(() => { choose(d); router.push(to(d), { scroll: false }); });
            }}>{d} days</Link>
        ))}
      </nav>
      <Menu label="Download the numbers" icon="download" text={saving ? "Downloading" : "Download"}>
        {(Object.keys(FILES) as (keyof typeof FILES)[]).map((f) => (
          <button key={f} type="button" onClick={() => take(f)}><Icon name={f === "days" ? "chart" : "articles"} size={18} />{FILES[f]}</button>
        ))}
      </Menu>
    </>
  );
}
