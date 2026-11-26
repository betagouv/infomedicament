import { afterEach, describe, expect, it, vi } from "vitest";
import { printElement } from "./print";

const trackEvent = vi.fn();
vi.mock("@/services/tracking", () => ({
  trackEvent: (...args: unknown[]) => trackEvent(...args),
}));

describe("printElement", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    trackEvent.mockClear();
  });

  it("prints only the target content in a standalone document", () => {
    document.body.innerHTML = `
      <div id="doc" data-print-subtitle="Notice mise à jour le 01/02/2026"><p>Contenu de la notice</p></div>
      <p>Menu du site</p>
    `;

    expect(
      printElement({
        targetId: "doc",
        documentTitle: "Notice - A & B <test>",
        subtitles: ["Médicament : Doliprane"],
        trackingLabel: "Notice",
      }),
    ).toBe(true);

    const iframe = document.querySelector("iframe");
    expect(iframe).not.toBeNull();
    const srcdoc = iframe!.getAttribute("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Contenu de la notice</p>");
    expect(srcdoc).not.toContain("Menu du site");
    expect(srcdoc).toContain("<title>Notice - A &amp; B &lt;test&gt;</title>");
    expect(srcdoc).toContain("Médicament : Doliprane");
    expect(srcdoc).toContain("Notice mise à jour le 01/02/2026");
    expect(trackEvent).toHaveBeenCalledWith("Impression", "Notice");
  });

  it("does nothing when the target is missing", () => {
    expect(
      printElement({
        targetId: "missing",
        documentTitle: "RCP",
        trackingLabel: "RCP",
      }),
    ).toBe(false);

    expect(document.querySelector("iframe")).toBeNull();
    expect(trackEvent).not.toHaveBeenCalled();
  });
});
