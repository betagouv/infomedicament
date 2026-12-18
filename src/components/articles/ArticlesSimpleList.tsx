"use client";

import { HTMLAttributes } from "react";
import { Article, ArticleTrackingFromType } from "@/types/ArticlesTypes";
import { fr } from "@codegouvfr/react-dsfr";
import Link from "next/link";
import { trackEvent } from "@/services/tracking";
import posthog from "posthog-js";

interface ArticlesSimpleListProps extends HTMLAttributes<HTMLDivElement> {
  listRole?: string;
  articles: Article[];
  trackingFrom: ArticleTrackingFromType;
  linkAll?: boolean;
  listClassName?: string;
  articleClassName?: string;
}

function ArticlesSimpleList({
  listRole,
  articles,
  trackingFrom,
  linkAll,
  listClassName,
  articleClassName,
}: ArticlesSimpleListProps) {
  return (
    articles.length > 0 && (
      <ul
        role={listRole ? listRole : ""}
        className={
          listClassName
            ? [fr.cx("fr-raw-list"), listClassName].join(" ")
            : fr.cx("fr-raw-list")
        }
      >
        {articles.map(({ title, slug }) => (
          <li key={slug} className={articleClassName}>
            <Link
              href={`/articles/${slug}`}
              prefetch={false}
              className={fr.cx(
                "fr-link",
                "fr-link--icon-left",
                "fr-icon-arrow-right-line",
              )}
              onClick={() => {
                trackEvent("Article", trackingFrom);
                posthog.capture("article_clicked", {
                  article_slug: slug,
                  tracking_from: trackingFrom,
                });
              }}
            >
              {title}
            </Link>
          </li>
        ))}
        {linkAll && (
          <li key={"all"}>
            <Link
              href="/articles"
              prefetch={false}
              className={fr.cx("fr-link")}
            >
              Voir tous les articles
            </Link>
          </li>
        )}
      </ul>
    )
  );
}

export default ArticlesSimpleList;
