"use client";

import { HTMLAttributes } from "react";
import Card from "@codegouvfr/react-dsfr/Card";
import { fr } from "@codegouvfr/react-dsfr";
import styled from "styled-components";
import Badge from "@codegouvfr/react-dsfr/Badge";
import MedicineTags from "./MedicineTags";

import { formatSpecName } from "@/displayUtils";
import {
  MatchReason,
  SearchFilter,
  SearchResultItem,
} from "@/types/SearchTypes";
import { getSpecSlug } from "@/utils/specialites";

const ResultDetail = styled.span`
  display: block;
`;

const FilterTitle = styled.span`
  color: var(--text-mention-grey);
`;

const AdvancedDetails = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
  margin: 0.5rem 0 0;
  color: var(--text-mention-grey);
  .fr-badge {
    white-space: normal;
  }
`;

function dateLabel(date: string): string {
  return date.split("-").reverse().join("/");
}

interface DataBlockSpecResultProps extends HTMLAttributes<HTMLDivElement> {
  specialite: SearchResultItem;
  matchReasons?: MatchReason[];
  subsFilters: SearchFilter[];
  atcsFilters: SearchFilter[];
  indicationsFilters: SearchFilter[];
}

function DataBlockSpecResult({
  specialite,
  subsFilters,
  atcsFilters,
  indicationsFilters,
}: DataBlockSpecResultProps) {
  // Substance filters are identified by the substances ids of the medicament
  const subsNames = subsFilters.some(
    (filter) => filter.id === specialite.subsIds.join(),
  )
    ? specialite.composants
    : undefined;
  const atc = atcsFilters.find(
    (filter) =>
      filter.id === specialite.atc1Code?.trim() &&
      filter.children?.some(
        (child) => child.selected && child.id === specialite.atc2Code?.trim(),
      ),
  );
  const atc2 = atc?.children?.find(
    (child) => child.selected && child.id === specialite.atc2Code?.trim(),
  );
  const atcNames = atc2 ? `${atc!.name} > ${atc2.name}` : atc?.name;
  const indicationsNames = indicationsFilters
    .filter((filter) =>
      specialite.indicationsDetails?.some(
        (indication) =>
          indication.idIndication.toString() === filter.id &&
          indication.nomIndication.trim() === filter.name,
      ),
    )
    .map((filter) => filter.name);

  return (
    specialite.specName && (
      <Card
        className={fr.cx("fr-mb-2w")}
        classes={{ end: fr.cx("fr-mt-1w", "fr-pt-0") }}
        style={{ height: "auto" }}
        size="small"
        titleAs="h2"
        title={formatSpecName(specialite.specName)}
        enlargeLink
        linkProps={{
          href: `/medicaments/${getSpecSlug(specialite.specId, specialite.specName)}`,
        }}
        desc={
          specialite.isHistorical ||
          specialite.advancedDetails ||
          subsNames ||
          atcNames ||
          indicationsNames.length > 0 ? (
            <>
              {specialite.isHistorical && (
                <ResultDetail>
                  Spécialité historique · Anciennement disponible sur le RSP
                </ResultDetail>
              )}
              {specialite.advancedDetails && (
                <AdvancedDetails className={fr.cx("fr-text--sm")}>
                  <Badge as="span" small noIcon>
                    <span>
                      {specialite.advancedDetails.authorizationStatus ??
                        "Autorisation non renseignée"}
                      {specialite.advancedDetails.authorizationDate && (
                        <>
                          {" "}
                          (autorisation du{" "}
                          <time
                            dateTime={
                              specialite.advancedDetails.authorizationDate
                            }
                          >
                            {dateLabel(
                              specialite.advancedDetails.authorizationDate,
                            )}
                          </time>
                          )
                        </>
                      )}
                    </span>
                  </Badge>
                  <Badge as="span" small noIcon severity="info">
                    {specialite.advancedDetails.commercialisation}
                  </Badge>
                  <span>
                    {specialite.advancedDetails.rcpUpdatedAt ? (
                      <>
                        RCP mis à jour le{" "}
                        <time
                          dateTime={specialite.advancedDetails.rcpUpdatedAt}
                        >
                          {dateLabel(specialite.advancedDetails.rcpUpdatedAt)}
                        </time>
                      </>
                    ) : specialite.advancedDetails.hasRcp ? (
                      "RCP : date non renseignée"
                    ) : (
                      "RCP indisponible"
                    )}
                  </span>
                  {specialite.officialAtcs && (
                    <span>
                      <FilterTitle>ATC : </FilterTitle>
                      {specialite.officialAtcs.length
                        ? specialite.officialAtcs
                            .map((atc) => `${atc.label} (${atc.code})`)
                            .join(" ; ")
                        : "Non renseignée"}
                    </span>
                  )}
                </AdvancedDetails>
              )}
              {subsNames && (
                <ResultDetail>
                  <FilterTitle>Substance active </FilterTitle>
                  {subsNames}
                </ResultDetail>
              )}
              {atcNames && (
                <ResultDetail>
                  <FilterTitle>Classe de médicament </FilterTitle>
                  {atcNames}
                </ResultDetail>
              )}
              {indicationsNames.length > 0 && (
                <ResultDetail>
                  <FilterTitle>
                    Indication{indicationsNames.length > 1 && "s"}{" "}
                  </FilterTitle>
                  {indicationsNames.join(", ")}
                </ResultDetail>
              )}
            </>
          ) : undefined
        }
        end={
          <MedicineTags
            specialite={specialite}
            isSurveillanceRenforcee={specialite.isSurveillanceRenforcee}
            isAlertPregnancyPlan={specialite.isAlertPregnancyPlan}
            isAlertPregnancyMention={specialite.isAlertPregnancyMention}
            isAlertPediatricContraindication={
              specialite.isAlertPediatricContraindication
            }
          />
        }
      />
    )
  );
}

export default DataBlockSpecResult;
