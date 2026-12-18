"use server";
import "server-cli-only";

import db from "..";
import { Indication, ResumeIndication } from "../types";
import { sql } from "kysely";
import { ShortIndication } from "@/types/IndicationsTypes";

export async function getAllIndications(): Promise<Indication[]> {
  "use cache: remote";

  return await db.selectFrom("indications").selectAll().execute();
}

export async function getIndications(
  code: number,
): Promise<Indication | undefined> {
  "use cache: remote";

  return await db
    .selectFrom("indications")
    .where("id", "=", code)
    .selectAll()
    .executeTakeFirst();
}

//Get the pathologies list (only ids) from specialite code CIS
export async function getSpecialitePathologies(CIS: string): Promise<number[]> {
  "use cache: remote";

  const rawCodes = await db
    .selectFrom("indications")
    .select("codePatho")
    .where("CIS", "&&", Array([CIS]))
    .where("codePatho", "is not", null)
    .distinct()
    .execute();
  const codes: number[] = rawCodes
    .map((code) => code.codePatho)
    .filter((code) => code !== undefined);
  return codes;
}

// Pathologies codes (codePatho) of indications, from their ids
export async function getPathologiesFromIndications(
  indicationsIds: number[],
): Promise<number[]> {
  if (indicationsIds.length === 0) return [];
  const rows = await db
    .selectFrom("indications")
    .select("codePatho")
    .where("id", "in", indicationsIds)
    .where("codePatho", "is not", null)
    .distinct()
    .execute();
  return rows
    .map((row) => row.codePatho)
    .filter((code): code is number => code != null);
}

export async function getSpecialitesIndications(
  CIS: string[],
): Promise<ShortIndication[]> {
  "use cache: remote";

  const indications: ShortIndication[] = await db
    .selectFrom("indications")
    .where("CIS", "&&", Array(CIS))
    .select(["id as idIndication", "nom as nomIndication"])
    .execute();
  return indications;
}

export async function getIndicationsResumeWithLetter(
  letter: string,
): Promise<ResumeIndication[]> {
  "use cache: remote";

  const result: ResumeIndication[] = await db
    .selectFrom("resume_indications")
    .selectAll()
    .where(({ eb, ref }) =>
      eb(
        sql<string>`upper(${ref("nomIndication")})`,
        "like",
        `${letter.toUpperCase()}%`,
      ),
    )
    .orderBy("nomIndication")
    .execute();
  return result;
}
