import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("centralised_document_sources")
    .addColumn("cis", "integer", (col) => col.notNull())
    .addColumn("document_type", "text", (col) => col.notNull())
    .addColumn("ema_url", "text", (col) => col.notNull())
    .addColumn("pdf_sha256", "text", (col) => col.notNull())
    .addColumn("s3_key", "text", (col) => col.notNull())
    .addColumn("extracted_at", "timestamptz", (col) => col.notNull())
    .addPrimaryKeyConstraint("centralised_document_sources_pkey", [
      "cis",
      "document_type",
    ])
    .addCheckConstraint(
      "centralised_document_sources_type",
      sql`document_type IN ('notice', 'rcp')`,
    )
    .addCheckConstraint(
      "centralised_document_sources_hash",
      sql`pdf_sha256 ~ '^[0-9a-f]{64}$'`,
    )
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("centralised_document_sources").execute();
}
