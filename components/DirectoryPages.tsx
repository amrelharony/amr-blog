import Link from "next/link";

export function DirectoryPages({ base, page, pages }: { base: string; page: number; pages: number }) {
  if (pages <= 1) return null;
  return (
    <nav className="lb-tag-cloud" aria-label="Pages" style={{ marginBlock: 28 }}>
      {Array.from({ length: pages }, (_, i) => (
        i + 1 === page
          ? <strong key={i} className="lb-tag-cloud-chip" aria-current="page">Page {page}</strong>
          : <Link key={i} prefetch={false} className="lb-tag-cloud-chip"
              href={i ? base + "/" + (i + 1) : base}>Page {i + 1}</Link>
      ))}
    </nav>
  );
}
