import "./articles.css";
import { Skeleton } from "@/components/admin/kit";

export default function Loading() {
  return (
    <div aria-busy="true">
      <span className="adm-vh">Loading</span>
      <div className="adm-stack" style={{ gap: 10, marginBottom: 26 }}><Skeleton h={38} w="min(100%, 180px)" /><Skeleton h={20} w="min(100%, 400px)" /></div>
      <div className="adm-stack" style={{ gap: 14 }}><Skeleton h={42} /><Skeleton h={42} /></div>
      <ul className="ar-list ar-waiting">
        {Array.from({ length: 9 }, (_, i) => (
          <li key={i}><Skeleton h={46} w={66} /><div><Skeleton h={17} w={`${72 - ((i * 17) % 34)}%`} /><Skeleton h={13} w={`${38 - ((i * 7) % 16)}%`} /></div></li>
        ))}
      </ul>
    </div>
  );
}
