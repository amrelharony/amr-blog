"use client";

import { useEffect } from "react";

const styles = [
  "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Noto+Sans+Arabic:wght@400;600&display=swap",
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css",
];

// Discover fonts early, but never let either CDN block hydration or intro
// dismissal. The root layout persists across client-side navigation.
export default function DeferredStyles() {
  useEffect(() => {
    for (const href of styles) {
      if (document.head.querySelector('link[rel="stylesheet"][href="' + href + '"]')) continue;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
    }
  }, []);

  return (
    <>
      {styles.map((href) => <link key={href} rel="preload" as="style" href={href} />)}
      <noscript>
        {styles.map((href) => <link key={href} rel="stylesheet" href={href} />)}
      </noscript>
    </>
  );
}
