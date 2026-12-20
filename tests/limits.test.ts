import { expect, it } from "vitest";
import { parseLimits } from "../src/limits";
it("uses the two Claude windows, not model specific or extra usage", () => {
  expect(
    parseLimits("claude", [
      "Current session",
      "██████ 17% used",
      "Resets 4pm",
      "Current week (all models)",
      "   100% used",
      "Current week (Sonnet only)",
      " 2% used",
    ]),
  ).toEqual({ session: 83, weekly: 0 });
});
it("keeps Codex remaining percentages and ignores context", () => {
  expect(
    parseLimits("codex", [
      "│ Context window: [  ] 98% left",
      "│ 5h limit: [█░] 0% left (resets 14:03)",
      "│ Weekly limit: [████] 91% left",
    ]),
  ).toEqual({ session: 0, weekly: 91 });
});
it("does not invent remaining limits from unrelated percentages or missing results", () => {
  expect(
    parseLimits("codex", ["context left: 99%", "5h limit: 101% left"]),
  ).toEqual({});
  expect(
    parseLimits("claude", [
      "Current session",
      "No usage to report",
      "Current week",
      " 2% used",
    ]),
  ).toEqual({ weekly: 98 });
  expect(
    parseLimits("claude", ["Current week (Sonnet only)", " 2% used"]),
  ).toEqual({});
});
