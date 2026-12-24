import { afterEach, describe, expect, it, vi } from "vitest";
import { readLink, reviewPath } from "./review-link";

const TOKEN = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222", DRAFT = "33333333-3333-4333-8333-333333333333";
const signedToken = (part: unknown, secret?: string, article = DRAFT) => { const l = readLink(part, secret); return l?.fits(article) ? l.token : null; };
const part = (path: string | null) => path!.replace("/review/", "");
afterEach(() => vi.unstubAllEnvs());

describe("the address of a review link", () => {
  it("opens with its own signature", () => {
    const path = reviewPath(TOKEN, DRAFT, "secret");
    expect(path).toMatch(/^\/review\/11111111-1111-4111-8111-111111111111\.[\w-]{21}[AQgw]$/);
    expect(signedToken(part(path), "secret")).toBe(TOKEN);
  });
  it("is the same each time, so that it can be copied again", () => {
    expect(reviewPath(TOKEN, DRAFT, "secret")).toBe(reviewPath(TOKEN, DRAFT, "secret"));
  });
  it("does not open with the token alone, another link's signature or one from another key", () => {
    const own = part(reviewPath(TOKEN, DRAFT, "secret")), sign = own.split(".")[1];
    for (const v of [TOKEN, `${TOKEN}.`, `${OTHER}.${sign}`, part(reviewPath(TOKEN, DRAFT, "old secret")), own.slice(0, -1), `${own}A`, `${own}.x`, own.replace(sign, sign.toLowerCase()), ` ${own}`, `.${sign}`, "", null, undefined, 5, [own]])
      expect(signedToken(v, "secret")).toBeNull();
  });
  it("does not open another draft that its row was pointed at", () => {
    expect(signedToken(part(reviewPath(TOKEN, DRAFT, "secret")), "secret", OTHER)).toBeNull();
  });
  it("fails closed without a service key", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(reviewPath(TOKEN, DRAFT)).toBeNull();
    expect(signedToken(`${TOKEN}.${"A".repeat(22)}`)).toBeNull();
    expect(signedToken(part(reviewPath(TOKEN, DRAFT, "secret")))).toBeNull();
  });
  it("signs nothing that is no token", () => {
    expect(reviewPath("../admin", DRAFT, "secret")).toBeNull();
  });
  it("gives neither the key nor anything it was made from away", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    expect(reviewPath(TOKEN, DRAFT)).not.toContain("service-key");
    expect(signedToken(part(reviewPath(TOKEN, DRAFT)))).toBe(TOKEN);
  });
});
