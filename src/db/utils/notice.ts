"use server";

import db from "@/db";
import { NoticeData } from "@/types/SpecialiteTypes";
import { NoticeDB } from "../types";
import { formatNoticeDateNotif } from "@/utils/notices";

export async function getNotice(CIS: string): Promise<NoticeData | undefined> {
  "use cache: remote";

  const noticeRaw = await db
    .selectFrom("notices")
    .leftJoin("centralised_document_sources as source", (join) =>
      join
        .onRef("source.cis", "=", "notices.codeCIS")
        .on("source.document_type", "=", "notice"),
    )
    .selectAll("notices")
    .select("source.ema_url as sourcePdfUrl")
    .where("codeCIS", "=", parseInt(CIS))
    .executeTakeFirst();

  if (!noticeRaw) return undefined;

  return {
    codeCIS: noticeRaw.codeCIS,
    title: noticeRaw.title,
    dateNotif: formatNoticeDateNotif(noticeRaw.dateNotif),
    isoDateNotif: noticeRaw.dateNotif ?? undefined,
    contentHtml: noticeRaw.content_html ?? "",
    sourcePdfUrl: noticeRaw.sourcePdfUrl,
  };
}

export async function getNoticesByCIS(
  CISList: number[],
): Promise<Pick<NoticeDB, "codeCIS" | "content_html">[]> {
  "use cache: remote";

  return await db
    .selectFrom("notices")
    .select(["codeCIS", "content_html"])
    .where("codeCIS", "in", CISList)
    .execute();
}
