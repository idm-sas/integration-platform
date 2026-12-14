import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSASOrganization1797220189145 implements MigrationInterface {
    name = 'CreateSASOrganization1797220189145'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "sas"."organizations" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "idempiere_id" integer NOT NULL,
                "code" character varying NOT NULL,
                "name" character varying NOT NULL,
                "description" character varying,
                "isactive" boolean NOT NULL DEFAULT true,
                "issummary" boolean NOT NULL DEFAULT false,
                "isorgtrxdim" boolean NOT NULL DEFAULT false,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "synced_at" TIMESTAMP,
                CONSTRAINT "UQ_sas_organizations_idempiereId" UNIQUE ("idempiere_id"),
                CONSTRAINT "UQ_sas_organizations_code" UNIQUE ("code"),
                CONSTRAINT "PK_sas_organizations" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`CREATE INDEX "IDX_sas_organizations_idempiere_id" ON "sas"."organizations" ("idempiere_id") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "sas"."IDX_sas_organizations_idempiere_id"`);
        await queryRunner.query(`DROP TABLE "sas"."organizations"`);
    }

}
