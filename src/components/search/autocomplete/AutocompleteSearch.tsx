"use client";

import { fr } from "@codegouvfr/react-dsfr";
import { cx } from "@codegouvfr/react-dsfr/tools/cx";
import { useEffect, useMemo, useState } from "react";
import { SearchBar } from "@codegouvfr/react-dsfr/SearchBar";
import useSWR from "swr";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { trackSearchEvent } from "@/services/tracking";
import {
  AutocompleteSection,
  AutocompleteSuggestion,
  MatchReason,
} from "@/types/SearchTypes";
import { useIsHydrated } from "@/hooks/useIsHydrated";
import { useDebounceValue } from "usehooks-ts";
import { autocompleteResponseSchema } from "@/schemas/autocomplete";

const EMPTY_AUTOCOMPLETE_SECTIONS: readonly AutocompleteSection[] = [];

async function fetchAutocomplete(url: string): Promise<AutocompleteSection[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Autocomplete request failed: ${response.status}`);
  }

  return autocompleteResponseSchema.parse(await response.json());
}

type SearchInputProps = {
  name: string;
  initialValue?: string;
  className?: string;
  id: string;
  placeholder: string;
  type: "search";
  onSearch?: (search: string) => void;
  onInputChange?: (search: string) => void;
  disableSuggestions?: boolean;
};

function formatMatchReason(matchReasons?: MatchReason[]): string | undefined {
  const substanceReason = matchReasons?.find(
    (reason) => reason.type === "substance",
  );
  if (substanceReason) return `contient ${substanceReason.label}`;

  const indicationReason = matchReasons?.find(
    (reason) => reason.type === "indication",
  );
  if (indicationReason) return `lié à ${indicationReason.label}`;

  return undefined;
}

export function AutocompleteSearchInput({
  name,
  initialValue,
  className,
  id,
  placeholder,
  type,
  onInputChange,
  disableSuggestions = false,
}: SearchInputProps) {
  const router = useRouter();
  const [inputValue, setInputValue] = useState(initialValue ?? "");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const isHydrated = useIsHydrated();
  const [debouncedSearch, updateDebouncedSearch] = useDebounceValue(
    inputValue.trim(),
    300,
  );

  useEffect(() => {
    return () => updateDebouncedSearch.cancel();
  }, [updateDebouncedSearch]);

  const { data, error } = useSWR<AutocompleteSection[], Error>(
    !disableSuggestions &&
      debouncedSearch &&
      inputValue.trim() === debouncedSearch
      ? `/rechercher/autocomplete?s=${encodeURIComponent(debouncedSearch)}`
      : null,
    fetchAutocomplete,
    {
      keepPreviousData: true,
      revalidateOnReconnect: false,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );
  const autocompleteSections =
    error || !inputValue.trim()
      ? EMPTY_AUTOCOMPLETE_SECTIONS
      : (data ?? EMPTY_AUTOCOMPLETE_SECTIONS);

  const options = useMemo(
    () =>
      disableSuggestions
        ? []
        : (autocompleteSections ?? []).flatMap((section) => section.items),
    [autocompleteSections, disableSuggestions],
  );

  function optionIndex(sectionIndex: number, itemIndex: number) {
    return (
      (autocompleteSections ?? [])
        .slice(0, sectionIndex)
        .reduce((count, section) => count + section.items.length, 0) + itemIndex
    );
  }

  function selectOption(option: AutocompleteSuggestion) {
    setInputValue(option.label);
    setIsOpen(false);
    setActiveIndex(-1);
    trackSearchEvent(option.label);
    posthog.capture("search_suggestion_selected", {
      suggestion_type: option.type,
      query_length: option.label.length,
    });
    router.push(option.href);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (disableSuggestions) return;
    if (!isOpen && e.key === "ArrowDown") {
      setIsOpen(true);
      setActiveIndex(0);
      return;
    }
    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && activeIndex >= 0 && options[activeIndex]) {
      e.preventDefault();
      // DSFR listens for Enter directly on the input. Stop it in capture so
      // selecting a suggestion cannot also submit the full search.
      e.stopPropagation();
      selectOption(options[activeIndex]);
    }
  }

  const listboxId = `${id}-listbox`;

  return (
    <div id="search" style={{ position: "relative", width: "100%" }}>
      <input
        id={id}
        role={disableSuggestions ? undefined : "combobox"}
        aria-expanded={
          disableSuggestions ? undefined : isOpen && options.length > 0
        }
        aria-controls={disableSuggestions ? undefined : listboxId}
        aria-activedescendant={
          activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
        }
        aria-autocomplete={disableSuggestions ? undefined : "list"}
        aria-describedby={
          !disableSuggestions && isOpen && error ? `${id}-error` : undefined
        }
        name={name}
        className={className}
        placeholder={placeholder}
        type={type}
        disabled={!isHydrated}
        value={inputValue}
        autoComplete="off"
        style={{ textAlign: "left" }}
        onChange={(e) => {
          setInputValue(e.target.value);
          onInputChange?.(e.target.value);
          setIsOpen(e.target.value.trim().length > 0);
          setActiveIndex(-1);
        }}
        onKeyDownCapture={handleKeyDown}
        onBlur={() => {
          setIsOpen(false);
          setActiveIndex(-1);
        }}
      />
      {!disableSuggestions && isOpen && error && (
        <p id={`${id}-error`} role="status" className={fr.cx("fr-text--sm")}>
          Les suggestions sont momentanément indisponibles. Vous pouvez lancer
          votre recherche.
        </p>
      )}
      {isOpen && options.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            zIndex: 1300,
            textAlign: "left",
            margin: 0,
            padding: 0,
            listStyle: "none",
            backgroundColor: "var(--background-default-grey, #fff)",
            border: "1px solid var(--border-default-grey, #ccc)",
            boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
          }}
        >
          {autocompleteSections.map((section, sectionIndex) => (
            <li
              key={section.type}
              role="presentation"
              style={{
                paddingTop: "16px",
              }}
            >
              <div
                style={{
                  padding: "0px 16px 2px",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                }}
              >
                {section.title}
              </div>
              <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                {section.items.map((option, itemIndex) => {
                  const index = optionIndex(sectionIndex, itemIndex);
                  const matchReason = formatMatchReason(option.matchReasons);
                  return (
                    <li
                      key={`${option.type}-${option.label}-${index}`}
                      id={`${id}-option-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseLeave={() => setActiveIndex(-1)}
                      onMouseDown={(e) => {
                        e.preventDefault(); // prevent input blur before selection
                        selectOption(option);
                      }}
                      style={{
                        padding: "0px 16px 8px",
                        cursor: "pointer",
                        backgroundColor:
                          index === activeIndex
                            ? "var(--background-active-blue-france)"
                            : undefined,
                        color:
                          index === activeIndex
                            ? "var(--text-inverted-blue-france)"
                            : undefined,
                      }}
                    >
                      <span>{option.label}</span>
                      {matchReason && (
                        <span
                          style={{
                            display: "block",
                            color:
                              index === activeIndex
                                ? "inherit"
                                : "var(--text-mention-grey, #666)",
                            fontSize: "0.875rem",
                          }}
                        >
                          {matchReason}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AutocompleteSearch({
  inputName,
  initialValue,
  className: parentClassName,
  onSearch,
  onInputChange,
  allowEmptySearch = false,
  disableSuggestions = false,
}: {
  inputName: string;
  initialValue?: string;
  className?: string;
  onSearch?: (search: string) => void;
  onInputChange?: (search: string) => void;
  allowEmptySearch?: boolean;
  disableSuggestions?: boolean;
}) {
  const router = useRouter();

  const onButtonClick = (search: string) => {
    search && trackSearchEvent(search);
    if (search) {
      posthog.capture("search_submitted", { query_length: search.length });
    }
    if (onSearch) onSearch(search);
    else router.push(`/rechercher?s=${encodeURIComponent(search)}`);
  };

  return (
    <>
      <SearchBar
        allowEmptySearch={allowEmptySearch}
        label={"Que cherchez-vous ?"}
        onButtonClick={(search: string) => onButtonClick(search)}
        renderInput={({ className, ...props }) => (
          <AutocompleteSearchInput
            {...props}
            className={cx(className, parentClassName)}
            name={inputName}
            initialValue={initialValue}
            onSearch={onButtonClick}
            onInputChange={onInputChange}
            disableSuggestions={disableSuggestions}
          />
        )}
        className={fr.cx("fr-mb-2w")}
      />
    </>
  );
}
