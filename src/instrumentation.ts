export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
    const { logToPostHog } = await import("./lib/posthog-logger");
    logToPostHog("info", "Next.js server started", {
      runtime: "nodejs",
    });
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}
