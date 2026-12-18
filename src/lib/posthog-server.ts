import "server-only";
import { PostHog } from "posthog-node";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

if (!token && process.env.NODE_ENV !== "production") {
  console.warn(
    "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  );
}

// Server-side PostHog client, used for AI Observability (LLM generations).
// null when no project token is configured, so the app keeps working without PostHog.
export const posthogServer: PostHog | null = token
  ? new PostHog(token, {
      host,
      // Send each event right away in the background (serverless-friendly), nothing waits on it.
      flushAt: 1,
      flushInterval: 0,
    })
  : null;
