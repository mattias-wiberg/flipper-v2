const unusedTrialValue = false;
const trialNumber: number = "intentional type mismatch";

test("intentionally fails the PR checks trial", () => {
  expect(trialNumber).toBe(110);
});
