"use client";
import { usePathname } from "next/navigation";

// Server-render language and direction without making every route dynamic.
// Keep the attributes in sync on client transitions between the two editions.
export default function Document({ children }: { children: React.ReactNode }) {
  const arabic = usePathname().startsWith("/ar/");
  return (
    <html lang={arabic ? "ar" : "en"} dir={arabic ? "rtl" : "ltr"} suppressHydrationWarning>
      <body>
        <a href="#main-content" className="lb-skip-link">{arabic ? "انتقل إلى المحتوى" : "Skip to content"}</a>
        {children}
      </body>
    </html>
  );
}
