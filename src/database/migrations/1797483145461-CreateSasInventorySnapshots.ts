import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSasInventorySnapshots1797483145461 implements MigrationInterface {
    name = 'CreateSasInventorySnapshots1797483145461'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "sas"."inventory_snapshots" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "idempiere_id" bigint,
                "warehouse_id" uuid NOT NULL,
                "locator_id" uuid NOT NULL,
                "product_id" uuid NOT NULL,
                "uom_name" character varying,
                "qty_on_hand" numeric(18, 4) NOT NULL DEFAULT 0,
                "qty_on_hand_in_uom" numeric(18, 4) NOT NULL DEFAULT 0,
                "batch_no" character varying,
                "date_material_policy" date,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "synced_at" TIMESTAMP WITH TIME ZONE,
                "snapshot_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                CONSTRAINT "PK_sas_inventory_snapshots" PRIMARY KEY ("id"),
                CONSTRAINT "FK_sas_inventory_snapshots_warehouse" FOREIGN KEY ("warehouse_id")
                REFERENCES "sas"."warehouses"("id") ON DELETE RESTRICT,
                CONSTRAINT "FK_sas_inventory_snapshots_locator" FOREIGN KEY ("locator_id")
                REFERENCES "sas"."locators"("id") ON DELETE RESTRICT,
                CONSTRAINT "FK_sas_inventory_snapshots_product" FOREIGN KEY ("product_id")
                REFERENCES "sas"."products"("id") ON DELETE RESTRICT
            )
        `);

        // Unique per kombinasi stok di locator (termasuk batch_no & date_material_policy yang null)
        await queryRunner.query(`
        CREATE UNIQUE INDEX "UQ_sas_inventory_snapshots_stock_key"
            ON "sas"."inventory_snapshots" (
            "warehouse_id",
            "locator_id",
            "product_id",
            COALESCE("batch_no", ''),
            COALESCE("date_material_policy", DATE '1900-01-01')
            )
        `);

        // Index utama untuk penarikan data opname per warehouse & locator
        await queryRunner.query(`
        CREATE INDEX "IDX_sas_inventory_snapshots_wh_locator"
            ON "sas"."inventory_snapshots" ("warehouse_id", "locator_id")
        `);

        await queryRunner.query(`
        CREATE INDEX "IDX_sas_inventory_snapshots_wh_product"
            ON "sas"."inventory_snapshots" ("warehouse_id", "product_id")
        `);

        await queryRunner.query(`
        CREATE INDEX "IDX_sas_inventory_snapshots_locator_id"
            ON "sas"."inventory_snapshots" ("locator_id")
        `);

        await queryRunner.query(`
        CREATE INDEX "IDX_sas_inventory_snapshots_product_id"
            ON "sas"."inventory_snapshots" ("product_id")
        `);

        await queryRunner.query(`
        CREATE INDEX "IDX_sas_inventory_snapshots_snapshot_at"
            ON "sas"."inventory_snapshots" ("snapshot_at")
        `);

        await queryRunner.query(`
        CREATE INDEX "IDX_sas_inventory_snapshots_synced_at"
            ON "sas"."inventory_snapshots" ("synced_at")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_inventory_snapshots_synced_at"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_inventory_snapshots_snapshot_at"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_inventory_snapshots_product_id"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_inventory_snapshots_locator_id"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_inventory_snapshots_wh_product"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_inventory_snapshots_wh_locator"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."UQ_sas_inventory_snapshots_stock_key"`,
        );
        await queryRunner.query(
        `DROP TABLE IF EXISTS "sas"."inventory_snapshots"`,
        );
    }
}
