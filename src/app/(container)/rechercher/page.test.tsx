import {
  Children,
  isValidElement,
  Suspense,
  type ReactElement,
  type JSX,
} from "react";
import { beforeEach, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "./page";
import { getSearchResults, getSynonymSuggestion } from "@/db/utils";
import { getCachedAdvancedSearchPage } from "@/db/utils/advancedSearch";
import SearchPage from "@/components/search/SearchPage";
import { renderServerComponent } from "@/testsUtils/renderServerComponent";

vi.mock("@/dsfr-bootstrap", () => ({ StartDsfrOnHydration: () => null }));

vi.mock("@/db/utils", () => ({
  getSearchResults: vi.fn(),
  getSynonymSuggestion: vi.fn(),
}));
vi.mock("@/db/utils/advancedSearch", () => ({
  getCachedAdvancedSearchPage: vi.fn(),
}));
vi.mock("@/db/utils/articles", () => ({
  getArticlesFromSearchResults: vi.fn(),
}));
vi.mock("@/components/search/SearchPage", () => ({
  default: vi.fn(() => null),
  SearchResultsContent: vi.fn(() => null),
}));

beforeEach(() => vi.clearAllMocks());

it.each<[Record<string, string | string[]> | undefined, string]>([
  [undefined, "Recherche"],
  [{ s: "  doliprane  " }, "Recherche : doliprane"],
  [{ s: "   " }, "Recherche"],
  [{ s: ["paracétamol", "doliprane"] }, "Recherche : paracétamol"],
  [{ advanced: "1", s: "ancien terme" }, "Recherche avancée"],
])(
  "describes the current search in the page title for %j",
  async (params, title) => {
    const metadata = await generateMetadata({
      searchParams: params ? Promise.resolve(params) : undefined,
    });

    expect(metadata.title).toBe(title);
    expect(metadata.robots).toEqual(
      params ? { index: false, follow: true } : undefined,
    );
    expect(getSearchResults).not.toHaveBeenCalled();
  },
);

it("preserves the advanced draft when a text criterion exceeds the limit", async () => {
  const holder = "x".repeat(201);
  await renderServerComponent(
    Page({
      searchParams: Promise.resolve({
        advanced: "1",
        specialty: "Doliprane",
        specialtyMatch: "contains",
        holder,
        documentType: "rcp",
      }),
    }),
  );

  const props = vi.mocked(SearchPage).mock.calls[0][0];
  expect(props.advancedCriteria).toMatchObject({
    specialty: "Doliprane",
    specialtyMatch: "contains",
    holder,
    documentType: "rcp",
  });
  expect(props.searchError).toContain("200 caractères");
  expect(getCachedAdvancedSearchPage).not.toHaveBeenCalled();
  expect(getSearchResults).not.toHaveBeenCalled();
  expect(getSynonymSuggestion).not.toHaveBeenCalled();
});

it("keeps simple searches in simple mode when validation fails", async () => {
  const search = "x".repeat(201);
  await renderServerComponent(
    Page({ searchParams: Promise.resolve({ s: search }) }),
  );

  const props = vi.mocked(SearchPage).mock.calls[0][0];
  expect(props.advancedCriteria).toBeUndefined();
  expect(props.search).toBe(search);
  expect(props.searchError).toContain("200 caractères");
  expect(getSearchResults).not.toHaveBeenCalled();
});

it.each<Record<string, string>>([
  { s: "doliprane" },
  { advanced: "1", specialty: "Doliprane" },
])("streams the search form before fetching results for %j", async (params) => {
  vi.mocked(getSearchResults).mockResolvedValue([]);
  vi.mocked(getSynonymSuggestion).mockResolvedValue([]);
  vi.mocked(getCachedAdvancedSearchPage).mockResolvedValue({
    results: [],
    total: 0,
    page: 1,
    facets: { substances: [], atcs: [], indications: [] },
  });
  const page = Page({ searchParams: Promise.resolve(params) });
  const suspense = Children.toArray(page.props.children).find(
    (child) => isValidElement(child) && child.type === Suspense,
  ) as ReactElement<{ children: JSX.Element }>;
  const query = suspense.props.children;
  const shell = await query.type(query.props);

  expect(shell.type).toBe(SearchPage);
  expect(getSearchResults).not.toHaveBeenCalled();
  expect(getCachedAdvancedSearchPage).not.toHaveBeenCalled();

  const boundary = shell.props.children;
  expect(boundary.props.fallback).toBeDefined();
  const results = boundary.props.children;
  await results.type(results.props);
  if (params.advanced) {
    expect(getCachedAdvancedSearchPage).toHaveBeenCalledWith(
      "",
      expect.objectContaining({ specialty: "Doliprane" }),
      expect.objectContaining({ page: 1 }),
    );
    expect(getSearchResults).not.toHaveBeenCalled();
  } else {
    expect(getSearchResults).toHaveBeenCalledWith("doliprane");
    expect(getSynonymSuggestion).toHaveBeenCalledWith("doliprane");
  }
});

it("does not search or render catalogue results when an empty form is submitted", async () => {
  await renderServerComponent(
    Page({
      searchParams: Promise.resolve({
        advanced: "1",
        submitted: "1",
        page: "11",
      }),
    }),
  );
  expect(getCachedAdvancedSearchPage).not.toHaveBeenCalled();
  expect(getSearchResults).not.toHaveBeenCalled();
  expect(vi.mocked(SearchPage).mock.calls[0][0].searchError).toBeUndefined();
});
