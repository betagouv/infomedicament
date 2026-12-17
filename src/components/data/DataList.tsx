"use client";
import { HTMLAttributes } from "react";
import { AdvancedATCClass, DataTypeEnum } from "@/types/DataTypes";
import DataBlockGeneric from "./DataBlockGeneric";
import DataBlockAccordion from "./DataBlockAccordion";
import { ResumeGeneric, ResumeIndication, ResumeSubstance } from "@/db/types";
import { ResumeSpecGroup } from "@/types/SpecialiteTypes";

function getCurrentDataList(
  dataList:
    | ResumeSubstance[]
    | ResumeIndication[]
    | ResumeSpecGroup[]
    | AdvancedATCClass[]
    | ResumeGeneric[],
  paginationLength: number,
  currentPage: number,
) {
  if (
    dataList &&
    dataList.length > 0 &&
    paginationLength &&
    paginationLength > 0
  ) {
    const list = dataList.slice(
      (currentPage - 1) * paginationLength,
      currentPage * paginationLength,
    );
    return list;
  }
  return [];
}

interface DataListProps extends HTMLAttributes<HTMLDivElement> {
  dataList:
    | ResumeSubstance[]
    | ResumeIndication[]
    | ResumeSpecGroup[]
    | AdvancedATCClass[]
    | ResumeGeneric[];
  type: DataTypeEnum;
  paginationLength: number;
  currentPage: number;
  isGeneric?: boolean;
  withoutPagination?: boolean;
  /** Level of the item titles, under the title of the list */
  itemTitleAs?: "h2" | "h3";
}

function DataList({
  dataList,
  type,
  paginationLength,
  currentPage,
  isGeneric,
  withoutPagination,
  itemTitleAs,
}: DataListProps) {
  const dataListForPage = withoutPagination
    ? dataList
    : getCurrentDataList(dataList, paginationLength, currentPage);

  return (
    <>
      {type &&
        dataListForPage &&
        dataListForPage.map((data, index) => {
          return !isGeneric && type === DataTypeEnum.MEDICAMENT ? (
            <DataBlockAccordion key={index} item={data as ResumeSpecGroup} />
          ) : (
            <DataBlockGeneric
              key={index}
              type={type}
              titleAs={itemTitleAs}
              item={
                data as
                  | ResumeSubstance
                  | ResumeIndication
                  | AdvancedATCClass
                  | ResumeGeneric
              }
            />
          );
        })}
    </>
  );
}

export default DataList;
