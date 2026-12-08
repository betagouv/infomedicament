import { trackEvent } from "@/services/tracking";
import posthog from "posthog-js";

// Standalone stylesheet for the printed document: the page's DSFR and
// styled-components styles are not available inside the print iframe.
const PRINT_STYLES = `
  @page { margin: 1.5cm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #000;
    font-family: Marianne, Arial, sans-serif;
    font-size: 11pt;
    line-height: 1.45;
    word-break: break-word;
  }
  .print-header {
    border-bottom: 1px solid #000;
    margin-bottom: 1.5rem;
    padding-bottom: 0.75rem;
  }
  .print-header h1 { font-size: 18pt; margin: 0 0 0.25rem; }
  .print-header p { font-size: 9pt; margin: 0.1rem 0; color: #333; }
  h1, h2, h3, h4, h5, h6 {
    break-after: avoid;
    page-break-after: avoid;
    margin: 1.2rem 0 0.5rem;
  }
  h1 { font-size: 15pt; }
  h2 { font-size: 13pt; }
  h3, h4, h5, h6 { font-size: 11.5pt; }
  p { margin: 0 0 0.6rem; }
  ul, ol { margin: 0 0 0.6rem 1rem; padding-left: 1rem; }
  li { margin-bottom: 0.25rem; }
  table {
    border-collapse: collapse;
    margin: 0.75rem 0;
    max-width: 100%;
  }
  td, th { border: 1px solid #555; padding: 0.3rem; vertical-align: top; }
  tr, img { break-inside: avoid; page-break-inside: avoid; }
  img { height: auto; max-width: 100%; }
  [data-document-role="holder-name"] { font-weight: bold; text-decoration: underline; margin-bottom: 0; }
  [data-document-role="holder-address"] { margin-bottom: 0; }
  /* Neutralise on-screen decorations (glossary underline, search highlights). */
  [data-definition] { background: none !important; }
  .notice-highlight, .notice-highlight-quote, mark { background: none !important; }
`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPrintDocument(
  title: string,
  subtitles: string[],
  contentHtml: string,
): string {
  const printedOn = new Date().toLocaleDateString("fr-FR");
  const source = window.location.href.split("#")[0];
  const lines = [
    ...subtitles,
    `Imprimé le ${printedOn} depuis Info Médicament : ${source}`,
  ];

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>${PRINT_STYLES}</style>
</head>
<body>
<header class="print-header">
  <h1>${escapeHtml(title)}</h1>
  ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("\n  ")}
</header>
<main>${contentHtml}</main>
</body>
</html>`;
}

export interface PrintTarget {
  /** id of the element whose content is printed. */
  targetId: string;
  /** Title printed at the top of the document (also the PDF file name). */
  documentTitle: string;
  /**
   * Extra lines printed under the title. The target element can also provide
   * one through `data-print-subtitle` (e.g. the document update date).
   */
  subtitles?: string[];
  /** Matomo event name, e.g. "Notice" or "RCP". */
  trackingLabel: string;
}

/**
 * Prints only the content of the target element, in a standalone document
 * (no header, menus or side blocks).
 * onDone: called when the print dialog is closed (or after a timeout).
 * Returns false, without printing, when the target element is missing.
 */
export function printElement(
  { targetId, documentTitle, subtitles = [], trackingLabel }: PrintTarget,
  onDone: () => void = () => {},
): boolean {
  const target = document.getElementById(targetId);
  if (!target) return false;

  trackEvent("Impression", trackingLabel);
  posthog.capture("content_printed", { print_target: trackingLabel });

  // Printing from a hidden iframe keeps only the document (no header,
  // menus or side blocks) and lets the browser wait for the images.
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";

  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    iframe.remove();
    onDone();
  };

  iframe.onload = () => {
    const printWindow = iframe.contentWindow;
    if (!printWindow) {
      cleanup();
      return;
    }
    printWindow.addEventListener("afterprint", cleanup, { once: true });
    printWindow.focus();
    printWindow.print();
    // Some browsers never fire afterprint on an iframe: clean up anyway.
    setTimeout(cleanup, 60_000);
  };

  const targetSubtitle = target.dataset.printSubtitle;
  iframe.srcdoc = buildPrintDocument(
    documentTitle,
    targetSubtitle ? [...subtitles, targetSubtitle] : subtitles,
    target.innerHTML,
  );
  document.body.appendChild(iframe);
  return true;
}
