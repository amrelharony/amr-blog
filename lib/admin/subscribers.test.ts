import { describe, expect, it } from "vitest";
import { askedLately, atDomain, firstShow, growth, isBig, maskEmail, pick, readDomain, standing, tally, toCsv, type Person } from "./subscribers";

const now = Date.parse("2026-12-24T12:00:00Z");
const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
let n = 0;
const person = (p: Partial<Person> = {}): Person => ({ id: `p${++n}`, email: `r${n}@bank.com`, job_title: null, created_at: ago(10), confirmed: true, unsubscribed_at: null, frequency: "digest", ...p });

describe("where people stand", () => {
  const list = [person(), person({ frequency: "instant" }), person({ confirmed: false, frequency: "instant" }), person({ confirmed: null }), person({ unsubscribed_at: ago(1) }), person({ confirmed: false, unsubscribed_at: ago(1) })];
  it("puts leaving before confirming", () => {
    expect(list.map(standing)).toEqual(["on", "on", "waiting", "waiting", "left", "left"]);
  });
  it("counts the rhythm only of those who get email", () => {
    expect(tally(list)).toEqual({ on: 2, waiting: 2, left: 2, all: 6, instant: 1, digest: 1 });
  });
  it("opens with whoever there is", () => {
    expect(firstShow(tally(list))).toBe("on");
    expect(firstShow(tally([person({ confirmed: false })]))).toBe("waiting");
    expect(firstShow(tally([]))).toBe("all");
  });
});

describe("pick", () => {
  const a = person({ email: "zoe@bank.com", job_title: "Head of Payments", created_at: ago(3) });
  const b = person({ email: "adam@fintech.io", job_title: "Engineer", created_at: ago(1) });
  const c = person({ email: "left@bank.com", created_at: ago(2), unsubscribed_at: ago(0) });
  const d = person({ email: "gone@bank.com", created_at: ago(1), unsubscribed_at: ago(1) });
  const find = (q: string) => pick([a, b, c, d], { show: "all", q, sort: "name" }).map((p) => p.email);
  it("looks for every word in the address and the job", () => {
    expect(find("BANK payments")).toEqual(["zoe@bank.com"]);
    expect(find("  ")).toHaveLength(4);
    expect(find("nobody")).toEqual([]);
  });
  it("sorts by sign-up, and those who left by the day they did", () => {
    expect(pick([a, b], { show: "on", q: "", sort: "newest" })).toEqual([b, a]);
    expect(pick([a, b], { show: "on", q: "", sort: "oldest" })).toEqual([a, b]);
    expect(pick([a, b, c, d], { show: "left", q: "", sort: "newest" })).toEqual([c, d]);
  });
  it("leaves the list it was given in order", () => {
    const list = [a, b];
    pick(list, { show: "all", q: "", sort: "newest" });
    expect(list).toEqual([a, b]);
  });
});

describe("growth", () => {
  it("says nothing about a handful of people, or about a list that came in one go", () => {
    expect(growth([person(), person()], now)).toBeNull();
    expect(growth(Array.from({ length: 20 }, () => person({ created_at: ago(5) })), now)).toBeNull();
  });
  it("counts people from the day they signed up to the day they left", () => {
    const list = [...Array.from({ length: 6 }, () => person({ created_at: ago(200) })), person({ created_at: ago(20) }), person({ created_at: ago(10) }), person({ created_at: ago(5), unsubscribed_at: ago(2) }), person({ confirmed: false, created_at: ago(1) })];
    const g = growth(list, now)!;
    const on = (days: number) => g.points[89 - days].views;
    expect(g.points).toHaveLength(90);
    expect(g.points[89].day).toBe("2026-12-24");
    expect([on(89), on(21), on(20), on(5), on(3), on(2), on(0)]).toEqual([6, 6, 7, 9, 9, 8, 8]);
    expect([g.joined, g.left]).toEqual([3, 1]);
  });
});

describe("export", () => {
  it("keeps the columns and disarms formulas", () => {
    const csv = toCsv([person({ email: "a@b.co", job_title: '=1+1 "x"', created_at: "2026-01-02T03:04:05Z", frequency: null }), person({ email: "c@d.co", confirmed: null, unsubscribed_at: ago(1), created_at: "2026-01-02T03:04:05Z", frequency: "instant" })]);
    expect(csv.split("\r\n")).toEqual([
      "email,job_title,confirmed,unsubscribed,frequency,created_at",
      `"a@b.co","'=1+1 ""x""","true","false","digest","2026-01-02T03:04:05Z"`,
      '"c@d.co","","false","true","instant","2026-01-02T03:04:05Z"',
    ]);
  });
});

describe("addresses", () => {
  it("masks all but the first letter and the domain", () => {
    expect(maskEmail("amr@gmail.com")).toBe("a…@gmail.com");
    expect(maskEmail("nonsense")).toBe("…");
    expect(maskEmail("@x.com")).toBe("…");
  });
  it("holds a second confirmation back for an hour", () => {
    expect(askedLately(new Date(now - 59 * 60_000).toISOString(), now)).toBe(true);
    expect(askedLately(new Date(now - 61 * 60_000).toISOString(), now)).toBe(false);
    expect(askedLately(undefined, now)).toBe(false);
  });
});

describe("readDomain", () => {
  it("finds the bare domain in an address, a link or a domain", () => {
    for (const typed of ["mailinator.com", " Mailinator.COM. ", "@mailinator.com", "someone@mailinator.com", "https://www.mailinator.com/inbox?x=1", "www.mailinator.com", "http://mailinator.com:8080", "mailto:a@mailinator.com"])
      expect(readDomain(typed)).toEqual({ domain: "mailinator.com" });
    expect(readDomain("mail.example.co.uk")).toEqual({ domain: "mail.example.co.uk" });
    expect(readDomain("bücher.de")).toEqual({ domain: "xn--bcher-kva.de" });
  });
  it("refuses what is no domain, and what is blocked already", () => {
    for (const typed of ["", "   ", "gmail", "a b.com", "-x.com", "x..com", "1.2.3.4", "a.com, b.com", "http://"]) expect(readDomain(typed)).toHaveProperty("problem");
    expect(readDomain("WWW.Yopmail.com", ["yopmail.com"])).toEqual({ problem: "yopmail.com is blocked already." });
  });
  it("knows the domains many people use", () => {
    expect(["gmail.com", "yahoo.co.uk", "hotmail.fr", "outlook.com", "icloud.com"].every(isBig)).toBe(true);
    expect(["mailinator.com", "notgmail.com", "yahoo.example.com"].some(isBig)).toBe(false);
  });
  it("counts the people on the list at a domain, not at one that ends alike", () => {
    expect(atDomain([person({ email: "a@Bank.com" }), person({ email: "a@mybank.com" }), person({ email: "b@bank.com", unsubscribed_at: ago(1) })], "bank.com")).toBe(1);
  });
});
