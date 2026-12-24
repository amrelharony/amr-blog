import { expect, it } from "vitest";
import { announced } from "./announced";

it("tells who got the email about a new article, and who still gets it", () => {
  const of = (status: string, recipient_count: number, batch_remaining: number) => announced({ status, recipient_count, batch_remaining });
  expect(announced(null)).toEqual({ told: null, waiting: 0, midway: false });
  expect(of("sent", 23, 0)).toEqual({ told: 23, waiting: 0, midway: false });
  expect(of("sent", 0, 0)).toEqual({ told: 0, waiting: 0, midway: false }); // marked as announced, nobody was written to
  expect(of("pending", 23, 13)).toEqual({ told: 10, waiting: 13, midway: false });
  expect(of("in_progress", 23, 23)).toEqual({ told: 0, waiting: 23, midway: true });
});
