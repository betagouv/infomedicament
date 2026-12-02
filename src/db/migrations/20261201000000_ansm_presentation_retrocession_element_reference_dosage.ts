import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("ansm_presentation")
    .addColumn("retrocession", "boolean")
    .execute();
  await db.schema
    .alterTable("ansm_element")
    .addColumn("reference_dosage", "text")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("ansm_element")
    .dropColumn("reference_dosage")
    .execute();
  await db.schema
    .alterTable("ansm_presentation")
    .dropColumn("retrocession")
    .execute();
}
