"use client";

import { HTMLAttributes, useId, useState } from "react";
import Link from "next/link";
import { fr } from "@codegouvfr/react-dsfr";
import styled from "styled-components";
import { ArticleCardResume } from "@/types/ArticlesTypes";
import { trackEvent } from "@/services/tracking";

const ArticlesContainer = styled.section`
  background-color: var(--background-contrast-blue-france);
  border-radius: 8px;
  padding: 16px;
  margin: 1rem 0;
`;

const ToggleButton = styled.button`
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  text-align: left;
  color: var(--text-title-blue-france);
`;

const ArticlesList = styled.ul`
  list-style: none;
  margin: 1rem 0 0;
  padding: 0;
  & > li + li {
    margin-top: 0.75rem;
  }
  li {
    background-color: var(--background-default-grey);
    border-radius: 8px;
  }
`;

interface ArticlesSearchResultsBlockProps
  extends HTMLAttributes<HTMLDivElement> {
  articles: ArticleCardResume[];
}

// Articles linked to the search results, in a block that can be collapsed
function ArticlesSearchResultsBlock({
  articles,
}: ArticlesSearchResultsBlockProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const listId = useId();

  if (articles.length === 0) return null;

  return (
    <ArticlesContainer aria-label="Articles en lien avec votre recherche">
      <ToggleButton
        type="button"
        aria-expanded={isExpanded}
        aria-controls={listId}
        onClick={() => setIsExpanded((expanded) => !expanded)}
      >
        <b>{isExpanded ? "Vos questions" : "Voir les questions fréquentes"}</b>
        <span
          aria-hidden="true"
          className={fr.cx(
            isExpanded ? "fr-icon-close-line" : "fr-icon-arrow-down-s-line",
          )}
        />
      </ToggleButton>
      <ArticlesList id={listId} hidden={!isExpanded}>
        {articles.map((article) => (
          <li key={article.slug} className={fr.cx("fr-p-1w")}>
            <Link
              className={fr.cx("fr-link")}
              href={`/articles/${article.slug}`}
              onClick={() => trackEvent("Article", "Recherche")}
            >
              {article.title}
            </Link>
            {article.description && (
              <p className={fr.cx("fr-text--sm", "fr-mb-0", "fr-mt-1v")}>
                {article.description}
              </p>
            )}
          </li>
        ))}
      </ArticlesList>
    </ArticlesContainer>
  );
}

export default ArticlesSearchResultsBlock;
