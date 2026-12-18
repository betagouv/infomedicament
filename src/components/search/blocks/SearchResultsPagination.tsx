"use client";

import DataBlockSpecResult from "@/components/data/DataBlockSpecResult";
import DataListPagination from "@/components/data/DataListPagination";
import { SearchFilter, SearchResultItem } from "@/types/SearchTypes";
import ArticlesSearchResultsBlock from "@/components/articles/ArticlesSearchResultsBlock";
import { ArticleCardResume } from "@/types/ArticlesTypes";
import { Fragment, HTMLAttributes, useCallback, useState } from "react";

// The articles block is displayed after this number of results (or after the last one)
const ARTICLES_POSITION = 3;

interface SearchResultsPaginationProps extends HTMLAttributes<HTMLDivElement> {
  resultsList: SearchResultItem[];
  allSubsFilters: SearchFilter[];
  allAtcFilters: SearchFilter[];
  allIndicationsFilters: SearchFilter[];
  articles?: ArticleCardResume[];
}

function SearchResultsPagination({
  resultsList,
  allSubsFilters,
  allAtcFilters,
  allIndicationsFilters,
  articles = [],
}: SearchResultsPaginationProps) {
  const PAGINATION_LENGTH: number = 50;
  const [pagination, setPagination] = useState({ list: resultsList, page: 1 });
  const currentPage = pagination.list === resultsList ? pagination.page : 1;
  const updateCurrentPage = useCallback(
    (page: number) => {
      setPagination({ list: resultsList, page });
    },
    [resultsList],
  );
  const currentResultsList = resultsList.slice(
    (currentPage - 1) * PAGINATION_LENGTH,
    currentPage * PAGINATION_LENGTH,
  );
  // Only on the first page
  const articlesIndex =
    currentPage === 1 && articles.length > 0
      ? Math.min(ARTICLES_POSITION, currentResultsList.length) - 1
      : -1;

  return (
    currentResultsList && (
      <>
        {currentResultsList.map((result, index) => (
          <Fragment key={index}>
            <DataBlockSpecResult
              specialite={result}
              subsFilters={allSubsFilters.filter((filter) => filter.selected)}
              atcsFilters={allAtcFilters.filter((filter) => filter.selected)}
              indicationsFilters={allIndicationsFilters.filter(
                (filter) => filter.selected,
              )}
            />
            {index === articlesIndex && (
              <ArticlesSearchResultsBlock articles={articles} />
            )}
          </Fragment>
        ))}
        <DataListPagination
          dataLength={resultsList.length}
          paginationLength={PAGINATION_LENGTH}
          currentPage={currentPage}
          updateCurrentPage={updateCurrentPage}
        />
      </>
    )
  );
}

export default SearchResultsPagination;
