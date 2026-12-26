import { expect, it } from "vitest";
import { checkSweep } from "./check-sweep.mjs";

const ok = {
  ok: true, status: 200, checkOnly: false, publishOk: true, notificationsOk: true,
  notifications: { failed: 0, down: 0, refused: 0, queryErrors: 0, unconfigured: 0 },
};

it("requires the right mode and response even on HTTP 200", () => {
  expect(checkSweep(ok, "200", false)).toBeNull();
  const dry = { checkOnly: true, ok: true };
  expect(checkSweep(dry, "200", true)).toBeNull();
  expect(checkSweep(dry, "200", false)).toBeTruthy();
  expect(checkSweep(ok, "200", true)).toBeTruthy();
  for (const body of [null, undefined, {}, { ok: true }, { ...ok, ok: false }, { ...ok, status: 503 },
    { ...ok, publishOk: false }, { ...ok, notificationsOk: false }, { ...ok, notifications: undefined }]) {
    expect(checkSweep(body, "200", false)).toBeTruthy();
  }
  for (const status of ["no response", "301", "401", "500", "502"]) {
    expect(checkSweep(ok, status, false)).toBeTruthy();
    expect(checkSweep(dry, status, true)).toBeTruthy();
  }
});

it("distinguishes notification errors without echoing private data", () => {
  for (const reason of Object.keys(ok.notifications)) {
    const body = { ...ok, notifications: { ...ok.notifications, [reason]: 1 }, error: "private" };
    const message = checkSweep(body, "200", false);
    expect(message).toContain(reason);
    expect(message).not.toContain("private");
  }
});
