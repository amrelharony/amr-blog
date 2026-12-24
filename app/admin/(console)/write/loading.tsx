import "./editor.css";
import { Skeleton } from "@/components/admin/kit";

/** The bar and the first lines of an article, before they are there. */
export default function Loading() {
  return (
    <div className="ed adm-wide" aria-busy="true">
      <span className="adm-vh">Loading the article</span>
      <div className="ed-bar" />
      <div className="ed-desk">
        <div className="ed-write"><div className="ed-column adm-stack">
          <Skeleton h={48} w="86%" /><Skeleton h={48} w="52%" /><Skeleton h={24} w="70%" /><div />
          {[100, 97, 99, 64, 98, 95, 40].map((w, i) => <Skeleton key={i} h={17} w={`${w}%`} />)}
        </div></div>
        <div className="ed-side" />
      </div>
    </div>
  );
}
