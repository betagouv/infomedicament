"use client";

import { HTMLAttributes } from "react";
import Link from "next/link";
import { fr } from "@codegouvfr/react-dsfr";
import styled from "styled-components";
import Badge from "@codegouvfr/react-dsfr/Badge";
import dynamic from "next/dynamic";

import { formatSpecName } from "@/displayUtils";
import {
  MatchReason,
  SearchFilter,
  SearchResultItem,
} from "@/types/SearchTypes";
import { getSpecSlug } from "@/utils/specialites";

// DSFR tooltips mutate their DOM; mount them after hydration of server-paged results.
const DataBlockGenericIcons = dynamic(() => import("./DataBlockGenericIcons"), {
  ssr: false,
});

const DataBlockSpecResultContainer = styled.div`
  border-bottom: 2px solid var(--border-open-blue-france);
`;

const ResultLink = styled(Link)`
  background-image: none;
  width: 100%;
  display: flex;
  justify-content: space-between;
  &:hover {
    background-color: var(--background-alt-grey);
  }
`;

// The icons stay on the same line, even with a long medicament name
const IconsContainer = styled.div`
  flex-shrink: 0;
  white-space: nowrap;
  margin-left: 0.5rem;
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
  const indexGroupName = specialite.specName.indexOf(specialite.groupName);
  const prefixName = formatSpecName(
    indexGroupName === 0 ? specialite.groupName : specialite.specName,
  );
  const suffixName =
    indexGroupName === 0
      ? formatSpecName(
          specialite.specName.substring(specialite.groupName.length),
        )
      : "";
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
      <DataBlockSpecResultContainer>
        <ResultLink
          href={`/medicaments/${getSpecSlug(specialite.specId, specialite.specName)}`}
          className={[fr.cx("fr-p-2w")].join(" ")}
        >
          <span>
            <strong>{prefixName}</strong>
            {suffixName}
            {specialite.isHistorical && (
              <span className={fr.cx("fr-text--sm")}>
                <br />
                Spécialité historique · Anciennement disponible sur le RSP
              </span>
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
                      <time dateTime={specialite.advancedDetails.rcpUpdatedAt}>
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
              <span className={fr.cx("fr-text--sm")}>
                <br />
                <FilterTitle>Substance active </FilterTitle>
                {subsNames}
              </span>
            )}
            {atcNames && (
              <span className={fr.cx("fr-text--sm")}>
                <br />
                <FilterTitle>Classe de médicament </FilterTitle>
                {atcNames}
              </span>
            )}
            {indicationsNames.length > 0 && (
              <span className={fr.cx("fr-text--sm")}>
                <br />
                <FilterTitle>
                  Indication{indicationsNames.length > 1 && "s"}{" "}
                </FilterTitle>
                {indicationsNames.join(", ")}
              </span>
            )}
          </span>
          <IconsContainer>
            <DataBlockGenericIcons
              specialite={specialite}
              isSurveillanceRenforcee={specialite.isSurveillanceRenforcee}
              withAlerts
            />
          </IconsContainer>
        </ResultLink>
      </DataBlockSpecResultContainer>
    )
  );
}

export default DataBlockSpecResult;
