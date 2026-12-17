"use client";
import { HTMLAttributes } from "react";
import { fr } from "@codegouvfr/react-dsfr";
import Card from "@codegouvfr/react-dsfr/Card";
import { formatSpecName } from "@/displayUtils";
import styled from "styled-components";
import { AdvancedATC, AdvancedATCClass, DataTypeEnum } from "@/types/DataTypes";
import { ResumeGeneric, ResumeIndication, ResumeSubstance } from "@/db/types";
import { getIndicationSlug } from "@/utils/indications";
import { getGenericSlug } from "@/utils/generics";
import { getAtcSlug } from "@/utils/atc";
import { getSubstanceSlug } from "@/utils/substances";

// The DSFR stretches the cards of a grid row to its height (.fr-grid-row .fr-card):
// here the cards are stacked in a column, so they keep their own height
const ListCard = styled(Card)`
  height: auto !important;
`;

const ParentClassTitle = styled.span`
  font-weight: normal;
`;

interface DataBlockGenericProps extends HTMLAttributes<HTMLDivElement> {
  type: DataTypeEnum;
  item: ResumeSubstance | ResumeIndication | AdvancedATCClass | ResumeGeneric;
  /** Level of the card titles, under the title of the list */
  titleAs?: "h2" | "h3";
}

function getDisplayData(
  type: DataTypeEnum,
  item: DataBlockGenericProps["item"],
): {
  link: string;
  name: string;
  details: string;
  subClasses: AdvancedATC[];
} {
  if (type === DataTypeEnum.SUBSTANCE) {
    const substance = item as ResumeSubstance;
    return {
      link: `/substances/${getSubstanceSlug([substance])}`,
      name: formatSpecName(substance.NomLib),
      details: `${substance.specialites} ${substance.specialites > 1 ? "médicaments" : "médicament"}`,
      subClasses: [],
    };
  }
  if (type === DataTypeEnum.INDICATION) {
    const indication = item as ResumeIndication;
    return {
      link: `/indications/${getIndicationSlug(indication.idIndication, indication.nomIndication)}`,
      name: formatSpecName(indication.nomIndication),
      details: `${indication.specialites} ${indication.specialites > 1 ? "médicaments" : "médicament"}`,
      subClasses: [],
    };
  }
  if (type === DataTypeEnum.ATCCLASS) {
    const atc = item as AdvancedATCClass;
    const { nbSubstances, nbSubclasses } = atc.class;
    return {
      link: `/atc/${getAtcSlug(atc.class.code, atc.class.label)}`,
      name: formatSpecName(atc.class.label),
      // List of the classes: number of subclasses, otherwise (subclasses of a class): number of substances
      details:
        nbSubclasses !== undefined
          ? `${nbSubclasses} ${nbSubclasses > 1 ? "sous-classes de médicament" : "sous-classe de médicament"}`
          : `${nbSubstances} ${nbSubstances > 1 ? "substances actives" : "substance active"}`,
      subClasses: atc.subclasses,
    };
  }
  if (type === DataTypeEnum.MEDICAMENT) {
    const generic = item as ResumeGeneric;
    const genericGroupCode = Number(generic.SpecId);
    return {
      link:
        Number.isSafeInteger(genericGroupCode) && genericGroupCode > 0
          ? `/generiques/${getGenericSlug(genericGroupCode, generic.SpecName)}`
          : "#",
      name: generic.SpecName,
      details: "",
      subClasses: [],
    };
  }
  return { link: "#", name: "Autre", details: "", subClasses: [] };
}

function DataBlockGeneric({
  type,
  item,
  titleAs = "h3",
}: DataBlockGenericProps) {
  const { link, name, details, subClasses } = getDisplayData(type, item);

  return (
    <>
      <ListCard
        className={fr.cx("fr-mb-2w")}
        title={name}
        titleAs={titleAs}
        linkProps={{ href: link }}
        enlargeLink
        endDetail={details || undefined}
        size="small"
      />
      {type === DataTypeEnum.ATCCLASS &&
        subClasses.map((subclass: AdvancedATC) => (
          <ListCard
            key={subclass.code}
            className={fr.cx("fr-mb-2w")}
            title={
              <>
                <ParentClassTitle>{name} › </ParentClassTitle>
                {formatSpecName(subclass.label)}
              </>
            }
            titleAs={titleAs}
            linkProps={{
              href: `/atc/${getAtcSlug(subclass.code, subclass.label)}`,
            }}
            enlargeLink
            endDetail={
              subclass.children
                ? `${subclass.nbSubstances} ${subclass.nbSubstances > 1 ? "substances actives" : "substance active"}`
                : undefined
            }
            size="small"
          />
        ))}
    </>
  );
}

export default DataBlockGeneric;
