import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import Breadcrumb from "@codegouvfr/react-dsfr/Breadcrumb";
import BreadcrumbJsonLd from "@/components/generic/BreadcrumbJsonLd";
import ContentContainer from "@/components/generic/ContentContainer";
import RatingToaster from "@/components/rating/RatingToaster";
import PageListContent from "@/components/list/PageListContent";
import { getLetters } from "@/db/utils/letters";
import { getIndicationsResumeWithLetter } from "@/db/utils/indications";
import { DataTypeEnum } from "@/types/DataTypes";
import { withStaticParamFallback } from "@/utils/staticParams";
import { Metadata } from "next";

export async function generateStaticParams() {
  const letters = await getLetters("indications");
  return withStaticParamFallback(
    letters.map((letter) => ({ letter })),
    { letter: "A" },
  );
}
const PAGE_LABEL: string = "Liste des indications";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: PAGE_LABEL,
    description:
      "Retrouvez les indications classées par ordre alphabétique pour accéder rapidement aux informations recherchées.",
  };
}

export default async function Page(props: {
  params: Promise<{ letter: string }>;
}) {
  const { letter } = await props.params;
  return (
    <>
      <StartDsfrOnHydration />
      <CachedIndicationsList letter={letter} />
    </>
  );
}

async function CachedIndicationsList({ letter }: { letter: string }) {
  "use cache: remote";

  const [letters, rawData] = await Promise.all([
    getLetters("indications"),
    getIndicationsResumeWithLetter(letter),
  ]);
  const dataList = rawData.sort((a, b) =>
    a.nomIndication.localeCompare(b.nomIndication),
  );

  return (
    <ContentContainer frContainer>
      {/* Structured data of the breadcrumb: from the URL of the page */}
      <BreadcrumbJsonLd
        path={`/indications/${encodeURIComponent(letter)}`}
        name={`${PAGE_LABEL} : ${letter}`}
      />
      <Breadcrumb
        segments={[{ label: "Accueil", linkProps: { href: "/" } }]}
        currentPageLabel={PAGE_LABEL}
      />
      <PageListContent
        title={PAGE_LABEL}
        description="L'indication thérapeutique renseigne sur la maladie ou les symptômes que le médicament est capable de traiter ou de prévenir, ou encore sur le diagnostic qu'il permet d'établir. L'indication est précisée dans l'AMM."
        letters={letters}
        urlPrefix="/indications/"
        dataList={dataList}
        type={DataTypeEnum.INDICATION}
        currentLetter={letter}
      />
      <RatingToaster pageId={`${PAGE_LABEL} ${letter}`} />
    </ContentContainer>
  );
}
