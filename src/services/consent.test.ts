import { beforeEach, describe, expect, it, vi } from "vitest";

const posthogMock = vi.hoisted(() => ({
  __loaded: true,
  optedOut: true,
  capture: vi.fn(),
  opt_in_capturing: vi.fn(),
  opt_out_capturing: vi.fn(),
  has_opted_out_capturing: vi.fn(),
}));
vi.mock("posthog-js", () => ({ default: posthogMock }));

import { applyStatisticsConsent } from "./consent";

beforeEach(() => {
  vi.clearAllMocks();
  posthogMock.__loaded = true;
  posthogMock.optedOut = true;
  posthogMock.has_opted_out_capturing.mockImplementation(
    () => posthogMock.optedOut,
  );
  posthogMock.opt_in_capturing.mockImplementation(() => {
    posthogMock.optedOut = false;
  });
  posthogMock.opt_out_capturing.mockImplementation(() => {
    posthogMock.optedOut = true;
  });
});

describe("applyStatisticsConsent", () => {
  it("starts capturing with the consent, with the page view of the current page", () => {
    applyStatisticsConsent(true);
    expect(posthogMock.opt_in_capturing).toHaveBeenCalledWith({
      captureEventName: false,
    });
    expect(posthogMock.capture).toHaveBeenCalledWith("$pageview");
  });

  it("does nothing when the consent is already applied", () => {
    posthogMock.optedOut = false;
    applyStatisticsConsent(true);
    posthogMock.optedOut = true;
    applyStatisticsConsent(false);
    expect(posthogMock.opt_in_capturing).not.toHaveBeenCalled();
    expect(posthogMock.opt_out_capturing).not.toHaveBeenCalled();
    expect(posthogMock.capture).not.toHaveBeenCalled();
  });

  it("stops capturing when the consent is withdrawn", () => {
    posthogMock.optedOut = false;
    applyStatisticsConsent(false);
    expect(posthogMock.opt_out_capturing).toHaveBeenCalled();
  });

  it("does nothing when PostHog is not configured", () => {
    posthogMock.__loaded = false;
    applyStatisticsConsent(true);
    expect(posthogMock.opt_in_capturing).not.toHaveBeenCalled();
  });
});
