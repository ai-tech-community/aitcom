export function assertRedesignSeedTarget() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const target = URL.canParse(databaseUrl) ? new URL(databaseUrl) : undefined;
  if (
    !target ||
    !["postgres:", "postgresql:"].includes(target.protocol) ||
    target.host !== "127.0.0.1:55432" ||
    target.pathname !== "/aitcom_test" ||
    target.search ||
    target.hash
  ) {
    throw new Error(
      "Refusing to seed: DATABASE_URL must point to 127.0.0.1:55432/aitcom_test.",
    );
  }
  if (process.env.PAYLOAD_PUSH === "true") {
    throw new Error("Refusing to seed with PAYLOAD_PUSH=true.");
  }
  const localProxy = "127.0.0.1:5434";
  process.env.NEON_LOCAL_PROXY ??= localProxy;
  if (process.env.NEON_LOCAL_PROXY !== localProxy) {
    throw new Error(
      "Refusing to seed through a proxy other than the local test proxy.",
    );
  }
}
