import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import Breadcrumb from "@codegouvfr/react-dsfr/Breadcrumb";
import BreadcrumbJsonLd from "@/components/generic/BreadcrumbJsonLd";
import ContentContainer from "@/components/generic/ContentContainer";
import RatingToaster from "@/components/rating/RatingToaster";
import PageListContent from "@/components/list/PageListContent";
import { getLetters } from "@/db/utils/letters";
import { getGenericsResumeWithLetter } from "@/db/utils/generics";
import { DataTypeEnum } from "@/types/DataTypes";
import { withStaticParamFallback } from "@/utils/staticParams";
import { Metadata } from "next";

export async function generateStaticParams() {
  const letters = await getLetters("generiques");
  return withStaticParamFallback(
    letters.map((letter) => ({ letter })),
    { letter: "A" },
  );
}
const PAGE_LABEL: string = "Liste des groupes génériques";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: PAGE_LABEL,
    description:
      "Retrouvez les groupes génériques classés par ordre alphabétique : leurs spécialités et leur équivalence avec les médicaments de référence.",
  };
}

export default async function Page(props: {
  params: Promise<{ letter: string }>;
}) {
  const { letter } = await props.params;
  return (
    <>
      <StartDsfrOnHydration />
      <CachedGenericsList letter={letter} />
    </>
  );
}

async function CachedGenericsList({ letter }: { letter: string }) {
  "use cache: remote";

  const [letters, rawData] = await Promise.all([
    getLetters("generiques"),
    getGenericsResumeWithLetter(letter),
  ]);
  const dataList = rawData.sort((a, b) => a.SpecName.localeCompare(b.SpecName));

  return (
    <ContentContainer frContainer>
      {/* Structured data of the breadcrumb: from the URL of the page */}
      <BreadcrumbJsonLd
        path={`/generiques/${encodeURIComponent(letter)}`}
        name={`${PAGE_LABEL} : ${letter}`}
      />
      <Breadcrumb
        segments={[{ label: "Accueil", linkProps: { href: "/" } }]}
        currentPageLabel={PAGE_LABEL}
      />
      <PageListContent
        title={PAGE_LABEL}
        letters={letters}
        urlPrefix="/generiques/"
        dataList={dataList}
        type={DataTypeEnum.MEDICAMENT}
        currentLetter={letter}
        isGeneric
      />
      <RatingToaster pageId={`${PAGE_LABEL} ${letter}`} />
    </ContentContainer>
  );
}
