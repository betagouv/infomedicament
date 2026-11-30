import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import { getArticles } from "@/db/utils/articles";
import { fr } from "@codegouvfr/react-dsfr";
import { Fragment } from "react";
import Breadcrumb from "@codegouvfr/react-dsfr/Breadcrumb";
import BreadcrumbJsonLd from "@/components/generic/BreadcrumbJsonLd";
import ContentContainer from "@/components/generic/ContentContainer";
import RatingToaster from "@/components/rating/RatingToaster";
import ArticlesSimpleList from "@/components/articles/ArticlesSimpleList";
import { Metadata } from "next";

const PAGE_LABEL: string = "Vos questions";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: PAGE_LABEL,
    description:
      "Retrouvez nos articles sur les médicaments et leur utilisation : grossesse, allaitement, génériques, interactions, précautions et autres sujets de santé.",
  };
}

export default async function Page() {
  "use cache: remote";

  const articles = await getArticles();

  const categories = Array.from(
    articles
      .reduce((acc, article) => {
        return acc.add(article.category);
      }, new Set<string>())
      .values(),
  );

  return (
    <ContentContainer frContainer>
      <StartDsfrOnHydration />
      {/* Structured data of the breadcrumb: from the URL of the page */}
      <BreadcrumbJsonLd path="/articles" name={PAGE_LABEL} />
      <Breadcrumb
        segments={[{ label: "Accueil", linkProps: { href: "/" } }]}
        currentPageLabel={PAGE_LABEL}
      />
      <div className={fr.cx("fr-grid-row")}>
        <div className={fr.cx("fr-col-md-8")}>
          <h1>{PAGE_LABEL}</h1>
          {categories.map((category) => (
            <Fragment key={category}>
              <h2 className={fr.cx("fr-h4", "fr-mb-1w")}>{category}</h2>

              <ArticlesSimpleList
                articles={articles.filter(
                  ({ category: articleCategory }) =>
                    articleCategory === category,
                )}
                trackingFrom="Liste articles"
                listClassName={fr.cx("fr-mb-5w")}
                articleClassName={fr.cx("fr-mb-1w")}
              />
            </Fragment>
          ))}
        </div>
      </div>
      <RatingToaster pageId={PAGE_LABEL} />
    </ContentContainer>
  );
}
