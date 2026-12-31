import { notFound } from "next/navigation";
import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import { fr } from "@codegouvfr/react-dsfr";
import { CallOut } from "@codegouvfr/react-dsfr/CallOut";

export default function MaintenancePage() {
  if (process.env.MAINTENANCE_MODE?.toLowerCase() !== "true") {
    notFound();
  }

  return (
    <>
      <StartDsfrOnHydration />
      <div className={fr.cx("fr-container", "fr-py-8w")}>
        <div className={fr.cx("fr-grid-row", "fr-grid-row--center")}>
          <div className={fr.cx("fr-col-12", "fr-col-md-8")}>
            <CallOut
              title="Le site est actuellement en maintenance"
              className={fr.cx("fr-mt-2w")}
            >
              Nous effectuons des opérations nécessaires au bon fonctionnement
              du site.
              <br />
              Notre service sera très bientôt de retour.
            </CallOut>
          </div>
        </div>
      </div>
    </>
  );
}
