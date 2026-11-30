import { expect, it } from "vitest";

// Throwaway probe: this failing test makes check fail on purpose so the
// openbot-event workflow can be verified against a real workflow_run failure.
it("probes the ci failure webhook", () => {
  expect("probe").toBe("failing on purpose");
});
