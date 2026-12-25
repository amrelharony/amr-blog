import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseSignup, saveSignup, type Signup } from "./subscribe";

type Row = Record<string, unknown>;

/** Just enough of the client: one table of subscribers and one of blocked domains. */
function database(rows: Row[], blocked: string[] = [], onInsert?: () => void) {
  const from = (table: string) => {
    const filters: [string, unknown][] = [];
    let change: Row | null = null;
    const hits = () =>
      (table === "blocked_email_domains" ? blocked.map((domain) => ({ domain }) as Row) : rows).filter((row) =>
        filters.every(([column, value]) => row[column] === value),
      );
    const query = {
      select: () => query,
      limit: () => query,
      eq: (column: string, value: unknown) => (filters.push([column, value]), query),
      update: (row: Row) => ((change = row), query),
      insert: async (row: Row) => {
        onInsert?.();
        if (rows.some((r) => r.email === row.email)) return { error: { code: "23505" } };
        rows.push({ id: rows.length + 1, ...row });
        return { error: null };
      },
      maybeSingle: async () => ({ data: hits()[0] ?? null, error: null }),
      then: (done: (r: unknown) => unknown) => {
        if (change) hits().forEach((row) => Object.assign(row, change));
        return Promise.resolve({ data: hits(), error: null }).then(done);
      },
    };
    return query;
  };
  return { from } as unknown as SupabaseClient;
}

const signup: Signup = { email: "me@bank.example", frequency: "instant" };

describe("parseSignup", () => {
  it("cleans the form", () => {
    expect(
      parseSignup({ email: " Me@Bank.example ", jobTitle: " Analyst ", phone: " ", frequency: "instant" }),
    ).toEqual(signup);
    expect(parseSignup({ email: "me@bank.example", jobTitle: "x", frequency: "hourly" })).toMatchObject({
      frequency: "digest",
    });
  });

  it("says what is wrong", () => {
    for (const email of [undefined, 4, "", "me", "me@bank", "a b@bank.example", "a@b.example,c@d.example", `${"a".repeat(250)}@b.example`]) {
      expect(parseSignup({ email, jobTitle: "x" })).toEqual({ problem: "Please enter a valid email address." });
    }
    expect(parseSignup({ email: signup.email })).toEqual({ email: signup.email, frequency: "digest" });
    for (const body of [null, "text", 3, []]) expect(parseSignup(body)).toHaveProperty("problem");
  });
});

describe("saveSignup", () => {
  it("saves a new address as unconfirmed, with the token it returns", async () => {
    const rows: Row[] = [];
    const result = await saveSignup(database(rows), signup);
    expect(result).toEqual({ state: "pending", token: rows[0].confirmation_token });
    expect(rows[0]).toMatchObject({ email: "me@bank.example", confirmed: false, frequency: "instant" });
    expect(rows[0]).not.toHaveProperty("job_title");
    expect(rows[0]).not.toHaveProperty("phone");
  });

  it("gives someone who never confirmed a new token, and keeps their phone number", async () => {
    const rows: Row[] = [
      { id: 1, email: signup.email, confirmed: false, unsubscribed_at: null, confirmation_token: "old", phone: "123" },
    ];
    const result = await saveSignup(database(rows), signup);
    expect(result).toEqual({ state: "pending", token: rows[0].confirmation_token });
    expect(rows).toHaveLength(1);
    expect(rows[0].confirmation_token).not.toBe("old");
    expect(rows[0].phone).toBe("123");
  });

  it("asks someone who left to confirm again", async () => {
    const rows: Row[] = [{ id: 1, email: signup.email, confirmed: true, unsubscribed_at: "2026-01-01" }];
    expect((await saveSignup(database(rows), signup)).state).toBe("pending");
    expect(rows[0]).toMatchObject({ confirmed: false, unsubscribed_at: null });
  });

  it("leaves a current subscriber alone", async () => {
    const rows: Row[] = [{ id: 1, email: signup.email, confirmed: true, unsubscribed_at: null, frequency: "digest" }];
    expect(await saveSignup(database(rows), signup)).toEqual({ state: "subscribed" });
    expect(rows[0].frequency).toBe("digest");
  });

  it("refuses blocked domains", async () => {
    const rows: Row[] = [];
    expect(await saveSignup(database(rows, ["bank.example"]), signup)).toEqual({ state: "blocked" });
    expect(rows).toEqual([]);
  });

  it("recovers when the same address is saved at the same moment", async () => {
    const rows: Row[] = [];
    const other = () => {
      if (rows.length === 0) rows.push({ id: 9, email: signup.email, confirmed: false, unsubscribed_at: null });
    };
    const result = await saveSignup(database(rows, [], other), signup);
    expect(result).toEqual({ state: "pending", token: rows[0].confirmation_token });
    expect(rows).toHaveLength(1);
  });
});
