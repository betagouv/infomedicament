"use client";

import { ToggleSwitch } from "@codegouvfr/react-dsfr/ToggleSwitch";
import { fr } from "@codegouvfr/react-dsfr";
import { HTMLAttributes, useState } from "react";
import styled from "styled-components";
import { trackEvent } from "@/services/tracking";
import posthog from "posthog-js";
import { useIsHydrated } from "@/hooks/useIsHydrated";

const ToggleSwitchContainer = styled.div`
  background-color: var(--background-contrast-info);
  border: 1px solid var(--border-open-blue-france);
  border-radius: 8px;
  & .medicament-toggle-switch .fr-toggle__label {
    font-size: 1rem;
    font-weight: bold;
    align-items: center;
  }
  & .medicament-toggle-switch .fr-hint-text {
    color: var(--text-default-grey);
    margin-top: 0.3rem;
    font-size: 0.875rem;
  }
  @media (max-width: 48em) {
    & .medicament-toggle-switch .fr-toggle__label {
      font-size: 0.875rem;
    }
  }
`;

interface SwitchNoticeAdvancedBlockProps
  extends HTMLAttributes<HTMLDivElement> {
  isAdvanced: boolean;
  disabled?: boolean;
  onGoToAdvanced: (advanced: boolean) => void;
}

function SwitchNoticeAdvancedBlock({
  isAdvanced,
  disabled = false,
  onGoToAdvanced,
  ...props
}: SwitchNoticeAdvancedBlockProps) {
  const [isCurrentAdvanced, setIsAdvanced] = useState<boolean>(isAdvanced);
  const isHydrated = useIsHydrated();

  const onSwitchAdvanced = (enabled: boolean) => {
    setIsAdvanced(enabled);
    if (enabled) {
      trackEvent("Page médicament", "Version avancée");
      posthog.capture("advanced_notice_enabled");
    }
    onGoToAdvanced(enabled);
  };

  return (
    <ToggleSwitchContainer
      {...props}
      className={[props.className, fr.cx("fr-p-2w")].join(" ")}
    >
      <ToggleSwitch
        label="Version détaillée"
        labelPosition="left"
        inputTitle="Version détaillée"
        helperText="(RCP, données avancées...)"
        showCheckedHint={false}
        disabled={disabled || !isHydrated}
        checked={isCurrentAdvanced}
        onChange={(enabled) => {
          onSwitchAdvanced(enabled);
        }}
        className="medicament-toggle-switch"
      />
    </ToggleSwitchContainer>
  );
}

export default SwitchNoticeAdvancedBlock;
