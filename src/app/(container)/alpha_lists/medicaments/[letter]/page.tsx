import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import Breadcrumb from "@codegouvfr/react-dsfr/Breadcrumb";
import BreadcrumbJsonLd from "@/components/generic/BreadcrumbJsonLd";
import ContentContainer from "@/components/generic/ContentContainer";
import RatingToaster from "@/components/rating/RatingToaster";
import PageListContent from "@/components/list/PageListContent";
import { getLetters } from "@/db/utils/letters";
import { getResumeSpecsGroupsWithLetter } from "@/db/utils/specialities";
import { getResumeSpecsGroupsATCLabels } from "@/db/utils/atc";
import { DataTypeEnum } from "@/types/DataTypes";
import { withStaticParamFallback } from "@/utils/staticParams";
import { Metadata } from "next";

export async function generateStaticParams() {
  const letters = await getLetters("medicaments");
  return withStaticParamFallback(
    letters.map((letter) => ({ letter })),
    { letter: "A" },
  );
}
const PAGE_LABEL: string = "Liste des médicaments";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: PAGE_LABEL,
    description:
      "Retrouvez les médicaments classés par ordre alphabétique pour accéder rapidement aux informations recherchées.",
  };
}

export default async function Page(props: {
  params: Promise<{ letter: string }>;
}) {
  const { letter } = await props.params;
  return (
    <>
      <StartDsfrOnHydration />
      <CachedMedicamentsList letter={letter} />
    </>
  );
}

async function CachedMedicamentsList({ letter }: { letter: string }) {
  "use cache: remote";

  const [letters, specsGroups] = await Promise.all([
    getLetters("medicaments"),
    getResumeSpecsGroupsWithLetter(letter),
  ]);
  const dataList = (await getResumeSpecsGroupsATCLabels(specsGroups)).sort(
    (a, b) => a.groupName.localeCompare(b.groupName),
  );

  return (
    <ContentContainer frContainer>
      {/* Structured data of the breadcrumb: from the URL of the page */}
      <BreadcrumbJsonLd
        path={`/medicaments/${encodeURIComponent(letter)}`}
        name={`${PAGE_LABEL} : ${letter}`}
      />
      <Breadcrumb
        segments={[{ label: "Accueil", linkProps: { href: "/" } }]}
        currentPageLabel={PAGE_LABEL}
      />
      <PageListContent
        title={PAGE_LABEL}
        letters={letters}
        urlPrefix="/medicaments/"
        dataList={dataList}
        type={DataTypeEnum.MEDICAMENT}
        currentLetter={letter}
      />
      <RatingToaster pageId={`${PAGE_LABEL} ${letter}`} />
    </ContentContainer>
  );
}
