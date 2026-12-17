import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSASWarehouseLocator1797234708443 implements MigrationInterface {
    name = 'CreateSASWarehouseLocator1797234708443'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "sas"."warehouses" (
                "id"                        uuid      NOT NULL DEFAULT gen_random_uuid(),
                "idempiere_id"              integer   NOT NULL,
                "organization_id"           uuid      NOT NULL,
                "value"                     varchar   NOT NULL,
                "name"                      varchar   NOT NULL,
                "description"               varchar,
                "phone"                     varchar(50),
                "isactive"                  boolean   NOT NULL DEFAULT true,
                "isintransit"               boolean   NOT NULL DEFAULT false,
                "isdisallownegativeinv"     boolean   NOT NULL DEFAULT false,
                "created_at"                TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at"                TIMESTAMP NOT NULL DEFAULT now(),
                "synced_at"                 TIMESTAMP,
                CONSTRAINT "UQ_sas_warehouses_idempiere_id" UNIQUE ("idempiere_id"),
                CONSTRAINT "UQ_sas_warehouses_value"       UNIQUE ("value"),
                CONSTRAINT "PK_sas_warehouses"             PRIMARY KEY ("id"),
                CONSTRAINT "FK_sas_warehouses_organization" FOREIGN KEY ("organization_id") REFERENCES "sas"."organizations"("id") ON DELETE CASCADE
            )
        `);

        await queryRunner.query(`CREATE INDEX "IDX_sas_warehouses_idempiere_id" ON "sas"."warehouses" ("idempiere_id") `);

        // ── Locators ──────────────────────────────────────────────────────────────
        await queryRunner.query(`
            CREATE TABLE "sas"."locators" (
                "id"            uuid      NOT NULL DEFAULT gen_random_uuid(),
                "idempiere_id"  integer   NOT NULL,
                "warehouse_id"  uuid      NOT NULL,
                "value"         varchar   NOT NULL,
                "aisle"         varchar,
                "bin"           varchar,
                "level"         varchar,
                "priorityno"    integer   NOT NULL DEFAULT 0,
                "isactive"      boolean   NOT NULL DEFAULT true,
                "isdefault"     boolean   NOT NULL DEFAULT false,
                "created_at"    TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at"    TIMESTAMP NOT NULL DEFAULT now(),
                "synced_at"     TIMESTAMP,
                CONSTRAINT "UQ_sas_locators_idempiere_id"   UNIQUE ("idempiere_id"),
                CONSTRAINT "PK_sas_locators"               PRIMARY KEY ("id"),
                CONSTRAINT "FK_sas_locators_warehouse"     FOREIGN KEY ("warehouse_id") REFERENCES "sas"."warehouses"("id") ON DELETE CASCADE
            )
        `);

        await queryRunner.query(`CREATE INDEX "IDX_sas_locators_warehouse_id" ON "sas"."locators" ("warehouse_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_sas_locators_isDefault"   ON "sas"."locators" ("isdefault")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS "sas"."locators"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "sas"."warehouses"`);
    }

}
