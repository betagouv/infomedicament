"use client";

import { createConsentManagement } from "@codegouvfr/react-dsfr/consentManagement";
import posthog from "posthog-js";

// PostHog starts opted out (see instrumentation-client.ts):
// no capture and no cookie until the visitor gives consent
export function applyStatisticsConsent(isConsentGiven: boolean) {
  if (!posthog.__loaded) return;
  const isCapturing = !posthog.has_opted_out_capturing();
  if (isConsentGiven && !isCapturing) {
    posthog.opt_in_capturing({ captureEventName: false });
    // The page view of the current page was not captured before the consent
    posthog.capture("$pageview");
  } else if (!isConsentGiven && isCapturing) {
    posthog.opt_out_capturing();
  }
}

// Consent of the visitor for the cookies that are not strictly necessary (CNIL).
// Matomo is used without cookies, so it does not need consent.
// consentCallback is called on each change, and on page load with the saved consent.
export const {
  ConsentBannerAndConsentManagement,
  FooterConsentManagementItem,
} = createConsentManagement({
  finalityDescription: {
    statistics: {
      title: "Mesure d’audience",
      description:
        "Ces cookies (PostHog) nous permettent de mesurer la fréquentation du site et l’utilisation de ses fonctionnalités, afin de l’améliorer.",
    },
  },
  personalDataPolicyLinkProps: {
    href: "/politique-de-confidentialite",
  },
  consentCallback: ({ finalityConsent }) =>
    applyStatisticsConsent(finalityConsent.statistics),
});
