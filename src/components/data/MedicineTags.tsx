import { fr } from "@codegouvfr/react-dsfr";
import Tag from "@codegouvfr/react-dsfr/Tag";
import type {
  DetailedSpecialite,
  ResumeSpecialite,
} from "@/types/SpecialiteTypes";
import {
  getAvailabilityWarning,
  isAIP,
  isAlerteSecurite,
} from "@/utils/specialites";

interface MedicineTagsProps {
  specialite: DetailedSpecialite | ResumeSpecialite;
  isSurveillanceRenforcee?: boolean;
  isAlertPregnancyPlan?: boolean;
  isAlertPregnancyMention?: boolean;
  isAlertPediatricContraindication?: boolean;
  className?: string;
}

export default function MedicineTags({
  specialite,
  isSurveillanceRenforcee,
  isAlertPregnancyPlan,
  isAlertPregnancyMention,
  isAlertPediatricContraindication,
  className,
}: MedicineTagsProps) {
  const availability = getAvailabilityWarning(specialite);
  const labels: string[] = [];
  if (availability) {
    if (specialite.marketingStatus === "stopped")
      labels.push("Arrêt de commercialisation");
    else if (specialite.marketingStatus === "stopping")
      labels.push("Arrêt de commercialisation à venir");
    else labels.push(availability.title);
  }
  if (isSurveillanceRenforcee) labels.push("Surveillance renforcée");
  if (isAlerteSecurite(specialite)) labels.push("Alerte de sécurité");
  if (isAIP(specialite))
    labels.push("Autorisation d'importation parallèle");
  if (isAlertPregnancyPlan) labels.push("Plan de prévention grossesse");
  else if (isAlertPregnancyMention)
    labels.push("Mention contre-indication grossesse");
  if (isAlertPediatricContraindication)
    labels.push("Contre-indication pédiatrique");

  if (!labels.length) return null;
  return (
    <ul className={[fr.cx("fr-tags-group"), className].join(" ")}>
      {labels.map((label) => (
        <li key={label}>
          <Tag small>{label}</Tag>
        </li>
      ))}
    </ul>
  );
}
