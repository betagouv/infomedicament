"use client";

import { fr } from "@codegouvfr/react-dsfr";
import AlphabeticNav from "@/components/AlphabeticNav";
import DataList from "@/components/data/DataList";
import { HTMLAttributes, useState } from "react";
import { AdvancedATCClass, DataTypeEnum } from "@/types/DataTypes";
import DataListPagination from "../data/DataListPagination";
import { ResumeGeneric, ResumeIndication, ResumeSubstance } from "@/db/types";
import { ResumeSpecGroup } from "@/types/SpecialiteTypes";
import GenericAccordion from "../GenericAccordion";

interface PageListContentProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  letters?: string[];
  urlPrefix: string;
  dataList:
    | ResumeSubstance[]
    | ResumeIndication[]
    | ResumeSpecGroup[]
    | AdvancedATCClass[]
    | ResumeGeneric[];
  type: DataTypeEnum;
  currentLetter?: string;
  isGeneric?: boolean;
  withoutPagination?: boolean;
}

function PageListContent({
  title,
  description,
  letters,
  urlPrefix,
  dataList,
  type,
  currentLetter,
  isGeneric,
  withoutPagination,
}: PageListContentProps) {
  const PAGINATION_LENGTH: number = 10;
  const [pagination, setPagination] = useState({ list: dataList, page: 1 });
  const currentPage = pagination.list === dataList ? pagination.page : 1;
  const setCurrentPage = (page: number) =>
    setPagination({ list: dataList, page });

  return (
    <div className={fr.cx("fr-grid-row")}>
      <div className={fr.cx("fr-col-md-8")}>
        <h1
          className={[
            description ? fr.cx("fr-mb-4w") : fr.cx("fr-mb-8w"),
            fr.cx("fr-h1"),
          ].join(" ")}
        >
          {title}
        </h1>
        {description && <div className={fr.cx("fr-mb-4w")}>{description}</div>}
        {isGeneric && <GenericAccordion className={fr.cx("fr-mb-4w")} />}
        {letters && (
          <AlphabeticNav
            letters={letters}
            urlPrefix={urlPrefix}
            currentLetter={currentLetter}
          />
        )}
      </div>
      <div className={fr.cx("fr-col-md-8")}>
        <DataList
          dataList={dataList}
          type={type}
          paginationLength={PAGINATION_LENGTH}
          currentPage={currentPage}
          isGeneric={isGeneric || false}
          withoutPagination={withoutPagination}
          itemTitleAs="h2"
        />
      </div>
      {!withoutPagination && (
        <DataListPagination
          dataLength={dataList.length}
          paginationLength={PAGINATION_LENGTH}
          currentPage={currentPage}
          updateCurrentPage={setCurrentPage}
        />
      )}
    </div>
  );
}

export default PageListContent;
