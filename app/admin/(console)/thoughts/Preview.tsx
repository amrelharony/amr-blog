"use client";
import { readingTime } from "@/lib/microblog-format";
import { previewHtml, type ThoughtForm } from "@/lib/admin/thought-form";

/** The thought as components/ThoughtsFeed.tsx shows it, in the site's own styles (app/thoughts.css). */
export default function Preview({ form, pinned }: { form: ThoughtForm; pinned?: boolean }) {
  const text = form.text.trim();
  const answers = form.poll?.answers.map((a) => a.text.trim()).filter(Boolean) ?? [];
  const poll = form.poll && (form.poll.question.trim() || answers.length > 0);
  return (
    <figure className="th-see">
      <figcaption>As readers see it</figcaption>
      <div className={`blog-post visible${pinned ? " pinned" : ""}`}>
        {text ? <div className="blog-post-content" dangerouslySetInnerHTML={{ __html: previewHtml(text) }} /> : !poll && <div className="blog-post-content th-ghost">What you write appears here.</div>}
        {poll && (
          <div className="blog-poll">
            <div className="blog-poll-q">{form.poll!.question.trim() || "Your question"}</div>
            {(answers.length ? answers : ["First answer", "Second answer"]).map((a, i) => (
              <div key={i} className="blog-poll-opt"><span className="poll-label">{a}</span></div>
            ))}
          </div>
        )}
        <div className="blog-post-meta">
          <span>just now{text && <span className="blog-reading-time">· {readingTime(text)}</span>}</span>
        </div>
      </div>
    </figure>
  );
}
