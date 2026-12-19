import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSASOpnameHeaderAndLines1797497883134 implements MigrationInterface {
    name= 'CreateSASOpnameHeaderAndLines1797497883134'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "sas"."opname_headers" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" timestamptz NOT NULL DEFAULT now(),
                "created_by" integer,
                "updated_at" timestamptz NOT NULL DEFAULT now(),
                "updated_by" integer,
                "documentno" varchar(255),
                "opnamedate" date,
                "docstatus" char(2) NOT NULL DEFAULT 'DR',
                "warehouse_id" uuid NOT NULL,
                "locator_id" uuid NOT NULL,
                "first_sync" timestamptz,
                "last_sync" timestamptz,
                "has_stock_drift" boolean NOT NULL DEFAULT false,
                "rechecked_at" timestamptz,
                CONSTRAINT "PK_sas_opname_headers" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_sas_opname_headers_wh_loc_status"
            ON "sas"."opname_headers" ("warehouse_id", "locator_id", "docstatus")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_sas_opname_headers_opnamedate"
            ON "sas"."opname_headers" ("opnamedate")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_sas_opname_headers_drift"
            ON "sas"."opname_headers" ("has_stock_drift")
        `);

        await queryRunner.query(`
            CREATE TABLE "sas"."opname_lines" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" timestamptz NOT NULL DEFAULT now(),
                "created_by" integer,
                "updated_at" timestamptz NOT NULL DEFAULT now(),
                "updated_by" integer,
                "opname_header_id" uuid NOT NULL,
                "product_id" uuid NOT NULL,
                "stock_onhand" integer NOT NULL DEFAULT 0,
                "snapshot_at" timestamptz,
                "stock_opname" integer NOT NULL DEFAULT 0,
                "stock_variance" integer NOT NULL DEFAULT 0,
                "latest_stock_onhand" integer,
                "stock_drift" integer NOT NULL DEFAULT 0,
                "reconciled_stock_ref" integer,
                "final_variance" integer,
                "status_line" char(16) NOT NULL DEFAULT 'DRAFT',
                "recheck_status" varchar(16) NOT NULL DEFAULT 'PENDING',
                "rechecked_at" timestamptz,
                "reconcile_note" varchar(255),
                "stocktake_starttime" timestamptz,
                "stocktake_endtime" timestamptz,
                CONSTRAINT "PK_sas_opname_lines" PRIMARY KEY ("id"),
                CONSTRAINT "FK_sas_opname_lines_header"
                FOREIGN KEY ("opname_header_id")
                REFERENCES "sas"."opname_headers" ("id")
                ON DELETE CASCADE
            )
        `);

        await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_sas_opname_lines_header_product"
            ON "sas"."opname_lines" ("opname_header_id", "product_id")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_sas_opname_lines_product"
            ON "sas"."opname_lines" ("product_id")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_sas_opname_lines_recheck_status"
            ON "sas"."opname_lines" ("opname_header_id", "recheck_status")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_opname_lines_recheck_status"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_opname_lines_product"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."UQ_sas_opname_lines_header_product"`,
        );
        await queryRunner.query(`DROP TABLE IF EXISTS "sas"."opname_lines"`);

        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_opname_headers_drift"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_opname_headers_opnamedate"`,
        );
        await queryRunner.query(
        `DROP INDEX IF EXISTS "sas"."IDX_sas_opname_headers_wh_loc_status"`,
        );
        await queryRunner.query(`DROP TABLE IF EXISTS "sas"."opname_headers"`);
    }
}
