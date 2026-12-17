"use client";

import { HTMLAttributes, useState } from "react";
import { fr } from "@codegouvfr/react-dsfr";
import Button from "@codegouvfr/react-dsfr/Button";
import { SearchFilter } from "@/types/SearchTypes";
import SearchFilterBlockContent from "./SearchFilterBlockContent";
import Accordion from "@codegouvfr/react-dsfr/Accordion";

interface SearchFilterBlockProps extends HTMLAttributes<HTMLDivElement> {
  filtersList: SearchFilter[];
  title: string;
  onClickFilter: (filter: SearchFilter, checked: boolean) => void;
  onClickChildFilter?: (
    filter: SearchFilter,
    childrenFilter: SearchFilter,
    checked: boolean,
  ) => void;
}

function SearchFilterBlock({
  filtersList,
  title,
  onClickFilter,
  onClickChildFilter,
}: SearchFilterBlockProps) {
  const [isFullList, setIsFullList] = useState(false);

  function sortFilters(a: SearchFilter, b: SearchFilter): number {
    const selectedDiff = Number(b.selected) - Number(a.selected);
    if (selectedDiff !== 0) return selectedDiff;
    if (a.count === b.count) return a.name.localeCompare(b.name);
    return b.count - a.count;
  }

  const filteredFiltersList = filtersList
    .map((filter) =>
      filter.children
        ? { ...filter, children: [...filter.children].sort(sortFilters) }
        : filter,
    )
    .sort(sortFilters);

  const count = filteredFiltersList.filter((filter) => filter.selected).length;
  if (!filteredFiltersList.length) return null;

  return (
    <Accordion defaultExpanded label={count ? `${title} (${count})` : title}>
      <SearchFilterBlockContent
        filtersList={filteredFiltersList}
        isFullList={isFullList}
        onClickFilter={onClickFilter}
        onClickChildFilter={onClickChildFilter}
        small
      />
      {filtersList.length > 5 && (
        <Button
          className={fr.cx("fr-mb-1w")}
          priority="tertiary no outline"
          size="small"
          type="button"
          onClick={() => setIsFullList(!isFullList)}
        >
          {isFullList ? "Voir moins" : "Voir plus"}
        </Button>
      )}
    </Accordion>
  );
}
export default SearchFilterBlock;
