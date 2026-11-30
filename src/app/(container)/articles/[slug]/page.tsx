import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import { MDXRemote } from "next-mdx-remote/rsc";
import { fr } from "@codegouvfr/react-dsfr";
import { getArticleLinkedEntities, getArticles } from "@/db/utils/articles";
import Breadcrumb from "@codegouvfr/react-dsfr/Breadcrumb";
import BreadcrumbJsonLd from "@/components/generic/BreadcrumbJsonLd";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Metadata } from "next";
import ContentContainer from "@/components/generic/ContentContainer";
import ShareButtons from "@/components/generic/ShareButtons";
import RatingToaster from "@/components/rating/RatingToaster";
import { Suspense } from "react";
import PageLoadingFallback from "@/components/generic/PageLoadingFallback";
import { withStaticParamFallback } from "@/utils/staticParams";
import { getHighlightedGlossaryDefinitions } from "@/db/utils/glossary";
import { getDefinition, withDefinitions } from "@/utils/glossary";
import { Definition } from "@/types/GlossaireTypes";
import JsonLd from "@/components/generic/JsonLd";
import {
  getArticleCoverPath,
  getArticleStructuredData,
} from "@/utils/structuredData/article";
import { getPublicImageSize } from "@/utils/publicImageSize";
import { getBaseUrl } from "@/utils/baseUrl";

// Glossary words linked to their definition in the articles
const ARTICLES_GLOSSARY_WORDS = ["Posologie"];

export async function generateStaticParams() {
  const articles = await getArticles();
  return withStaticParamFallback(
    articles.map(({ slug }) => ({ slug })),
    { slug: "__cache-validation__" },
  );
}

async function getArticle(slug: string) {
  const articles = await getArticles();
  const article = articles.find(({ slug: _slug }) => _slug === slug);

  if (!article) return notFound();

  return article;
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;

  const article = await getArticle(slug);
  return {
    title: `${article.title}`,
    description: article.description,
    alternates: {
      // The article page itself: its "lien" points to the external source
      // it is based on, which would make search engines index that page instead
      canonical: `/articles/${article.slug}`,
    },
  };
}

export default function Page(props0: { params: Promise<{ slug: string }> }) {
  return (
    <>
      <StartDsfrOnHydration />
      <Suspense fallback={<PageLoadingFallback />}>
        <ResolvedArticlePage params={props0.params} />
      </Suspense>
    </>
  );
}

async function ResolvedArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ArticlePageContent slug={slug} />;
}

async function ArticlePageContent({ slug }: { slug: string }) {
  const [article, glossaryDefinitions] = await Promise.all([
    getArticle(slug),
    getHighlightedGlossaryDefinitions(),
  ]);
  const { title, source, content, image } = article;
  // Structured data: cover size and pages of the site linked to the article
  // Only the ids: cache key of getArticleLinkedEntities
  const { about, mentions } = await getArticleLinkedEntities({
    substances: article.substances,
    specialites: article.specialites,
    pathologies: article.pathologies,
    atc: article.atc,
  });
  const structuredData = getArticleStructuredData(article, getBaseUrl(), {
    imageSize: image
      ? getPublicImageSize(getArticleCoverPath(image))
      : undefined,
    about,
    mentions,
  });
  const definitions = ARTICLES_GLOSSARY_WORDS.map((word) =>
    getDefinition(glossaryDefinitions, word),
  ).filter((definition): definition is Definition => definition !== undefined);
  return (
    <ContentContainer frContainer>
      <JsonLd data={structuredData} />
      {/* Structured data of the breadcrumb: from the URL of the page */}
      <BreadcrumbJsonLd path={`/articles/${article.slug}`} name={title} />
      <Breadcrumb
        segments={[
          { label: "Accueil", linkProps: { href: "/" } },
          {
            label: "Liste des articles",
            linkProps: { href: "/articles" },
          },
        ]}
        currentPageLabel={title}
      />
      <div className={fr.cx("fr-grid-row")}>
        <div className={fr.cx("fr-col-12", "fr-col-md-10", "fr-col-lg-9")}>
          <h1 className={fr.cx("fr-mb-1w")}>{title}</h1>
          <p className={fr.cx("fr-text--light", "fr-mb-2w")}>
            Source&nbsp;: {source}
          </p>
        </div>
      </div>
      <div className={fr.cx("fr-grid-row")}>
        <div className={fr.cx("fr-col-12")}>
          <ShareButtons pageName={title} className={fr.cx("fr-mb-4w")} />
        </div>
      </div>
      {image && (
        <div className={fr.cx("fr-grid-row")}>
          <div
            className={fr.cx(
              "fr-col-12",
              "fr-col-sm-9",
              "fr-col-md-8",
              "fr-col-lg-7",
              "fr-mb-6w",
            )}
          >
            <div
              style={{
                position: "relative",
                aspectRatio: "16/9",
                width: "100%",
              }}
            >
              <Image
                alt="Image décorative"
                fill
                style={{ objectFit: "cover" }}
                src={getArticleCoverPath(image)}
              />
            </div>
          </div>
        </div>
      )}
      <div className={fr.cx("fr-grid-row")}>
        <div className={fr.cx("fr-col-12", "fr-col-md-10", "fr-col-lg-9")}>
          <MDXRemote
            source={content}
            components={{
              p: (props) => (
                <p>{withDefinitions(props.children, definitions)}</p>
              ),
              li: (props) => (
                <li>{withDefinitions(props.children, definitions)}</li>
              ),
              blockquote: (props) => (
                <div className={fr.cx("fr-callout")}>
                  <p>{props.children}</p>
                </div>
              ),
              h1: (props) => (
                <h2 className={fr.cx("fr-h3")}>{props.children}</h2>
              ),
              h2: (props) => (
                <h3 className={fr.cx("fr-h4")}>{props.children}</h3>
              ),
              h3: (props) => (
                <h4 className={fr.cx("fr-h5")}>{props.children}</h4>
              ),
              h4: (props) => (
                <h5 className={fr.cx("fr-h6")}>{props.children}</h5>
              ),
            }}
          />
        </div>
      </div>
      <RatingToaster pageId={`Article ${title}`} />
    </ContentContainer>
  );
}
