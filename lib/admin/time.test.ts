import { describe, expect, it } from "vitest";
import { agoLabel, count, dateLabel, fromLocalInput, momentLabel, toLocalInput } from "./time";

const NOW = Date.parse("2026-12-24T10:00:00Z");

describe("labels", () => {
  it("gives the day in the reader's zone", () => {
    expect(dateLabel("2026-12-24T23:30:00Z")).toBe("24 Dec 2026");
    expect(dateLabel("2026-12-24T23:30:00Z", "Africa/Cairo")).toBe("25 Dec 2026");
    expect(dateLabel(null)).toBe("No date");
    expect(dateLabel("nonsense")).toBe("No date");
  });
  it("adds the year only when it is another one", () => {
    expect(momentLabel("2026-12-29T07:00:00Z", "Africa/Cairo", NOW)).toBe("Tue 29 Dec, 09:00");
    expect(momentLabel("2027-01-05T07:00:00Z", "UTC", NOW)).toBe("Tue 5 Jan 2027, 07:00");
  });
  it("counts back and ahead", () => {
    expect(agoLabel("2026-12-24T09:59:30Z", NOW)).toBe("just now");
    expect(agoLabel("2026-12-24T09:59:00Z", NOW)).toBe("1 minute ago");
    expect(agoLabel("2026-12-24T07:00:00Z", NOW)).toBe("3 hours ago");
    expect(agoLabel("2026-12-26T11:00:00Z", NOW)).toBe("in 2 days");
    expect(agoLabel("2026-10-01T11:00:00Z", NOW)).toBe("1 Oct 2026");
  });
});

describe("the date and time field", () => {
  it("goes there and back", () => {
    const iso = "2026-12-29T07:15:00.000Z";
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(toLocalInput(null)).toBe("");
    expect(fromLocalInput("")).toBeNull();
  });
});

it("counts in words", () => {
  expect(count(1, "person", "people")).toBe("1 person");
  expect(count(1204, "visit")).toBe("1,204 visits");
});
