import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getGenericGroupMembership,
  isGenericSpecialite,
  isPrincepsSpecialite,
} from "./generics";
import { getComposants } from "./composants";
import { getFicheInfos } from "./ficheInfos";
import {
  getFullPresentations,
  getPresentationsDetails,
  getPresentations,
} from "./presentation";
import { getElements, getElementsList } from "./elements";

const mocks = vi.hoisted(() => ({
  queries: vi.fn(),
  mysqlQueries: vi.fn(),
  mysqlTables: {} as Record<string, Record<string, unknown>[]>,
  tables: {} as Record<string, Record<string, unknown>[]>,
}));

// Next.js compiles the cache directives; plain Vitest exercises lookup results
// without simulating the production cache or asserting deduplication.
vi.mock("@/db/pdbmMySQL", () => ({
  pdbmMySQL: {
    selectFrom: (table: string) => {
      mocks.mysqlQueries(table);
      if (table !== "CNAM_AgreColl" && table !== "CNAM_Retro") {
        throw new Error(`Unexpected MySQL presentation query: ${table}`);
      }
      const query = {
        where: () => query,
        select: () => query,
        selectAll: () => query,
        execute: async () => mocks.mysqlTables[table] ?? [],
      };
      return query;
    },
  },
}));
vi.mock("./safety", () => ({
  getImportantInformationEvents: async () => [],
  getReinforcedSurveillanceEvents: async () => [],
}));
vi.mock("@/db", () => ({
  default: {
    selectFrom(table: string) {
      const predicates: ((row: Record<string, unknown>) => boolean)[] = [];
      const orders: string[] = [];
      const run = () => {
        mocks.queries(table);
        return (mocks.tables[table] ?? [])
          .filter((row) => predicates.every((test) => test(row)))
          .sort((a, b) => {
            for (const key of orders) {
              if (a[key] === b[key]) continue;
              return a[key]! < b[key]! ? -1 : 1;
            }
            return 0;
          });
      };
      const query = {
        select: () => query,
        selectAll: () => query,
        innerJoin: () => query,
        leftJoin: () => query,
        distinct: () => query,
        orderBy(column: string) {
          orders.push(column.split(".").at(-1)!);
          return query;
        },
        where(column: string, operator: string, value: unknown) {
          const key = column.split(".").at(-1)!;
          predicates.push((row) =>
            operator === "in"
              ? (value as unknown[]).includes(row[key])
              : row[key] === value,
          );
          return query;
        },
        execute: async () => run(),
        executeTakeFirst: async () => run()[0],
      };
      return query;
    },
  },
}));

beforeEach(() => {
  mocks.queries.mockClear();
  mocks.mysqlQueries.mockClear();
  mocks.mysqlTables = {};
  mocks.tables = {};
});

it.each([true, false, null])(
  "uses ANSM retrocession %s in basic and full presentations without a MySQL fallback",
  async (retrocession) => {
    mocks.tables.ansm_presentation = [
      {
        cis: "123",
        cip: "001",
        statut: "ACTIVE",
        statut_commercialisation: "COMMERCIALISEE",
        retrocession,
      },
    ];
    mocks.mysqlTables.CNAM_Retro = [
      {
        Cip13: "001",
        Retro: retrocession ? "Non" : "Oui",
        ListSus: "Oui",
        IVG: "Non",
      },
    ];

    expect((await getPresentations("123"))[0].retrocessionList).toBe(
      retrocession,
    );
    expect((await getFullPresentations("123"))[0]).toMatchObject({
      retrocessionList: retrocession,
      additionalList: true,
      ivgPricing: false,
    });
  },
);

it("uses PostgreSQL CEPS prices as numbers, sorts by price and preserves missing pricing", async () => {
  mocks.tables.ansm_presentation = ["001", "002", "003", "004"].map((cip) => ({
    cis: "123",
    cip,
    statut: "ACTIVE",
    statut_commercialisation: "COMMERCIALISEE",
  }));
  mocks.tables.ceps_prix = [
    {
      cip: "001",
      prix_public_facture: "10.20",
      prix_public_ttc: "9.18",
      honoraire_dispensation: "1.02",
      taux_prise_en_charge: 65,
    },
    {
      cip: "002",
      prix_public_facture: "2.18",
      prix_public_ttc: "1.16",
      honoraire_dispensation: "1.02",
      taux_prise_en_charge: 30,
    },
    {
      cip: "004",
      prix_public_facture: "0.00",
      prix_public_ttc: "0.00",
      honoraire_dispensation: "0.00",
      taux_prise_en_charge: 0,
    },
  ];

  const presentations = await getPresentations("123");
  expect(presentations.map(({ cip13 }) => cip13)).toEqual([
    "004",
    "002",
    "001",
    "003",
  ]);
  expect(presentations[2]).toMatchObject({
    pricingKnown: true,
    retailPrice: 10.2,
    priceExcludingDispensingFee: 9.18,
    dispensingFee: 1.02,
    reimbursementRate: "65%",
  });
  expect(presentations[0]).toMatchObject({
    pricingKnown: true,
    retailPrice: 0,
    priceExcludingDispensingFee: 0,
    dispensingFee: 0,
    reimbursementRate: "0%",
  });
  expect(presentations[3]).toMatchObject({
    pricingKnown: false,
    retailPrice: null,
    priceExcludingDispensingFee: null,
    dispensingFee: null,
    reimbursementRate: null,
  });
  expect(mocks.mysqlQueries).toHaveBeenCalledExactlyOnceWith("CNAM_AgreColl");
});

it("skips price and approval queries when the medicine has no presentations", async () => {
  expect(await getPresentations("unknown")).toEqual([]);
  expect(mocks.queries).toHaveBeenCalledExactlyOnceWith("ansm_presentation");
  expect(mocks.mysqlQueries).not.toHaveBeenCalled();
});

describe("generic membership reuse", () => {
  it("preserves membership and classification for mixed roles", async () => {
    mocks.tables.ansm_specialite_groupe_generique = [
      { cis: "123", code_groupe: 20, role: "REFERENCE", rang: 2 },
      {
        cis: "123",
        code_groupe: 10,
        role: "GENERIQUE",
        rang: 1,
        libelle: "REFERENCE 10 mg - REFERENCE 10 mg, comprimé",
      },
      {
        cis: "reference",
        denomination: "Reference medicine",
        code_groupe: 10,
        role: "REFERENCE",
        rang: 1,
      },
    ];
    const [membership, princeps, generic] = await Promise.all([
      getGenericGroupMembership("123"),
      isPrincepsSpecialite("123"),
      isGenericSpecialite("123"),
    ]);
    expect(membership).toEqual({
      codeGroupe: 10,
      groupName: "REFERENCE 10 mg - REFERENCE 10 mg, comprimé",
      referenceCis: "reference",
      referenceName: "Reference medicine",
    });
    expect(princeps).toBe(true);
    expect(generic).toBe(true);
  });

  it.each([
    ["REFERENCE", true, false],
    ["COMPLEMENTARITE_POSOLOGIQUE", true, false],
    ["GENERIQUE", false, true],
    ["GENERIQUE_AVEC_COMPLEMENTARITE_POSOLOGIQUE", false, true],
    ["SUBSTITUTION", false, true],
    [null, false, false],
    ["OTHER", false, false],
  ])(
    "preserves classification for %s",
    async (role, expectedPrinceps, expectedGeneric) => {
      mocks.tables.ansm_specialite_groupe_generique = [
        { cis: "123", code_groupe: 10, role },
      ];
      expect(
        await Promise.all([
          isPrincepsSpecialite("123"),
          isGenericSpecialite("123"),
        ]),
      ).toEqual([expectedPrinceps, expectedGeneric]);
    },
  );

  it("handles empty membership results", async () => {
    expect(
      await Promise.all([
        getGenericGroupMembership("unknown"),
        isPrincepsSpecialite("unknown"),
        isGenericSpecialite("unknown"),
      ]),
    ).toEqual([undefined, false, false]);
  });
});

describe("medicine element reuse", () => {
  it("loads composition, fiche and packaging without mutating element order", async () => {
    mocks.tables.ansm_element = [
      { cis: "123", numero_element: 2, ordre: 2, denomination: "Second" },
      { cis: "123", numero_element: 1, ordre: 1, denomination: "First" },
    ];
    mocks.tables.ansm_presentation = [
      { cis: "123", cip: "456", denomination: "Package" },
    ];
    mocks.tables.ansm_recipient = [
      { cip: "456", numero_element: 2, numero_recipient: 1 },
    ];

    const [components, fiche, packaging, elements] = await Promise.all([
      getComposants("123"),
      getFicheInfos("123"),
      getPresentationsDetails(["456"]),
      getElementsList(["123"]),
    ]);
    expect(components).toEqual([]);
    expect(
      fiche?.listeElements.map((element) => element.referenceDosage),
    ).toEqual(["First", "Second"]);
    expect(packaging[0]).toMatchObject({ nomelement: "Second", numelement: 2 });
    expect(elements.map((element) => element.numero_element)).toEqual([2, 1]);
    expect(await getElements("123")).toEqual(elements);
  });

  it("retains bulk fetching for multiple medicines and skips empty lists", async () => {
    mocks.tables.ansm_element = [
      { cis: "123", numero_element: 1 },
      { cis: "456", numero_element: 1 },
      { cis: "789", numero_element: 1 },
    ];
    expect(await getElementsList([])).toEqual([]);
    expect(mocks.queries).not.toHaveBeenCalled();
    expect(
      (await getElementsList(["123", "456"])).map((element) => element.cis),
    ).toEqual(["123", "456"]);
    expect(mocks.queries).toHaveBeenCalledExactlyOnceWith("ansm_element");
  });
});

it("retains old, undated, unknown and abrogated presentations, with commercialised presentations first", async () => {
  mocks.tables.ansm_presentation = [
    {
      cis: "123",
      cip: "001",
      denomination: "Stopped",
      statut_commercialisation: "ARRETEE",
      date_arret_commercialisation: new Date("2007-03-08"),
      statut: "ACTIVE",
    },
    {
      cis: "123",
      cip: "002",
      denomination: "Unknown",
      statut_commercialisation: "NON_COMMUNIQUEE",
      statut: "ACTIVE",
    },
    {
      cis: "123",
      cip: "003",
      denomination: "Commercialised",
      statut_commercialisation: "COMMERCIALISEE",
      statut: "ACTIVE",
    },
    {
      cis: "123",
      cip: "004",
      denomination: "Abrogated without event date",
      statut_commercialisation: "COMMERCIALISEE",
      statut: "ABROGEE",
    },
    {
      cis: "123",
      cip: "005",
      denomination: "Stopped without date",
      statut_commercialisation: "ARRETEE",
      statut: "ACTIVE",
    },
  ];
  const presentations = await getPresentations("123");
  expect(presentations.map((p) => p.cip13)).toEqual([
    "003",
    "004",
    "001",
    "002",
    "005",
  ]);
  expect(presentations[1].administrativeStatus).toBe("abrogated");
});
