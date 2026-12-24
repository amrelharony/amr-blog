"use client";
import { useState } from "react";
import Link from "next/link";
import When from "@/components/admin/When";
import { Button, Card, Status } from "@/components/admin/kit";
import { count } from "@/lib/admin/time";

export interface Entry { id: string | null; title: string; at: string; /** Has no excerpt, so the email shows only its title. */ bare: boolean }

const SHOWN = 8;

/** The articles in the letter, in its order. */
export default function Inside({ entries, example, since }: { entries: Entry[]; example: boolean; /** The newsletter before this one; null when this is the first. */ since: string | null | undefined }) {
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(0, SHOWN);
  return (
    <Card title={example ? "Your latest articles" : count(entries.length, "new article")}
      sub={example ? "They stand in until something new comes out." : since ? <>Everything since the newsletter of <When at={since} />.</> : since === null && "Everything from the last two weeks."}>
      <ol className="adm-list">
        {shown.map((e) => (
          <li key={e.at + e.title} className="nl-in">
            {e.id ? <Link href={`/admin/write/${e.id}`} className="adm-row-t">{e.title}</Link> : <span className="adm-row-t">{e.title}</span>}
            <span className="adm-row-s"><When at={e.at} />{e.bare && <Status tone="warn">No excerpt, only the title shows</Status>}</span>
          </li>
        ))}
      </ol>
      {entries.length > shown.length && <Button className="nl-all" small onClick={() => setAll(true)}>Show all {entries.length}</Button>}
    </Card>
  );
}
