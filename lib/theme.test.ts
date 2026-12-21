import { afterEach, describe, expect, it, vi } from "vitest";
import { getMode, resolveLight } from "./theme";

afterEach(() => { vi.unstubAllGlobals(); });

describe("the shared site theme", () => {
  it("lets device mode override an older local choice and respond to OS changes", () => {
    vi.stubGlobal("document", { cookie: "other=1; amr_theme=auto; example=2" });
    vi.stubGlobal("localStorage", { getItem: () => "dark" });
    let light = true;
    vi.stubGlobal("window", { matchMedia: () => ({ matches: light }) });
    expect(getMode()).toBe("auto");
    expect(resolveLight(getMode())).toBe(true);
    light = false;
    expect(resolveLight(getMode())).toBe(false);
  });

  it("uses the local preference when no valid shared choice exists", () => {
    vi.stubGlobal("document", { cookie: "amr_theme=unknown" });
    vi.stubGlobal("localStorage", { getItem: () => "light" });
    expect(getMode()).toBe("light");
  });
});
