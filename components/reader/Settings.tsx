"use client";
import { FONTS, RATES, SIZES, SPACINGS, THEMES, WIDTHS, type Prefs } from "@/lib/reader/prefs";
import type { Narration } from "./useNarration";

function Choice<T extends string | number>({ label, options, value, onPick, samples }: {
  label: string;
  options: readonly (readonly [string, T])[];
  value: T;
  onPick: (value: T) => void;
  samples?: boolean;
}) {
  return (
    <div className="rd-setting" role="group" aria-label={label}>
      <span className="rd-setting-name">{label}</span>
      <div className="rd-choices">
        {options.map(([name, option]) => (
          <button key={name} type="button" aria-pressed={value === option} data-sample={samples ? name : undefined}
            style={samples && label === "Font" ? { fontFamily: String(option) } : undefined}
            onClick={() => onPick(option)}>{name}</button>
        ))}
      </div>
    </div>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="rd-switch" onClick={() => onChange(!on)}>
      {label}<span aria-hidden="true" />
    </button>
  );
}

export default function Settings({ prefs, update, narration }: { prefs: Prefs; update: (patch: Prefs) => void; narration: Narration }) {
  // A reader who never chose a size has the page's own, which is close to 19 px.
  const at = SIZES.findIndex((size) => `${size}px` === (prefs.fontSize ?? "19px"));
  const resize = (by: number) => update({ fontSize: `${SIZES[Math.min(SIZES.length - 1, Math.max(0, at + by))]}px` });
  const changed = ["fontSize", "fontFamily", "theme", "spacing", "width", "focus", "figures", "rate", "voice"].some((key) => key in prefs);
  return (
    <>
      <div className="rd-setting" role="group" aria-label="Text size">
        <span className="rd-setting-name">Text size</span>
        <div className="rd-choices rd-size">
          <button type="button" aria-label="Smaller text" disabled={at === 0} onClick={() => resize(-1)}><small>A</small></button>
          <span className="rd-steps" aria-hidden="true">{SIZES.map((size, i) => <i key={size} data-on={i <= at || undefined} />)}</span>
          <button type="button" aria-label="Larger text" disabled={at === SIZES.length - 1} onClick={() => resize(1)}><big>A</big></button>
        </div>
        <span className="lb-visually-hidden" role="status">{SIZES[at]} pixels</span>
      </div>
      <Choice label="Page" options={THEMES} value={prefs.theme ?? ""} samples onPick={(theme) => update({ theme })} />
      <Choice label="Font" options={FONTS} value={prefs.fontFamily ?? FONTS[0][1]} samples onPick={(fontFamily) => update({ fontFamily })} />
      <Choice label="Line spacing" options={SPACINGS} value={prefs.spacing ?? SPACINGS[1][1]} onPick={(spacing) => update({ spacing })} />
      <div className="rd-wide-only">
        <Choice label="Line length" options={WIDTHS} value={prefs.width ?? WIDTHS[1][1]} onPick={(width) => update({ width })} />
      </div>
      <Switch label="Dim all but the current paragraph" on={!!prefs.focus} onChange={(focus) => update({ focus })} />
      <Switch label="Drawings in the text" on={prefs.figures !== false} onChange={(figures) => update({ figures })} />
      {narration.supported && (
        <div className="rd-speeds">
          <Choice label="Listening speed" options={RATES.map((rate) => [`${rate}×`, rate] as const)} value={prefs.rate ?? 1} onPick={(rate) => update({ rate })} />
        </div>
      )}
      {narration.voices.length + (narration.recordedBy ? 1 : 0) > 1 && (
        <label className="rd-setting rd-voice">
          <span className="rd-setting-name">Voice</span>
          <select value={prefs.voice ?? (narration.recordedBy ? "" : narration.voices[0].voiceURI)} onChange={(event) => update({ voice: event.target.value || undefined })}>
            {narration.recordedBy && <option value="">{narration.recordedBy}, a computer voice</option>}
            {narration.voices.map(({ voiceURI, name, lang }) => <option key={voiceURI} value={voiceURI}>{name} ({lang})</option>)}
          </select>
        </label>
      )}
      {changed && (
        <button type="button" className="rd-text-button" onClick={() => update({
          fontSize: undefined, fontFamily: undefined, theme: undefined, spacing: undefined, width: undefined,
          focus: undefined, figures: undefined, rate: undefined, voice: undefined,
        })}>Back to standard settings</button>
      )}
    </>
  );
}
