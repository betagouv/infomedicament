import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import Breadcrumb from "@codegouvfr/react-dsfr/Breadcrumb";
import BreadcrumbJsonLd from "@/components/generic/BreadcrumbJsonLd";
import { fr } from "@codegouvfr/react-dsfr";
import ContentContainer from "@/components/generic/ContentContainer";
import Statistics from "@/components/statistics/Statistics";
import ShareButtons from "@/components/generic/ShareButtons";
import RatingToaster from "@/components/rating/RatingToaster";
import { Metadata } from "next";

const PAGE_LABEL: string = "Nos statistiques";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: PAGE_LABEL,
    description:
      "Consultez les statistiques du site Info Médicament : données d’usage et d’impact.",
  };
}

export default async function Page() {
  "use cache: remote";

  return (
    <ContentContainer frContainer>
      <StartDsfrOnHydration />{" "}
      {/* Structured data of the breadcrumb: from the URL of the page */}
      <BreadcrumbJsonLd path="/statistiques" name={PAGE_LABEL} />
      <Breadcrumb
        segments={[{ label: "Accueil", linkProps: { href: "/" } }]}
        currentPageLabel="Statistiques"
      />
      <h1 className={fr.cx("fr-h2")}>{PAGE_LABEL}</h1>
      <ShareButtons pageName={PAGE_LABEL} className={fr.cx("fr-mb-3w")} />
      <ContentContainer frContainer>
        <Statistics />
      </ContentContainer>
      <RatingToaster pageId={PAGE_LABEL} />
    </ContentContainer>
  );
}
