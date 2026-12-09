import "server-cli-only";

import { pdbmMySQL } from "@/db/pdbmMySQL";
import {
  Presentation,
  PresentationAdministrativeStatus,
  PresentationPackagingDetail,
} from "@/types/PresentationTypes";
import db from "..";
import { mapCommercialStatus } from "./presentationCatalog";
import { getElementsList } from "./elements";

const ABROGATION_EVENT_CODES = [18, 90];

function mapAdministrativeStatus(
  status: string | null,
): PresentationAdministrativeStatus {
  switch (status) {
    case "ACTIVE":
      return "active";
    case "ABROGEE":
      return "abrogated";
    default:
      return "unknown";
  }
}

function mapYesNo(value: string | undefined): boolean | null {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "oui") return true;
  if (normalized === "non") return false;
  return null;
}

function numericValue(value: number | null): number {
  return value === null ? 0 : Number(value);
}

// Keep the dispositif wording when ANSM writes a count in the full presentation name.
// Example 1: "avec aiguille(s)" becomes "avec 2 aiguilles" if the denomination says so.
// Example 2: "avec tampon(s) alcoolisé(s)" stays unchanged if the denomination does not
// contain a matching counted form.
function preserveDispositifCount(
  dispositif: string | null,
  denomination: string | null,
): string {
  if (
    !dispositif ||
    !denomination ||
    !dispositif.toLowerCase().startsWith("avec ")
  )
    return dispositif ?? "";

  const pluralDispositif = dispositif
    .replaceAll("(s)", "s")
    .replaceAll("al(aux)", "aux")
    .replaceAll("(x)", "x");
  const dispositifWithoutAvec = pluralDispositif.slice("avec ".length);
  const escapedDispositif = dispositifWithoutAvec.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&",
  );
  const singularDispositif = dispositif
    .slice("avec ".length)
    .replaceAll("(s)", "")
    .replaceAll("al(aux)", "al")
    .replaceAll("(x)", "")
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const countedDevice = denomination.match(
    new RegExp(
      `(?:avec\\s+|\\+\\s*)\\d+\\s+(?:${escapedDispositif}|${singularDispositif})(?!\\p{L})`,
      "iu",
    ),
  );

  return countedDevice?.[0].replace(/^\+\s*/, "avec ") ?? dispositif;
}

export async function getPresentations(CIS: string): Promise<Presentation[]> {
  "use cache: remote";
  const rows = await db
    .selectFrom("ansm_presentation")
    .where("cis", "=", CIS)
    .selectAll()
    .execute();

  const abrogatedCips = rows
    .filter((row) => row.statut === "ABROGEE")
    .map((row) => row.cip);
  const abrogationEvents =
    abrogatedCips.length > 0
      ? await db
          .selectFrom("ansm_presentation_evenement")
          .where("cip", "in", abrogatedCips)
          .where("code_evenement", "in", ABROGATION_EVENT_CODES)
          .where("date_evenement", "is not", null)
          .select(["cip", "date_evenement"])
          .orderBy("date_evenement", "desc")
          .execute()
      : [];
  const administrativeStatusDateByCip = new Map<string, Date>();
  for (const event of abrogationEvents) {
    if (event.date_evenement && !administrativeStatusDateByCip.has(event.cip)) {
      administrativeStatusDateByCip.set(event.cip, event.date_evenement);
    }
  }

  const cips = rows.map((row) => row.cip.trim());

  const [prices, approvals] =
    cips.length > 0
      ? await Promise.all([
          db
            .selectFrom("ceps_prix")
            .where("cip", "in", cips)
            .select([
              "cip",
              "prix_public_facture",
              "prix_public_ttc",
              "honoraire_dispensation",
              "taux_prise_en_charge",
            ])
            .execute(),
          pdbmMySQL
            .selectFrom("CNAM_AgreColl")
            .where("Cip13", "in", cips)
            .selectAll()
            .execute(),
        ])
      : [[], []];

  const priceByCip = new Map(prices.map((price) => [price.cip.trim(), price]));
  const approvalByCip = new Map(
    approvals.map((approval) => [approval.Cip13.trim(), approval]),
  );

  return rows
    .map((row): Presentation => {
      const cip13 = row.cip.trim();
      const price = priceByCip.get(cip13);
      const approval = approvalByCip.get(cip13);

      return {
        cis: row.cis,
        cip13,
        cip7: row.cip7,
        name: row.denomination,
        commercialStatus: mapCommercialStatus(row.statut_commercialisation),
        commercialisationDate: row.date_commercialisation,
        commercialisationEndDate: row.date_arret_commercialisation,
        administrativeStatus: mapAdministrativeStatus(row.statut),
        administrativeStatusDate:
          administrativeStatusDateByCip.get(row.cip) ?? null,
        pricingKnown: price !== undefined,
        retailPrice: price ? Number(price.prix_public_facture) : null,
        priceExcludingDispensingFee: price
          ? Number(price.prix_public_ttc)
          : null,
        dispensingFee: price ? Number(price.honoraire_dispensation) : null,
        reimbursementRate: price ? `${price.taux_prise_en_charge}%` : null,
        communityApproval: approval
          ? approval.AgreColl === 1
            ? true
            : approval.AgreColl === 0
              ? false
              : null
          : null,
        communityApprovalDate: approval?.DateJO ?? null,
        additionalList: null,
        retrocessionList: null,
        ivgPricing: null,
      };
    })
    .sort((a, b) => {
      const commercialOrder =
        Number(b.commercialStatus === "commercialised") -
        Number(a.commercialStatus === "commercialised");
      if (commercialOrder) return commercialOrder;
      if (a.retailPrice !== null && b.retailPrice !== null)
        return a.retailPrice - b.retailPrice || a.cip13.localeCompare(b.cip13);
      if (a.retailPrice !== null) return -1;
      if (b.retailPrice !== null) return 1;
      return a.cip13.localeCompare(b.cip13);
    });
}

export async function getPresentationsDetails(
  codeCIP13List: string[],
): Promise<PresentationPackagingDetail[]> {
  "use cache: remote";
  if (codeCIP13List.length === 0) return [];

  const presentationRows = await db
    .selectFrom("ansm_presentation")
    .where("cip", "in", codeCIP13List)
    .select(["cip", "cis", "denomination"])
    .execute();
  if (presentationRows.length === 0) return [];
  const cips = presentationRows.map(({ cip }) => cip);
  const cisList = [...new Set(presentationRows.map(({ cis }) => cis))];

  const [recipients, characteristics, devices, elements] = await Promise.all([
    db
      .selectFrom("ansm_recipient")
      .where("cip", "in", cips)
      .selectAll()
      .execute(),
    db
      .selectFrom("ansm_caracteristique")
      .where("cip", "in", cips)
      .selectAll()
      .execute(),
    db
      .selectFrom("ansm_dispositif")
      .where("cip", "in", cips)
      .selectAll()
      .execute(),
    getElementsList(cisList),
  ]);

  const characteristicsByRecipient = new Map<string, typeof characteristics>();
  for (const characteristic of characteristics) {
    const key = `${characteristic.cip}:${characteristic.numero_recipient}`;
    characteristicsByRecipient.set(key, [
      ...(characteristicsByRecipient.get(key) ?? []),
      characteristic,
    ]);
  }
  const devicesByCip = new Map<string, typeof devices>();
  for (const device of devices) {
    devicesByCip.set(device.cip, [
      ...(devicesByCip.get(device.cip) ?? []),
      device,
    ]);
  }
  const elementByPresentationAndNumber = new Map(
    elements.map((element) => [
      `${element.cis}:${element.numero_element}`,
      element,
    ]),
  );
  const presentationByCip = new Map(
    presentationRows.map((presentation) => [presentation.cip, presentation]),
  );

  return recipients.flatMap((recipient): PresentationPackagingDetail[] => {
    const presentation = presentationByCip.get(recipient.cip);
    if (!presentation) return [];

    const recipientCharacteristics = characteristicsByRecipient.get(
      `${recipient.cip}:${recipient.numero_recipient}`,
    ) ?? [null];
    const presentationDevices = devicesByCip.get(recipient.cip) ?? [null];
    const element =
      recipient.numero_element === null
        ? undefined
        : elementByPresentationAndNumber.get(
            `${presentation.cis}:${recipient.numero_element}`,
          );

    return recipientCharacteristics.flatMap((characteristic) =>
      presentationDevices.map(
        (device): PresentationPackagingDetail => ({
          codecip13: recipient.cip,
          nom_presentation: presentation.denomination ?? "",
          numelement: element?.ordre ?? recipient.numero_element ?? 0,
          nomelement: element?.denomination ?? "",
          recipient: recipient.nature_recipient ?? "",
          numrecipient: recipient.numero_recipient,
          nbrrecipient: numericValue(recipient.nombre),
          qtecontenance: numericValue(recipient.quantite_contenance),
          unitecontenance: recipient.unite_contenance ?? "",
          caraccomplrecip: characteristic?.libelle ?? "",
          numordreedit: characteristic?.ordre ?? 0,
          numdispositif: device?.numero_dispositif ?? 0,
          dispositif: preserveDispositifCount(
            device?.nature_dispositif ?? null,
            presentation.denomination,
          ),
        }),
      ),
    );
  });
}

export async function getFullPresentations(
  CIS: string,
): Promise<Presentation[]> {
  "use cache: remote";
  const presentations = await getPresentations(CIS);
  const cips = presentations.map((presentation) => presentation.cip13);
  const [details, retroRows] =
    cips.length > 0
      ? await Promise.all([
          getPresentationsDetails(cips),
          pdbmMySQL
            .selectFrom("CNAM_Retro")
            .where("Cip13", "in", cips)
            .selectAll()
            .execute(),
        ])
      : [[], []];
  const retroByCip = new Map(
    retroRows.map((retro) => [retro.Cip13.trim(), retro]),
  );

  return presentations.map((presentation) => {
    const retro = retroByCip.get(presentation.cip13);
    return {
      ...presentation,
      details: details.filter(
        (detail) => detail.codecip13.trim() === presentation.cip13,
      ),
      additionalList: mapYesNo(retro?.ListSus),
      retrocessionList: mapYesNo(retro?.Retro),
      ivgPricing: mapYesNo(retro?.IVG),
    };
  });
}
