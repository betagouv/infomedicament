import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import Breadcrumb from "@codegouvfr/react-dsfr/Breadcrumb";
import BreadcrumbJsonLd from "@/components/generic/BreadcrumbJsonLd";
import ContentContainer from "@/components/generic/ContentContainer";
import PageListContent from "@/components/list/PageListContent";
import { getLetters } from "@/db/utils/letters";
import { getSubstancesResumeWithLetter } from "@/db/utils/substances";
import { DataTypeEnum } from "@/types/DataTypes";
import { withStaticParamFallback } from "@/utils/staticParams";
import { Metadata } from "next";

export async function generateStaticParams() {
  const letters = await getLetters("substances");
  return withStaticParamFallback(
    letters.map((letter) => ({ letter })),
    { letter: "A" },
  );
}
const PAGE_LABEL: string = "Liste des substances";

export async function generateMetadata(props: {
  params: Promise<{ letter: string }>;
}): Promise<Metadata> {
  const { letter } = await props.params;
  return {
    title: `${PAGE_LABEL} — Lettre ${decodeURIComponent(letter)}`,
    description:
      "Retrouvez les substances classées par ordre alphabétique pour accéder rapidement aux informations recherchées.",
  };
}

export default async function Page(props: {
  params: Promise<{ letter: string }>;
}) {
  const { letter: rawLetter } = await props.params;
  const letter = decodeURIComponent(rawLetter);
  return (
    <>
      <StartDsfrOnHydration />
      <CachedSubstancesList letter={letter} />
    </>
  );
}

async function CachedSubstancesList({ letter }: { letter: string }) {
  "use cache: remote";

  const [letters, rawData] = await Promise.all([
    getLetters("substances"),
    getSubstancesResumeWithLetter(letter),
  ]);
  const dataList = rawData.sort((a, b) => a.NomLib.localeCompare(b.NomLib));

  return (
    <ContentContainer frContainer>
      {/* Structured data of the breadcrumb: from the URL of the page */}
      <BreadcrumbJsonLd
        path={`/substances/${encodeURIComponent(letter)}`}
        name={`${PAGE_LABEL} : ${letter}`}
      />
      <Breadcrumb
        segments={[{ label: "Accueil", linkProps: { href: "/" } }]}
        currentPageLabel={PAGE_LABEL}
      />
      <PageListContent
        title={PAGE_LABEL}
        letters={letters}
        urlPrefix="/substances/"
        dataList={dataList}
        type={DataTypeEnum.SUBSTANCE}
        currentLetter={letter}
      />
    </ContentContainer>
  );
}
