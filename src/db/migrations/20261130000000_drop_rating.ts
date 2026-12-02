import type { Kysely } from "kysely";

// The rating module was removed: the ratings were sent to Grist, this table was not used.
export async function up(db: Kysely<any>): Promise<void> {
  // No CASCADE: unexpected dependencies must block deletion.
  await db.schema.dropTable("rating").ifExists().execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Restore the preceding schema only (see 20240101000000_baseline). Historical rows require a backup.
  await db.schema
    .createTable("rating")
    .ifNotExists()
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("pageId", "text", (col) => col.notNull())
    .addColumn("rating", "integer")
    .addColumn("question1", "integer")
    .addColumn("question2", "integer")
    .execute();
}
