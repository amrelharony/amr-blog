"use client";
import { useEffect, useState } from "react";
import { initAudio, isEnabled, setEnabled } from "@/lib/audio/spatial";

// Audio on/off toggle. Mounting also initializes the spatial-audio engine
// (gesture gate + delegated hover/click listeners).
export default function AudioToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    initAudio();
    setOn(isEnabled());
  }, []);

  const toggle = () => setOn(setEnabled(!on));

  return (
    <button
      className={"sc-btn" + (on ? " active" : "")}
      onClick={toggle}
      title={on ? "Sound on" : "Sound off"}
      aria-label="Toggle sound effects"
      aria-pressed={on}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-5v16l-5-5H3Z" />
        <path d={on ? "M16 8q4 4 0 8m3-11q6 7 0 14" : "m16 9 6 6m0-6-6 6"} />
      </svg>
    </button>
  );
}
