import { NextRequest, NextResponse } from "next/server";
import { getCanonicalMedicineSlug } from "@/db/utils/canonicalMedicineSlug";
import { getNumericIdFromSlug } from "@/utils/slug";
import { logger } from "@/lib/logger";
import { isRateLimited } from "@/utils/rate-limit";

const DEFAULT_RATE_LIMIT = 200;
const RATE_WINDOW_MS = 60_000;
const STATIC_FETCH_DESTINATIONS = new Set([
  "audio",
  "font",
  "image",
  "manifest",
  "script",
  "style",
  "track",
  "video",
]);
const APPLICATION_ENDPOINT_PATTERNS = [
  /^\/api(?:\/|$)/,
  /^\/interactions\/(?:lookup|search)\/?$/,
  /^\/medicaments\/[^/]+\/notice-search\/?$/,
  /^\/rechercher\/(?:autocomplete|results|advanced\/(?:results|export))\/?$/,
  /^\/statistiques\/matomo\/(?:actions|visits)\/?$/,
];

function maintenanceApiResponse(req: NextRequest) {
  const id = requestId(req);
  const html = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Info Médicament - Maintenance</title>
    <style>
      body { margin: 0; font-family: Marianne, Arial, sans-serif; color: #161616; background: #fff; }
      main { max-width: 48rem; margin: 10vh auto; padding: 2rem; }
      .logo { width: 12rem; height: auto; margin-bottom: 3rem; }
      h1 { font-size: 2.5rem; line-height: 1.25; }
      p { font-size: 1.25rem; line-height: 1.5; }
    </style>
  </head>
  <body>
    <main>
      <img class="logo" src="/img/logo.svg" alt="Info Médicament">
      <h1>Le site est actuellement en maintenance</h1>
      <p>Nous effectuons des opérations nécessaires au bon fonctionnement du service. Merci de réessayer dans quelques instants.</p>
    </main>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "3600",
      "x-request-id": id,
    },
  });
}

function rateLimitConfig() {
  const configuredLimit = Number(process.env.RATE_LIMIT);

  return {
    enabled: process.env.RATE_LIMIT_ENABLED?.toLowerCase() !== "false",
    limit:
      Number.isInteger(configuredLimit) && configuredLimit > 0
        ? configuredLimit
        : DEFAULT_RATE_LIMIT,
  };
}

function requestId(req: NextRequest) {
  const incomingRequestId = req.headers.get("x-request-id");

  if (incomingRequestId && /^[A-Za-z0-9._:-]{1,128}$/.test(incomingRequestId)) {
    return incomingRequestId;
  }

  return crypto.randomUUID();
}

function nextResponse(req: NextRequest, id: string) {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-request-id", id);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-request-id", id);
  return response;
}

function logRequest(
  req: NextRequest,
  id: string,
  outcome: "forwarded" | "rate_limited",
  statusCode?: number,
) {
  const endpoint = req.nextUrl.pathname;
  const fields = {
    event: "http.request",
    request_id: id,
    method: req.method,
    path: endpoint,
    outcome,
    ...(statusCode ? { status_code: statusCode } : {}),
  };

  if (outcome === "rate_limited") {
    logger.warn(fields, `Request rate limited: ${endpoint}`);
  } else {
    logger.info(fields, `Request received: ${endpoint}`);
  }
}

function isStaticRequest(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const destination = req.headers.get("sec-fetch-dest");

  return (
    pathname.startsWith("/_next/") ||
    /\.[^/]+$/.test(pathname) ||
    (destination !== null && STATIC_FETCH_DESTINATIONS.has(destination))
  );
}

function isApplicationEndpoint(pathname: string) {
  return APPLICATION_ENDPOINT_PATTERNS.some((pattern) =>
    pattern.test(pathname),
  );
}

function isBrowserFetch(req: NextRequest) {
  return req.headers.get("sec-fetch-dest") === "empty";
}

function applyRateLimit(
  req: NextRequest,
  id: string,
  identifier: string,
  limit: number,
) {
  const { limited, remaining } = isRateLimited(
    identifier,
    limit,
    RATE_WINDOW_MS,
  );

  if (limited) {
    const response = new NextResponse("Too Many Requests", {
      status: 429,
      headers: { "Retry-After": "60", "x-request-id": id },
    });
    logRequest(req, id, "rate_limited", response.status);
    return response;
  }

  const response = nextResponse(req, id);
  response.headers.set("X-RateLimit-Remaining", remaining.toString());
  logRequest(req, id, "forwarded");
  return response;
}

function applyRequestPolicy(req: NextRequest) {
  const url = req.nextUrl;
  const id = requestId(req);

  // Static assets should be protected and cached at the edge, not counted
  // against the application request quota.
  if (isStaticRequest(req)) {
    return nextResponse(req, id);
  }

  // Rate limiting
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";

  const rateLimit = rateLimitConfig();
  if (!rateLimit.enabled) {
    const response = nextResponse(req, id);
    logRequest(req, id, "forwarded");
    return response;
  }

  // Route handlers have their own quota so API activity cannot exhaust the
  // page-navigation quota (or vice versa).
  if (isApplicationEndpoint(url.pathname)) {
    return applyRateLimit(req, id, `${ip}:api`, rateLimit.limit);
  }

  // Next.js App Router navigation and prefetching use fetch() requests for
  // RSC payloads. They are framework transport, not user page visits.
  if (isBrowserFetch(req)) {
    return nextResponse(req, id);
  }

  return applyRateLimit(req, id, `${ip}:page`, rateLimit.limit);
}

export async function proxy(req: NextRequest) {
  if (process.env.MAINTENANCE_MODE?.toLowerCase() === "true") {
    if (isStaticRequest(req)) return nextResponse(req, requestId(req));

    if (isApplicationEndpoint(req.nextUrl.pathname)) {
      return maintenanceApiResponse(req);
    }

    if (req.nextUrl.pathname !== "/maintenance") {
      const id = requestId(req);
      const destination = req.nextUrl.clone();
      destination.pathname = "/maintenance";
      const response = new NextResponse(null, {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": "3600",
          "x-request-id": id,
          "x-middleware-rewrite": destination.toString(),
        },
      });
      return response;
    }
  }

  const response = applyRequestPolicy(req);
  if (response.status !== 200 || !["GET", "HEAD"].includes(req.method)) {
    return response;
  }

  // Single-character routes are alphabet lists. Only the medicine page and its
  // detailed view need canonicalization; notice-search is an application API.
  const match = /^\/medicaments\/([^/]{2,})(\/details)?$/.exec(
    req.nextUrl.pathname,
  );
  if (!match) return response;

  let CIS: number | undefined;
  try {
    CIS = getNumericIdFromSlug(match[1]);
  } catch {
    // Malformed percent encoding should be handled by the route as before.
    return response;
  }
  if (!CIS) return response;

  const canonicalSlug = await getCanonicalMedicineSlug(CIS);
  if (!canonicalSlug) return response;

  const pathname = `/medicaments/${canonicalSlug}${match[2] ?? ""}`;
  if (req.nextUrl.pathname === pathname) return response;

  const destination = req.nextUrl.clone();
  destination.pathname = pathname;
  const redirect = NextResponse.redirect(destination, 308);
  for (const header of ["x-request-id", "X-RateLimit-Remaining"]) {
    const value = response.headers.get(header);
    if (value !== null) redirect.headers.set(header, value);
  }
  return redirect;
}
