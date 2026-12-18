import "server-only";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { SeverityNumber, type AnyValueMap } from "@opentelemetry/api-logs";
import { resourceFromAttributes } from "@opentelemetry/resources";

// Dedicated PostHog logs exporter. Only lines emitted through `logToPostHog`
// are exported: the app's existing loggers (pino, Sentry, console) are NOT
// attached to it. To also route the existing pino logs here, pass a
// destination built on `logToPostHog` to the pino logger (one line in the
// pino setup).

const SERVICE_NAME = "infomedicament";

type PostHogLoggerState = {
  provider: LoggerProvider | null;
  initialized: boolean;
};

// Cached on globalThis so the instrumentation bundle and route bundles share one provider.
const globalState = globalThis as typeof globalThis & {
  __posthogLogs?: PostHogLoggerState;
};

function getProvider(): LoggerProvider | null {
  const state = (globalState.__posthogLogs ??= {
    provider: null,
    initialized: false,
  });
  if (state.initialized) return state.provider;
  state.initialized = true;

  if (process.env.NODE_ENV === "test") return null;

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  const missing = [
    !token && "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN",
    !host && "NEXT_PUBLIC_POSTHOG_HOST",
  ].filter(Boolean) as string[];
  if (missing.length > 0) {
    if (process.env.NODE_ENV !== "production") {
      for (const name of missing) {
        console.warn(
          `${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`,
        );
      }
    }
    return null;
  }

  try {
    const provider = new LoggerProvider({
      resource: resourceFromAttributes({
        "service.name": SERVICE_NAME,
        "deployment.environment.name": process.env.NODE_ENV ?? "unknown",
      }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host!.replace(/\/+$/, "")}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            timeoutMillis: 10_000,
          }),
        }),
      ],
    });
    state.provider = provider;

    // Flush only at shutdown; emitting never waits on delivery.
    const flushOnShutdown = () => {
      provider.shutdown().catch(() => {});
    };
    process.once("SIGTERM", flushOnShutdown);
    process.once("beforeExit", flushOnShutdown);
  } catch {
    state.provider = null;
  }
  return state.provider;
}

/**
 * Emit a purpose-written log line to PostHog Logs. Fire-and-forget, never
 * throws. Do not pass secrets, request bodies or user data in `attributes`.
 */
export function logToPostHog(
  severity: "info" | "warn" | "error",
  body: string,
  attributes: AnyValueMap = {},
) {
  try {
    const provider = getProvider();
    if (!provider) return;
    provider.getLogger(SERVICE_NAME).emit({
      body,
      severityNumber:
        severity === "error"
          ? SeverityNumber.ERROR
          : severity === "warn"
            ? SeverityNumber.WARN
            : SeverityNumber.INFO,
      severityText: severity.toUpperCase(),
      attributes,
    });
  } catch {
    // logging must never affect the app
  }
}
