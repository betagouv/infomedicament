import React, { Suspense } from "react";
import { Footer } from "@codegouvfr/react-dsfr/Footer";
import { Notice } from "@codegouvfr/react-dsfr/Notice";
import { headerFooterDisplayItem } from "@codegouvfr/react-dsfr/Display";
import GlossaryContextProvider from "@/components/glossary/GlossaryContextProvider";
import GreetingModal from "@/components/GreetingModal";
import KeyboardSkipLinks from "@/components/KeyboardSkipLinks";
import InfoMedicamentHeader from "@/components/InfoMedicamentHeader";
import { getNoticeRcpLastUpdated } from "@/db/utils/specialities";
import {
  ConsentBannerAndConsentManagement,
  FooterConsentManagementItem,
} from "@/services/consent";
export default function ContainerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <GlossaryContextProvider>
      <ConsentBannerAndConsentManagement />
      <KeyboardSkipLinks />
      <Notice
        title={
          <>
            {process.env.NEXT_PUBLIC_ENVIRONMENT == "production"
              ? "Ce site est actuellement en version bêta."
              : "Ceci est un environnement de test."}{" "}
            Pour les informations officielles et complètes, consultez{" "}
            <a href="https://base-donnees-publique.medicaments.gouv.fr/">
              la Base de données publique des médicaments.
            </a>
          </>
        }
      />
      <InfoMedicamentHeader />
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <Footer
        brandTop={
          <>
            RÉPUBLIQUE
            <br />
            FRANÇAISE
          </>
        }
        homeLinkProps={{
          href: "/",
          title: "Accueil",
        }}
        accessibility="non compliant"
        accessibilityLinkProps={{
          href: "/accessibilite",
          title: "Accessibilité : non conforme",
        }}
        termsLinkProps={{
          href: "/mentions-legales",
          title: "Mentions légales",
        }}
        bottomItems={[
          {
            text: "Données",
            linkProps: {
              href: "/donnees",
            },
          },
          {
            text: "À propos",
            linkProps: {
              href: "/a-propos",
            },
          },
          {
            text: "Politique de confidentialité",
            linkProps: {
              href: "/politique-de-confidentialite",
            },
          },
          {
            text: "Statistiques",
            linkProps: {
              href: "/statistiques",
            },
          },
          <FooterConsentManagementItem key="consent" />,
          headerFooterDisplayItem,
          {
            text: "Code source",
            linkProps: {
              href: `https://github.com/betagouv/infomedicament/${process.env.SOURCE_VERSION ? `commit/${process.env.SOURCE_VERSION}` : ""}`,
            },
          },
        ]}
      />
      <Suspense fallback={null}>
        <GreetingWithData />
      </Suspense>
    </GlossaryContextProvider>
  );
}

async function GreetingWithData() {
  const dataLastUpdated = await getNoticeRcpLastUpdated();
  return <GreetingModal dataLastUpdated={dataLastUpdated} />;
}
