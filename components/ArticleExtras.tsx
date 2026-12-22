"use client";
import { useEffect } from "react";

// Small additions to the server-rendered article: copy buttons on code, footnotes on
// hover and tweets. The reading tools are in components/reader.
// `slug` keys the effect: the App Router reuses this instance across /p/[slug]
// navigations, so a bare [] dep would leave it wired to the *previous* article.
export default function ArticleExtras({ slug }: { slug: string }) {
  useEffect(() => {
    const cleanups: Array<() => void> = [];

    const content = document.querySelector(".lb-content") as HTMLElement | null;

    // ── Copy-code buttons on fenced code blocks ──
    // The blocks arrive server-rendered (dangerouslySetInnerHTML), so the
    // button is injected here.
    if (content) {
      content.querySelectorAll("pre").forEach((pre) => {
        if (pre.querySelector(".lb-code-copy")) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "lb-code-copy";
        btn.title = "Copy code";
        btn.setAttribute("aria-label", "Copy code");
        btn.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i>';
        let timer: number | undefined;
        const onClick = async () => {
          const code = pre.querySelector("code")?.textContent || "";
          try {
            await navigator.clipboard.writeText(code);
          } catch {
            return; // clipboard unavailable — leave the button untouched
          }
          btn.classList.add("copied");
          btn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            btn.classList.remove("copied");
            btn.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i>';
          }, 2000);
        };
        btn.addEventListener("click", onClick);
        pre.appendChild(btn);
        cleanups.push(() => {
          window.clearTimeout(timer);
          btn.removeEventListener("click", onClick);
          btn.remove();
        });
      });
    }

    // ── Footnote hover tooltips ──
    const fnHandlers: Array<{ el: HTMLElement; enter: () => void; leave: () => void }> = [];
    document.querySelectorAll<HTMLElement>(".lb-fn-ref").forEach((ref) => {
      ref.id = "fnref-" + ref.dataset.fn;
      const enter = () => {
        document.querySelector(".lb-footnote-tooltip")?.remove();
        const tip = document.createElement("div");
        tip.className = "lb-footnote-tooltip";
        tip.textContent = ref.dataset.fnText || "";
        document.body.appendChild(tip);
        const rect = ref.getBoundingClientRect();
        tip.style.left = Math.min(rect.left, window.innerWidth - 340) + "px";
        tip.style.top = rect.bottom + window.scrollY + 6 + "px";
      };
      const leave = () => document.querySelector(".lb-footnote-tooltip")?.remove();
      ref.addEventListener("mouseenter", enter);
      ref.addEventListener("mouseleave", leave);
      fnHandlers.push({ el: ref, enter, leave });
    });
    cleanups.push(() => {
      fnHandlers.forEach(({ el, enter, leave }) => {
        el.removeEventListener("mouseenter", enter);
        el.removeEventListener("mouseleave", leave);
      });
      document.querySelector(".lb-footnote-tooltip")?.remove();
    });

    // ── Twitter/X embeds ── processEmbeds emits <blockquote class="twitter-tweet">, but
    // widgets.js isn't loaded globally — hydrate it here when a tweet is present.
    if (content && content.querySelector(".twitter-tweet")) {
      const tw = window as Window & { twttr?: { widgets?: { load?: (el?: Element) => void } } };
      if (tw.twttr?.widgets?.load) tw.twttr.widgets.load(content);
      else if (!document.getElementById("twitter-wjs")) {
        const s = document.createElement("script");
        s.id = "twitter-wjs";
        s.src = "https://platform.twitter.com/widgets.js";
        s.async = true;
        document.body.appendChild(s);
      }
    }

    return () => cleanups.forEach((fn) => fn());
  }, [slug]);

  return null;
}
