import { describe, expect, it } from "vitest";
import { currentDeadlineIndex } from "./StudentTaskDetail";

const entry = (name: string, day: number, id: number | null = null) => ({
  id,
  name,
  date: `2026-12-${String(day).padStart(2, "0")}T00:00:00Z`,
});

describe("currentDeadlineIndex", () => {
  const timeline = [
    entry("Review deadline", 1),
    entry("Round 2 peer review", 20, 7),
    entry("Review deadline (round 2)", 25),
  ];

  // For "review", the next review deadline still ahead is chosen, skipping past and non-deadline rows.
  it("picks the upcoming deadline, not an earlier round or a review entry", () => {
    expect(currentDeadlineIndex(timeline, "review", new Date("2026-12-10T00:00:00Z"))).toBe(2);
  });

  // With no deadline left ahead, nothing is highlighted.
  it("is -1 once every matching deadline has passed", () => {
    expect(currentDeadlineIndex(timeline, "review", new Date("2026-12-30T00:00:00Z"))).toBe(-1);
  });
});
