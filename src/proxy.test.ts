import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const logger = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
}));

vi.mock("@/lib/logger", () => ({ logger }));

const metadata = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("@/db/utils/canonicalMedicineSlug", () => ({
  getCanonicalMedicineSlug: metadata.lookup,
}));

import { proxy } from "./proxy";

describe("proxy request logging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    metadata.lookup.mockResolvedValue(undefined);
  });

  it("logs a structured event without query parameters", async () => {
    const req = new NextRequest("http://localhost/rechercher?query=sensitive", {
      headers: { "x-request-id": "existing-request-id" },
    });

    const response = await proxy(req);

    expect(response.headers.get("x-request-id")).toBe("existing-request-id");
    expect(logger.info).toHaveBeenCalledWith(
      {
        event: "http.request",
        request_id: "existing-request-id",
        method: "GET",
        path: "/rechercher",
        outcome: "forwarded",
      },
      "Request received: /rechercher",
    );
  });

  it("does not log static asset requests", async () => {
    const req = new NextRequest("http://localhost/_next/static/app.js", {
      headers: { "x-forwarded-for": "static-path" },
    });

    const response = await proxy(req);

    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers.get("X-RateLimit-Remaining")).toBeNull();
    expect(logger.info).not.toHaveBeenCalled();
  });

  it("logs non-static XHR calls", async () => {
    const req = new NextRequest("http://localhost/api/debug/memory", {
      headers: { "sec-fetch-dest": "empty" },
    });

    await proxy(req);

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "http.request",
        path: "/api/debug/memory",
        outcome: "forwarded",
      }),
      "Request received: /api/debug/memory",
    );
  });

  it("does not log static requests identified by their fetch destination", async () => {
    const req = new NextRequest("http://localhost/media/logo", {
      headers: { "sec-fetch-dest": "image" },
    });

    await proxy(req);

    expect(logger.info).not.toHaveBeenCalled();
  });
});

describe("proxy rate limiting configuration", () => {
  const originalRateLimit = process.env.RATE_LIMIT;
  const originalRateLimitEnabled = process.env.RATE_LIMIT_ENABLED;

  beforeEach(() => {
    vi.clearAllMocks();
    metadata.lookup.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalRateLimit === undefined) delete process.env.RATE_LIMIT;
    else process.env.RATE_LIMIT = originalRateLimit;

    if (originalRateLimitEnabled === undefined)
      delete process.env.RATE_LIMIT_ENABLED;
    else process.env.RATE_LIMIT_ENABLED = originalRateLimitEnabled;
  });

  it("allows overriding the default rate limit", async () => {
    process.env.RATE_LIMIT = "1";
    const headers = { "x-forwarded-for": "rate-limit-override" };

    expect(
      (
        await proxy(
          new NextRequest("http://localhost/medicaments/123", { headers }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await proxy(
          new NextRequest("http://localhost/medicaments/123", { headers }),
        )
      ).status,
    ).toBe(429);
  });

  it("allows disabling the global rate limit", async () => {
    process.env.RATE_LIMIT = "1";
    process.env.RATE_LIMIT_ENABLED = "false";
    const headers = { "x-forwarded-for": "rate-limit-disabled" };

    expect(
      (
        await proxy(
          new NextRequest("http://localhost/medicaments/123", { headers }),
        )
      ).status,
    ).toBe(200);
    const response = await proxy(
      new NextRequest("http://localhost/medicaments/123", { headers }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.has("X-RateLimit-Remaining")).toBe(false);
  });

  it("rate limits fetch requests", async () => {
    process.env.RATE_LIMIT = "1";
    const headers = {
      "sec-fetch-dest": "empty",
      "x-forwarded-for": "fetch-rate-limit",
    };

    expect(
      (await proxy(new NextRequest("http://localhost/api/data", { headers })))
        .status,
    ).toBe(200);
    expect(
      (await proxy(new NextRequest("http://localhost/api/data", { headers })))
        .status,
    ).toBe(429);
  });

  it("does not count RSC fetches against the page navigation limit", async () => {
    process.env.RATE_LIMIT = "1";
    const ip = "rsc-page-limit";
    const fetchHeaders = {
      "sec-fetch-dest": "empty",
      "x-forwarded-for": ip,
    };
    const documentHeaders = {
      "sec-fetch-dest": "document",
      "x-forwarded-for": ip,
    };

    for (let index = 0; index < 6; index++) {
      expect(
        (
          await proxy(
            new NextRequest(`http://localhost/articles?_rsc=${index}`, {
              headers: fetchHeaders,
            }),
          )
        ).status,
      ).toBe(200);
    }

    expect(
      (
        await proxy(
          new NextRequest("http://localhost/articles", {
            headers: documentHeaders,
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await proxy(
          new NextRequest("http://localhost/articles", {
            headers: documentHeaders,
          }),
        )
      ).status,
    ).toBe(429);
  });

  it("keeps API and page navigation quotas separate", async () => {
    process.env.RATE_LIMIT = "1";
    const ip = "separate-api-page-limits";
    const fetchHeaders = {
      "sec-fetch-dest": "empty",
      "x-forwarded-for": ip,
    };

    expect(
      (
        await proxy(
          new NextRequest("http://localhost/rechercher/autocomplete?s=para", {
            headers: fetchHeaders,
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await proxy(
          new NextRequest("http://localhost/rechercher/autocomplete?s=parac", {
            headers: fetchHeaders,
          }),
        )
      ).status,
    ).toBe(429);
    expect(
      (
        await proxy(
          new NextRequest("http://localhost/articles", {
            headers: {
              "sec-fetch-dest": "document",
              "x-forwarded-for": ip,
            },
          }),
        )
      ).status,
    ).toBe(200);
  });

  it("counts the advanced search endpoint against the API quota", async () => {
    process.env.RATE_LIMIT = "1";
    const headers = {
      "sec-fetch-dest": "empty",
      "x-forwarded-for": "advanced-search-api-quota",
    };
    expect(
      (
        await proxy(
          new NextRequest(
            "http://localhost/rechercher/advanced/results?holder=Exemple",
            { headers },
          ),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await proxy(
          new NextRequest(
            "http://localhost/rechercher/advanced/results?holder=Autre",
            { headers },
          ),
        )
      ).status,
    ).toBe(429);
    expect(
      (
        await proxy(
          new NextRequest("http://localhost/rechercher", {
            headers: { ...headers, "sec-fetch-dest": "document" },
          }),
        )
      ).status,
    ).toBe(200);
  });

  it("does not count static requests against the application rate limit", async () => {
    process.env.RATE_LIMIT = "1";
    const headers = {
      "sec-fetch-dest": "style",
      "x-forwarded-for": "static-rate-limit",
    };

    expect(
      (await proxy(new NextRequest("http://localhost/styles.css", { headers })))
        .status,
    ).toBe(200);
    expect(
      (await proxy(new NextRequest("http://localhost/styles.css", { headers })))
        .status,
    ).toBe(200);
    expect(logger.info).not.toHaveBeenCalled();
    expect(logger.warn).not.toHaveBeenCalled();
  });
});

describe("maintenance mode", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns a 503 maintenance page for application requests", async () => {
    vi.stubEnv("MAINTENANCE_MODE", "true");

    const response = await proxy(new NextRequest("http://localhost/api/data"));

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Retry-After")).toBe("3600");
    expect(await response.text()).toContain("maintenance");
  });

  it("rewrites other pages to the maintenance layout", async () => {
    vi.stubEnv("MAINTENANCE_MODE", "true");

    const response = await proxy(
      new NextRequest("http://localhost/medicaments/60234100"),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "http://localhost/maintenance",
    );
  });

  it("rewrites the homepage to the maintenance layout", async () => {
    vi.stubEnv("MAINTENANCE_MODE", "true");

    const response = await proxy(new NextRequest("http://localhost/"));

    expect(response.status).toBe(503);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "http://localhost/maintenance",
    );
  });

  it("allows static assets while maintenance mode is enabled", async () => {
    vi.stubEnv("MAINTENANCE_MODE", "true");

    const response = await proxy(
      new NextRequest("http://localhost/_next/static/app.js"),
    );

    expect(response.status).toBe(200);
  });

  it("allows normal requests when maintenance mode is disabled", async () => {
    vi.stubEnv("MAINTENANCE_MODE", "false");

    const response = await proxy(
      new NextRequest("http://localhost/medicaments/60234100"),
    );

    expect(response.status).not.toBe(503);
  });
});

describe("canonical medicine redirects", () => {
  const canonical = "/medicaments/doliprane-1000-mg-comprime-60234100";

  beforeEach(() => {
    vi.clearAllMocks();
    metadata.lookup.mockResolvedValue("doliprane-1000-mg-comprime-60234100");
  });

  it.each([
    "/medicaments/60234100",
    "/medicaments/old-name-60234100",
    "/medicaments/DOLIPRANE-1000-MG-COMPRIME-60234100",
    "/medicaments/060234100",
    "/medicaments/%64oliprane-1000-mg-comprime-60234100",
    "/medicaments/old.name-60234100",
  ])("permanently redirects %s before rendering", async (path) => {
    const response = await proxy(
      new NextRequest(`http://localhost${path}?source=test`),
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      `http://localhost${canonical}?source=test`,
    );
    expect(response.headers.get("x-request-id")).toBeTruthy();
  });

  it("preserves the detailed view", async () => {
    const response = await proxy(
      new NextRequest("http://localhost/medicaments/60234100/details"),
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      `http://localhost${canonical}/details`,
    );
  });

  it.each(["", "/details"])(
    "does not loop on canonical URLs%s",
    async (suffix) => {
      const response = await proxy(
        new NextRequest(`http://localhost${canonical}${suffix}`),
      );
      expect(response.status).toBe(200);
      expect(response.headers.has("location")).toBe(false);
    },
  );

  it.each([
    "/medicaments",
    "/medicaments/A",
    "/medicaments/1",
    "/medicaments/not-an-id",
    "/medicaments/%ZZ",
    "/medicaments/60234100/notice-search",
    "/articles/60234100",
  ])("does not look up unrelated or malformed paths: %s", async (path) => {
    expect(
      (await proxy(new NextRequest(`http://localhost${path}`))).status,
    ).toBe(200);
    expect(metadata.lookup).not.toHaveBeenCalled();
  });

  it("redirects HEAD requests", async () => {
    const response = await proxy(
      new NextRequest("http://localhost/medicaments/60234100", {
        method: "HEAD",
      }),
    );
    expect(response.status).toBe(308);
  });

  it("does not redirect form submissions or server actions", async () => {
    const response = await proxy(
      new NextRequest("http://localhost/medicaments/60234100", {
        method: "POST",
      }),
    );
    expect(response.status).toBe(200);
    expect(metadata.lookup).not.toHaveBeenCalled();
  });

  it("rejects rate-limited requests before querying metadata", async () => {
    const headers = { "x-forwarded-for": "canonical-rate-limit" };
    vi.stubEnv("RATE_LIMIT", "1");
    try {
      expect(
        (
          await proxy(
            new NextRequest("http://localhost/medicaments/60234100", {
              headers,
            }),
          )
        ).status,
      ).toBe(308);
      metadata.lookup.mockClear();
      expect(
        (
          await proxy(
            new NextRequest("http://localhost/medicaments/60234100", {
              headers,
            }),
          )
        ).status,
      ).toBe(429);
      expect(metadata.lookup).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("still redirects when rate limiting is disabled", async () => {
    vi.stubEnv("RATE_LIMIT_ENABLED", "false");
    try {
      const response = await proxy(
        new NextRequest("http://localhost/medicaments/60234100"),
      );
      expect(response.status).toBe(308);
      expect(response.headers.has("X-RateLimit-Remaining")).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("leaves unknown medicines to the existing page handling", async () => {
    metadata.lookup.mockResolvedValue(undefined);
    expect(
      (await proxy(new NextRequest("http://localhost/medicaments/99999999")))
        .status,
    ).toBe(200);
  });
});
