import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSasProductsAndCategories1797477598569 implements MigrationInterface {
    name = 'CreateSasProductsAndCategories1797477598569'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "sas"."product_categories" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "idempiere_id" bigint NOT NULL,
                "value" character varying NOT NULL,
                "name" character varying NOT NULL,
                "description" character varying,
                "isactive" boolean NOT NULL DEFAULT true,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "synced_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "UQ_sas_product_categories_idempiere_id" UNIQUE ("idempiere_id"),
                CONSTRAINT "UQ_sas_product_categories_value" UNIQUE ("value"),
                CONSTRAINT "PK_sas_product_categories" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_sas_product_categories_name"
                ON "sas"."product_categories" ("name")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_sas_product_categories_isactive"
                ON "sas"."product_categories" ("isactive")
        `);

        await queryRunner.query(`
            CREATE TABLE "sas"."products" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "idempiere_id" bigint NOT NULL,
                "value" character varying NOT NULL,
                "name" character varying NOT NULL,
                "description" character varying,
                "product_categories_id" uuid NOT NULL,
                "sku" character varying,
                "isactive" boolean NOT NULL DEFAULT true,
                "discontinued" boolean NOT NULL DEFAULT false,
                "isflushout" boolean NOT NULL DEFAULT false,
                "isbom" boolean NOT NULL DEFAULT false,
                "isverified" boolean NOT NULL DEFAULT false,
                "group1" character varying,
                "group2" character varying,
                "group3" character varying,
                "group4" character varying,
                "group5" character varying,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "synced_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "UQ_sas_products_idempiere_id" UNIQUE ("idempiere_id"),
                CONSTRAINT "UQ_sas_products_value" UNIQUE ("value"),
                CONSTRAINT "PK_sas_products" PRIMARY KEY ("id"),
                CONSTRAINT "FK_sas_products_category" FOREIGN KEY ("product_categories_id")
                REFERENCES "sas"."product_categories"("id") ON DELETE RESTRICT
            )
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_sas_products_product_categories_id"
                ON "sas"."products" ("product_categories_id")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_sas_products_name"
                ON "sas"."products" ("name")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_sas_products_sku"
                ON "sas"."products" ("sku")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_sas_products_isactive"
                ON "sas"."products" ("isactive")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_sas_products_groups"
                ON "sas"."products" ("group1", "group2", "group3", "group4", "group5")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_products_groups"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_products_isactive"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_products_sku"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_products_name"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_products_product_categories_id"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "sas"."products"`);

        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_product_categories_isactive"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_product_categories_parent_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."IDX_sas_product_categories_name"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "sas"."product_categories"`);
    }
}
