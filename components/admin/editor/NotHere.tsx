"use client";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Empty, Button, btn } from "@/components/admin/kit";
import Icon from "@/components/admin/Icon";
import Again from "@/components/admin/Again";
import { draftKey, readDrafts, writeDrafts } from "@/lib/admin/article-save";

const never = () => () => {};
const read = (slot: string) => {
  try {
    return localStorage.getItem(draftKey(slot));
  } catch {
    return null;
  }
};

/** For an address without an article. Text of it that this browser still has can be saved as a new one. */
export default function NotHere({ id }: { id: string }) {
  const router = useRouter();
  const drafts = readDrafts(useSyncExternalStore(never, () => read(id), () => null));
  const rescue = () => {
    const all = writeDrafts([...drafts, ...readDrafts(read(""))]);
    try {
      if (all) localStorage.setItem(draftKey(""), all);
      localStorage.removeItem(draftKey(id));
    } catch { /* full: the text stays where it is */ }
    router.push("/admin/write");
  };
  return (
    <div className="ed-lost">
      <Empty icon="articles" title="There is no article here" action={
        <>
          {drafts.length > 0 && <Button look="primary" icon="undo" onClick={rescue}>Open the text as a new article</Button>}
          <Link className={btn(drafts.length ? "" : "primary")} href="/admin/articles"><Icon name="articles" size={18} />All articles</Link>
          {!drafts.length && <Link className={btn()} href="/admin/write"><Icon name="write" size={18} />Write a new one</Link>}
        </>
      }>
        {drafts.length
          ? `It was deleted, but this browser still has text of ${drafts[0].form.title.trim() ? `“${drafts[0].form.title.trim()}”` : "it"} that was never saved.`
          : "It was deleted, or its address is not complete."}
      </Empty>
    </div>
  );
}

export function CouldNotLoad({ why }: { why: string }) {
  return (
    <div className="ed-lost">
      <Empty icon="warn" title="The article could not be loaded" action={<><Again>Try again</Again><Link className={btn("quiet")} href="/admin/articles">All articles</Link></>}>
        Nothing is lost. The database answered: {why}
      </Empty>
    </div>
  );
}
