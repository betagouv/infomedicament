import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCanonicalMedicineSlug } from "./canonicalMedicineSlug";

const mocks = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("@/db", () => ({
  default: {
    selectFrom: () => ({
      where: () => ({
        select: () => ({ executeTakeFirst: mocks.lookup }),
      }),
    }),
  },
}));

describe("cached canonical medicine slug", () => {
  let namespace = 0;
  const canonical = "doliprane-1000-mg-comprime-60234100";

  beforeEach(() => {
    // Move beyond the previous test's cache lifetime; the real adapter keeps
    // its bounded local fallback in module state.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(
      Date.UTC(2030, 0, 1) + namespace++ * 2 * 24 * 60 * 60 * 1000,
    );
    vi.stubEnv("REDIS_URL", "");
    vi.stubEnv("SCALINGO_REDIS_URL", "");
    mocks.lookup.mockReset();
    mocks.lookup.mockResolvedValue({
      CIS: 60234100,
      title: "DOLIPRANE 1000 mg, comprimé",
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("reuses the cached result without querying the database again", async () => {
    expect(await getCanonicalMedicineSlug(60234100)).toBe(canonical);
    expect(await getCanonicalMedicineSlug(60234100)).toBe(canonical);
    expect(mocks.lookup).toHaveBeenCalledTimes(1);
  });

  it("shares a lookup between concurrent requests", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => getCanonicalMedicineSlug(60234100)),
    );
    expect(results).toEqual(Array(10).fill(canonical));
    expect(mocks.lookup).toHaveBeenCalledTimes(1);
  });

  it("caches missing medicines", async () => {
    mocks.lookup.mockResolvedValue(undefined);
    expect(await getCanonicalMedicineSlug(99999999)).toBeUndefined();
    expect(await getCanonicalMedicineSlug(99999999)).toBeUndefined();
    expect(mocks.lookup).toHaveBeenCalledTimes(1);
  });

  it("keeps different medicines in separate cache entries", async () => {
    await getCanonicalMedicineSlug(60234100);
    mocks.lookup.mockResolvedValue({ CIS: 12345678, title: "Other medicine" });
    expect(await getCanonicalMedicineSlug(12345678)).toBe(
      "other-medicine-12345678",
    );
    expect(await getCanonicalMedicineSlug(60234100)).toBe(canonical);
    expect(mocks.lookup).toHaveBeenCalledTimes(2);
  });

  it("refreshes the slug after 24 hours", async () => {
    await getCanonicalMedicineSlug(60234100);
    mocks.lookup.mockResolvedValue({ CIS: 60234100, title: "Updated name" });
    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
    expect(await getCanonicalMedicineSlug(60234100)).toBe(
      "updated-name-60234100",
    );
    expect(mocks.lookup).toHaveBeenCalledTimes(2);
  });

  it("allows retrying after a database failure", async () => {
    mocks.lookup.mockRejectedValueOnce(new Error("Database unavailable"));
    await expect(getCanonicalMedicineSlug(60234100)).rejects.toThrow(
      "Database unavailable",
    );
    expect(await getCanonicalMedicineSlug(60234100)).toBe(canonical);
    expect(mocks.lookup).toHaveBeenCalledTimes(2);
  });
});
