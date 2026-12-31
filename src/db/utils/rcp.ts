"use server";

import db from "@/db";
import { RcpData } from "@/types/SpecialiteTypes";

export async function getRCP(CIS: string): Promise<RcpData | undefined> {
  "use cache: remote";

  const rcpRaw = await db
    .selectFrom("rcp")
    .leftJoin("centralised_document_sources as source", (join) =>
      join
        .onRef("source.cis", "=", "rcp.codeCIS")
        .on("source.document_type", "=", "rcp"),
    )
    .selectAll("rcp")
    .select("source.ema_url as sourcePdfUrl")
    .where("codeCIS", "=", parseInt(CIS))
    .executeTakeFirst();

  if (!rcpRaw) return undefined;

  const rcp: RcpData = {
    codeCIS: rcpRaw.codeCIS,
    title: rcpRaw.title,
    dateNotif: rcpRaw.dateNotif,
    contentHtml: rcpRaw.content_html ?? "",
    sourcePdfUrl: rcpRaw.sourcePdfUrl,
  };

  return rcp;
}
