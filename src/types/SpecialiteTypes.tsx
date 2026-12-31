import type { MedicineMarketingStatus } from "@/utils/medicineMarketing";
import { ResumeSpecGroupDB, ResumeSpecialiteDB } from "@/db/types";
import { PediatricsInfo } from "./PediatricTypes";
import { ShortIndication } from "./IndicationsTypes";

export type SpecialiteProcedure =
  | "NATIONALE"
  | "CENTRALISEE"
  | "RECONNAISSANCE_MUTUELLE"
  | "DECENTRALISEE"
  | "IMPORTATION_PARALLELE"
  | "HOMEOPATHIQUE_NATIONALE"
  | "PHYTOTHERAPIE_NATIONALE"
  | "PHYTOTHERAPIE_DECENTRALISEE"
  | "IMPORTATION"
  | "NON_COMMUNIQUEE";

// Application-facing medicine catalog model. The legacy property names are kept
// while MySQL consumers are migrated incrementally, but this is deliberately not
// a database row type: adapters only populate fields used by application code.
export type MedicineAvailability =
  | "DISPONIBLE"
  | "PARTIELLE"
  | "ALERTE"
  | "INDISPONIBLE";

export type Specialite = {
  availability?: MedicineAvailability | null;
  marketingStatus?: MedicineMarketingStatus;
  SpecId: string;
  SpecDenom01: string;
  ProcId: SpecialiteProcedure;
  StatutBdm: number;
  Een: string | null;
};

export enum SpecialiteStat {
  "Valide" = 10,
  "Abrogée" = 20,
  "Suspendue" = 30,
  "Retirée" = 40,
  "Archivée" = 60,
}

export const authorizationStatusLabels = Object.values(SpecialiteStat).filter(
  (value): value is string => typeof value === "string",
);

export type SpecialiteAlerts = {
  pediatrics?: PediatricsInfo;
  pregnancyMentionAlert?: boolean;
  pregnancyPlanAlert?: boolean;
};

export type ShortSpecialite = {
  availability?: MedicineAvailability | null;
  marketingStatus?: MedicineMarketingStatus;
  SpecId: string;
  SpecDenom01: string;
  StatutBdm: string;
  ProcId: string;
  isSurveillanceRenforcee: boolean;
  alerts?: SpecialiteAlerts;
};

export type ResumeSpecGroup = ResumeSpecGroupDB & {
  shortSpecialites: ShortSpecialite[];
  atc1Label?: string;
  atc2Label?: string;
  alerts?: SpecialiteAlerts;
  indicationsDetails?: ShortIndication[];
};

export type ResumeSpecialite = ResumeSpecialiteDB & {
  availability?: MedicineAvailability | null;
  marketingStatus?: MedicineMarketingStatus;
  atc1Label?: string;
  atc2Label?: string;
  indicationsDetails?: ShortIndication[];
};

export type DetailedSpecialite = Specialite & {
  StatId: SpecialiteStat | null;
  SpecDateAMM: Date | null;
  SpecStatDate: Date | null;
  statutAutorisation: string | null;
  statutComm: string | null;
  titulairesList: string | null;
  genericGroupCode: number | null;
  genericGroupName: string | null;
  referenceSpecialite: {
    cis: string;
    name: string;
  } | null;
};

export type DelivranceCondition = {
  code: number;
  shortLabel: string | null;
  longLabel: string | null;
};

export type NoticeBlockType =
  | "generalites"
  | "usage"
  | "warnings"
  | "howTo"
  | "sideEffects"
  | "storage"
  | "composition";

export type RcpData = {
  sourcePdfUrl?: string | null;
  codeCIS: number;
  title?: string;
  dateNotif?: string;
  contentHtml: string;
};

export type NoticeData = {
  sourcePdfUrl?: string | null;
  codeCIS: number;
  title?: string;
  // Displayed date, e.g. "Notice mise à jour le 25/08/2025"
  dateNotif?: string;
  // Date of the notice, ISO (YYYY-MM-DD), e.g. "2025-08-25"
  isoDateNotif?: string;
  contentHtml: string;
};
export type GroupeGenerique = {
  id: number;
  libelle: string;
};
