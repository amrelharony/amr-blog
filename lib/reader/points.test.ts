import { describe, expect, it } from "vitest";
import { takeaways } from "./points";

describe("key takeaways", () => {
  it("keeps names and abbreviations whole", () => {
    expect(takeaways("H.H. Gregg's frantic growth hid its debts. It closed in 2017.")).toEqual([
      "H.H. Gregg's frantic growth hid its debts.", "It closed in 2017."]);
    expect(takeaways("The U.S. Federal Reserve and Dr. Smith met J.P. Morgan.")).toEqual([
      "The U.S. Federal Reserve and Dr. Smith met J.P. Morgan."]);
  });
  it("still ends a sentence that ends in one", () => {
    expect(takeaways("Sales fell in the U.S. The firm closed.")).toEqual(["Sales fell in the U.S.", "The firm closed."]);
    expect(takeaways("One. Two! Three?")).toEqual(["One.", "Two!", "Three?"]);
  });
  it("does not cut a long sentence, and keeps lines apart", () => {
    const long = `Banks ${"check the customer, the account, the device and the payment, ".repeat(6)}and then they pay.`;
    expect(takeaways(long)).toEqual([long]);
    expect(takeaways("First point\nSecond point")).toEqual(["First point", "Second point"]);
    expect(takeaways("")).toEqual([]);
  });
});
