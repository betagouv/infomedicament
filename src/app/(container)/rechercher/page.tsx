import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import { getSearchResults, getSynonymSuggestion } from "@/db/utils";
import AdvancedSearchResults from "@/components/search/AdvancedSearchResults";
import { getCachedAdvancedSearchPage } from "@/db/utils/advancedSearch";
import { getArticlesFromSearchResults } from "@/db/utils/articles";
import SearchPage, {
  SearchResultsContent,
} from "@/components/search/SearchPage";
import AutocompleteSearch from "@/components/search/autocomplete/AutocompleteSearch";
import SearchResultsLoading from "@/components/search/SearchResultsLoading";
import {
  advancedSearchParams,
  parseAdvancedResultOptions,
  type AdvancedResultOptions,
  parseAdvancedSearch,
  hasAdvancedSearchCriteria,
  getAdvancedSearchDraft,
  type AdvancedSearchCriteria,
} from "@/utils/advancedSearch";
import { Suspense } from "react";
import { Metadata } from "next";

export async function generateMetadata(props: {
  searchParams?: Promise<Record<string, string | string[]>>;
}): Promise<Metadata> {
  // Result pages (any query param) are not indexed, but their links are followed.
  const params = (await props.searchParams) ?? {};
  const hasQuery = Object.keys(params).length > 0;
  const firstValue = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;
  const search = firstValue(params.s)?.trim();
  const isAdvanced = firstValue(params.advanced) === "1";
  return {
    title: isAdvanced
      ? "Recherche avancée"
      : search
        ? `Recherche : ${search}`
        : "Recherche",
    description:
      "Recherchez un médicament par nom, substance active et / ou indication et accédez à sa notice, son RCP et ses informations.",
    ...(hasQuery && { robots: { index: false, follow: true } }),
  };
}

export default function Page(props: {
  searchParams?: Promise<Record<string, string | string[]>>;
}) {
  return (
    <>
      <StartDsfrOnHydration />
      <Suspense
        fallback={
          <SearchPage searchInput={<AutocompleteSearch inputName="s" />}>
            <SearchResultsLoading />
          </SearchPage>
        }
      >
        <SearchResults searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function SearchResults(props: {
  searchParams?: Promise<Record<string, string | string[]>>;
}) {
  const searchParams = new URLSearchParams();
  Object.entries((await props.searchParams) ?? {}).forEach(([key, value]) => {
    (Array.isArray(value) ? value : [value]).forEach((item) =>
      searchParams.append(key, item),
    );
  });
  let search = searchParams.get("s")?.trim() ?? "";
  let advancedCriteria;
  let resultOptions: AdvancedResultOptions | undefined;
  try {
    advancedCriteria = parseAdvancedSearch(searchParams);
    // Advanced UI searches use only the visible criteria, including legacy URLs with s.
    if (advancedCriteria) {
      search = "";
      resultOptions = parseAdvancedResultOptions(searchParams);
    }
    if (search.length > 200)
      throw new Error("La recherche est limitée à 200 caractères.");
  } catch (error) {
    const draft = getAdvancedSearchDraft(searchParams);
    return (
      <SearchPage
        key={searchParams.toString()}
        search={draft ? undefined : search}
        advancedCriteria={draft}
        searchError={(error as Error).message}
      />
    );
  }
  const hasSearchRequest = advancedCriteria
    ? hasAdvancedSearchCriteria(advancedCriteria)
    : Boolean(search);
  return (
    <SearchPage
      key={`${advancedSearchParams(search, advancedCriteria)}:${hasSearchRequest}`}
      advancedCriteria={advancedCriteria}
      search={search || undefined}
      searchInput={
        <AutocompleteSearch inputName="s" initialValue={search || undefined} />
      }
    >
      <Suspense
        key={searchParams.toString()}
        fallback={<SearchResultsLoading search={search || undefined} />}
      >
        <Results
          search={search}
          advancedCriteria={advancedCriteria}
          hasSearchRequest={hasSearchRequest}
          resultOptions={resultOptions}
        />
      </Suspense>
    </SearchPage>
  );
}

async function Results({
  search,
  advancedCriteria,
  hasSearchRequest,
  resultOptions,
}: {
  search: string;
  advancedCriteria?: AdvancedSearchCriteria;
  hasSearchRequest: boolean;
  resultOptions?: AdvancedResultOptions;
}) {
  if (hasSearchRequest && advancedCriteria && resultOptions) {
    const data = await getCachedAdvancedSearchPage(
      "",
      advancedCriteria,
      resultOptions,
    );
    return (
      <>
        <AdvancedSearchResults
          data={data}
          criteria={advancedCriteria}
          options={resultOptions}
        />
      </>
    );
  }
  const [results, synonymTerms] = hasSearchRequest
    ? await Promise.all([
        getSearchResults(search),
        search && !advancedCriteria
          ? getSynonymSuggestion(search)
          : Promise.resolve([]),
      ])
    : [[], []];
  const articles =
    results.length > 0 ? await getArticlesFromSearchResults(results) : [];

  return (
    <>
      <SearchResultsContent
        advancedCriteria={advancedCriteria}
        search={search ? search : undefined}
        searchResults={hasSearchRequest ? results : undefined}
        synonymTerms={synonymTerms}
        articlesList={articles}
      />
    </>
  );
}
