"use client";
import { useState } from "react";
import styles from "./review.module.css";

export default function Decision({ ar = false }: { ar?: boolean }) {
  const [tried, setTried] = useState<number | null>(null);
  const solved = tried === 15;
  return (
    <div className={styles.choices} role="group" aria-label={ar ? "اختر عدد الحالات" : "Choose the number of investigations"}>
      {[10, 15, 20].map(n => <button key={n} type="button" aria-pressed={tried === n} onClick={() => {
        if (!solved && n === 15) document.dispatchEvent(new CustomEvent("ae:outcome", {
          detail: { action: "completed", content: "review-capacity" },
        }));
        setTried(n);
      }}>{n}</button>)}
      <span role="status">{tried !== null && (solved
        ? (ar ? "صحيح. استخدمت الدقائق الـ٢٤٠ كاملة." : "Exactly. That uses all 240 minutes.")
        : tried < 15
          ? (ar ? "يتبقّى ٤٠ دقيقة. جرّب عددًا أكبر." : "You still have 40 minutes. Try a larger number.")
          : (ar ? "تجاوزت الوقت بـ٤٠ دقيقة. جرّب عددًا أقل." : "You are 40 minutes over. Try a smaller number."))}</span>
    </div>
  );
}
