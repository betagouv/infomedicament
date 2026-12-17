"use client";

import { createModal } from "@codegouvfr/react-dsfr/Modal";
import { useIsModalOpen } from "@codegouvfr/react-dsfr/Modal/useIsModalOpen";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Definition } from "@/types/GlossaireTypes";

const modal = createModal({
  id: "GlossaryDefinition",
  isOpenedByDefault: false,
});

// Only mounted while the dialog is open, so reading the route never blocks prerendering.
function CloseOnNavigation({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [initialUrl] = useState(() => window.location.href);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    function close() {
      controller.abort();
      onNavigate();
      modal.close();
    }
    function checkUrl() {
      if (window.location.href !== initialUrl) close();
    }

    window.addEventListener("popstate", close, options);
    window.addEventListener("hashchange", close, options);
    window.addEventListener("pagehide", close, options);
    // History API fragment changes do not fire hashchange.
    if ("navigation" in window && window.navigation instanceof EventTarget) {
      window.navigation.addEventListener(
        "currententrychange",
        checkUrl,
        options,
      );
    }
    checkUrl();
    return () => controller.abort();
  }, [initialUrl, pathname, search, onNavigate]);

  return null;
}

export default function DefinitionModal({
  selection,
  onClose,
  onNavigate,
}: {
  selection?: { definition: Definition };
  onClose: () => void;
  onNavigate: () => void;
}) {
  const isOpen = useIsModalOpen(modal, { onConceal: onClose });

  // DSFR must see the committed title and content before opening and focusing.
  useEffect(() => {
    if (selection) modal.open();
  }, [selection]);

  return (
    <modal.Component
      title={selection?.definition.nom ?? "Définition"}
      topAnchor={false}
    >
      {isOpen && <CloseOnNavigation onNavigate={onNavigate} />}
      <div
        dangerouslySetInnerHTML={{
          __html: selection?.definition.definition ?? "",
        }}
      />
    </modal.Component>
  );
}
