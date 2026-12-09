import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("ceps_prix")
    .ifNotExists()
    .addColumn("cip", "text", (col) => col.primaryKey())
    .addColumn("prix_fabricant_ht", sql`numeric(12, 2)`, (col) => col.notNull())
    .addColumn("prix_grossiste_ht", sql`numeric(12, 2)`)
    .addColumn("prix_public_ttc", sql`numeric(12, 2)`, (col) => col.notNull())
    .addColumn("prix_public_facture", sql`numeric(12, 2)`, (col) =>
      col.notNull(),
    )
    .addColumn("tarif_forfaitaire_responsabilite", sql`numeric(12, 2)`)
    .addColumn("taux_prise_en_charge", "smallint", (col) => col.notNull())
    .addColumn("taux_participation", "smallint", (col) => col.notNull())
    .addColumn("honoraire_dispensation", sql`numeric(12, 2)`, (col) =>
      col.notNull(),
    )
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("ceps_prix").execute();
}
