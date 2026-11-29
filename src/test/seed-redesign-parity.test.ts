import { afterEach, expect, it, vi } from "vitest";
import { assertRedesignSeedTarget } from "../../scripts/fixtures/redesign-seed-target";

afterEach(() => vi.unstubAllEnvs());

it.each([
  [undefined, "false"],
  ["postgres://127.0.0.1:55432/aitcom", "false"],
  ["postgres://test.example:55432/aitcom_test", "false"],
  ["postgres://127.0.0.1:55432/aitcom_test?sslmode=require", "false"],
])("rejects an unsafe fixture target (%s)", (url, push) => {
  vi.stubEnv("DATABASE_URL", url);
  vi.stubEnv("PAYLOAD_PUSH", push);
  expect(assertRedesignSeedTarget).toThrow(
    "DATABASE_URL must point to 127.0.0.1:55432/aitcom_test",
  );
});

it("rejects Payload push even on the allowed database", () => {
  vi.stubEnv("DATABASE_URL", "postgres://127.0.0.1:55432/aitcom_test");
  vi.stubEnv("PAYLOAD_PUSH", "true");
  expect(assertRedesignSeedTarget).toThrow("PAYLOAD_PUSH=true");
});

it("rejects a remote Neon proxy even on the allowed database", () => {
  vi.stubEnv("DATABASE_URL", "postgres://127.0.0.1:55432/aitcom_test");
  vi.stubEnv("PAYLOAD_PUSH", "false");
  vi.stubEnv("NEON_LOCAL_PROXY", "test.example:5434");
  expect(assertRedesignSeedTarget).toThrow("local test proxy");
});
