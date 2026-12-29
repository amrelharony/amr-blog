// Automatic reports follow the same exclusions as the public outcomes client.
// This gate does not cover deliberate actions such as commenting or reacting.
export function canReportReading(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !nav.globalPrivacyControl && nav.doNotTrack !== "1" &&
    (window as Window & { doNotTrack?: string }).doNotTrack !== "1" &&
    !nav.webdriver && !(document as Document & { prerendering?: boolean }).prerendering;
}
