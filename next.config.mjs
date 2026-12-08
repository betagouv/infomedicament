import { withSentryConfig } from "@sentry/nextjs";
import bundleAnalyzer from "@next/bundle-analyzer";
import { fileURLToPath } from "node:url";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const isDev = process.env.NODE_ENV === "development";

// PostHog reverse proxy: follows the region in NEXT_PUBLIC_POSTHOG_HOST (us or eu)
const posthogApiHost = new URL(
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
).hostname;
const posthogAssetHost = posthogApiHost.replace(
  ".i.posthog.com",
  "-assets.i.posthog.com",
);

// Notes on CSP Headers :
// - script-src, we could use nonce to be extra safe, but probably overkill here
// - img-src must be updated when we store images on clevercloud
// - frame-ancestors: none means we cannot be integrated as an iframe on other sites
//
const cspHeader = `
    default-src 'self';
    script-src 'self' 'unsafe-inline' ${process.env.NEXT_PUBLIC_MATOMO_URL}${isDev ? " 'unsafe-eval'" : ""};
    style-src 'self' 'unsafe-inline';
    img-src 'self' blob: data: ${process.env.NEXT_PUBLIC_MATOMO_URL} ${process.env.NEXT_PUBLIC_S3_URL};
    font-src 'self';
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-ancestors 'none';
    upgrade-insecure-requests;
    media-src 'self';
    connect-src 'self' ${process.env.NEXT_PUBLIC_MATOMO_URL} https://sentry.incubateur.net;
    worker-src 'self' blob:;
    frame-src https://www.youtube.com/;
`;

// Same as cspHeader but allows any domain to embed via iframe (for /interactions/embed)
const embedCspHeader = cspHeader.replace(
  "frame-ancestors 'none'",
  "frame-ancestors *",
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Shared daily lifetime for every cache scope without an explicit override.
    default: {
      stale: 60 * 60,
      revalidate: 24 * 60 * 60,
      expire: 7 * 24 * 60 * 60,
    },
  },
  cacheHandlers: {
    remote: fileURLToPath(
      new URL("./cache-handlers/remote-cache-handler.js", import.meta.url),
    ),
  },
  cacheHandler: fileURLToPath(
    new URL("./cache-handlers/incremental-cache-handler.js", import.meta.url),
  ),
  compiler: {
    styledComponents: true,
  },
  webpack: (config) => {
    config.module.rules.push({
      test: /\.woff2$/,
      type: "asset/resource",
    });
    return config;
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: `https://${posthogAssetHost}/static/:path*`,
      },
      {
        source: "/ingest/array/:path*",
        destination: `https://${posthogAssetHost}/array/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `https://${posthogApiHost}/:path*`,
      },
      {
        source: "/articles/:letter([A-Za-z])",
        destination: "/alpha_lists/articles/:letter",
      },
      {
        source: "/medicaments/:letter([A-Za-z0-9])",
        destination: "/alpha_lists/medicaments/:letter",
      },
      {
        source: "/medicaments",
        destination: "/alpha_lists/medicaments/A",
      },
      {
        source: "/indications/:letter([A-Za-z])",
        destination: "/alpha_lists/indications/:letter",
      },
      {
        source: "/indications",
        destination: "/alpha_lists/indications/A",
      },
      {
        // "(" and "[" also encoded ("%28", "%5B"), e.g. by the crawlers
        source: "/substances/:letter([A-Za-z0-9\\(\\[]|%28|%5[Bb])",
        destination: "/alpha_lists/substances/:letter",
      },
      {
        source: "/substances",
        destination: "/alpha_lists/substances/A",
      },
      {
        source: "/generiques/:letter([A-Za-z])",
        destination: "/alpha_lists/generiques/:letter",
      },
      {
        source: "/generiques",
        destination: "/alpha_lists/generiques/A",
      },
    ];
  },
  // Required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: cspHeader.replace(/\n/g, ""),
          },
        ],
      },
      {
        // Embed route: allow framing from any domain (overrides catch-all above)
        source: "/interactions/embed",
        headers: [
          {
            key: "Content-Security-Policy",
            value: embedCspHeader.replace(/\n/g, ""),
          },
        ],
      },
    ];
  },
};

/**
 * The following environment variables are required in order for Sentry to work
 * and for the source maps to be uploaded correctly:
 * - SENTRY_DSN
 * - SENTRY_URL
 * - SENTRY_ORG
 * - SENTRY_PROJECT
 * - SENTRY_AUTH_TOKEN
 */
export default withBundleAnalyzer(
  withSentryConfig(nextConfig, {
    // Only print logs for uploading source maps in CI
    silent: !process.env.CI,
    widenClientFileUpload: true,
    hideSourceMaps: true,
    webpack: {
      reactComponentAnnotation: {
        enabled: true,
      },
      treeshake: {
        removeDebugLogging: true,
      },
    },
  }),
);
