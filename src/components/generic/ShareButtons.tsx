"use client";

import { trackEvent } from "@/services/tracking";
import posthog from "posthog-js";
import { fr } from "@codegouvfr/react-dsfr";
import { HTMLAttributes, useState } from "react";
import styled, { css } from "styled-components";
import { printElement, PrintTarget } from "./print";

const ShareContainer = styled.div<{ $alignRight?: boolean }>`
  .fr-share {
    flex-direction: row;
    align-items: center;
    ${({ $alignRight }) =>
      $alignRight &&
      css`
        justify-content: flex-end;
      `}
  }
  .fr-share .fr-share__title {
    margin-right: 0.5rem;
  }
  .fr-share .fr-btn {
    box-shadow: none;
    margin-left: 0;
    margin-right: 0;
  }
  .fr-share .fr-btns-group > li {
    align-items: center;
  }
`;

const CopiedText = styled.span`
  color: var(--text-default-success);
`;

// WhatsApp share link (web and app): message with the page name and its URL
export function getWhatsAppUrl(pageName: string, url: string = ""): string {
  const text = `${pageName} - Info Médicament : ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

interface ShareButtonsProps extends HTMLAttributes<HTMLDivElement> {
  pageName?: string;
  disabled?: boolean;
  alignRight?: boolean;
  /** When set, a print button (only the target content) is shown after the share buttons. */
  print?: PrintTarget;
}

function ShareButtons({
  pageName,
  disabled = false,
  alignRight,
  print,
  ...props
}: ShareButtonsProps) {
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);

  return (
    <ShareContainer {...props} $alignRight={alignRight}>
      <div className={fr.cx("fr-share")}>
        <p className={fr.cx("fr-share__title")}>Partager via :</p>
        <ul className={fr.cx("fr-btns-group")}>
          <li>
            {disabled || !pageName ? (
              <button
                type="button"
                disabled
                className={fr.cx("fr-btn--mail", "fr-btn")}
                aria-label="Partager par email"
                title="Partager par email"
              >
                Partager par email
              </button>
            ) : (
              <button
                type="button"
                className={fr.cx("fr-btn--mail", "fr-btn")}
                onClick={() => {
                  const subject = `${pageName} - Info Médicament`;
                  const body = `Voici un lien vers la page ${pageName} sur le site Info Médicament : ${window.location.href}`;
                  trackEvent("Partage", "Email");
                  posthog.capture("page_shared", {
                    share_method: "email",
                    page_name: pageName,
                  });
                  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                }}
                aria-label="Partager par email"
                title="Partager par email"
              >
                Partager par email
              </button>
            )}
          </li>
          <li>
            {disabled || !pageName ? (
              <button
                type="button"
                disabled
                className={fr.cx("fr-btn", "fr-icon-whatsapp-line")}
                aria-label="Partager sur WhatsApp"
                title="Partager sur WhatsApp"
              >
                Partager sur WhatsApp
              </button>
            ) : (
              // Same style as the share buttons: icon only (DSFR WhatsApp icon)
              <a
                className={fr.cx("fr-btn", "fr-icon-whatsapp-line")}
                href={getWhatsAppUrl(pageName)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  // The current URL (after navigation, with the anchor) is only known on click
                  event.preventDefault();
                  trackEvent("Partage", "WhatsApp");
                  window.open(
                    getWhatsAppUrl(pageName, window.location.href),
                    "_blank",
                    "noopener,noreferrer",
                  );
                }}
                aria-label="Partager sur WhatsApp - nouvelle fenêtre"
                title="Partager sur WhatsApp - nouvelle fenêtre"
              >
                Partager sur WhatsApp
              </a>
            )}
          </li>
          <li>
            {!isCopied ? (
              <button
                type="button"
                disabled={disabled || !pageName}
                onClick={() => {
                  navigator.clipboard
                    .writeText(window.location.href)
                    .then(function () {
                      setIsCopied(true);
                    });
                  trackEvent("Partage", "Copie");
                  posthog.capture("page_shared", {
                    share_method: "copy_link",
                    page_name: pageName,
                  });
                }}
                aria-label="Copier le lien"
                title="Copier le lien"
                className={fr.cx("fr-btn--copy", "fr-btn")}
              >
                Copier le lien
              </button>
            ) : (
              <CopiedText
                className={fr.cx("fr-text--sm", "fr-icon-check-line")}
              >
                Lien copié
              </CopiedText>
            )}
          </li>
          {print && (
            <li>
              {/* Same style as the share buttons: icon only (printer icon, see customIcons.css) */}
              <button
                type="button"
                disabled={disabled || isPrinting}
                onClick={() => {
                  if (printElement(print, () => setIsPrinting(false)))
                    setIsPrinting(true);
                }}
                aria-label="Imprimer"
                title="Imprimer"
                className={`${fr.cx("fr-btn")} fr-btn--print`}
              >
                Imprimer
              </button>
            </li>
          )}
        </ul>
      </div>
    </ShareContainer>
  );
}

export default ShareButtons;
