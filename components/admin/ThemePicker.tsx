"use client";
import { useSyncExternalStore } from "react";
import { applyMode, getMode, type ThemeMode } from "@/lib/theme";
import Icon, { type IconName } from "./Icon";

const MODES: [ThemeMode, string, IconName][] = [["light", "Light", "sun"], ["dark", "Dark", "moon"], ["auto", "As this device", "device"]];
const watch = (changed: () => void) => {
  window.addEventListener("thememodechange", changed);
  return () => window.removeEventListener("thememodechange", changed);
};

export default function ThemePicker() {
  const mode = useSyncExternalStore(watch, getMode, () => null);
  return (
    <div className="adm-theme" role="group" aria-label="Colours">
      {MODES.map(([key, label, icon]) => (
        <button key={key} type="button" aria-pressed={mode === key} aria-label={label} title={label} onClick={() => applyMode(key)}>
          <Icon name={icon} size={17} />
        </button>
      ))}
    </div>
  );
}
