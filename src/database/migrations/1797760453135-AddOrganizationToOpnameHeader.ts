import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOrganizationToOpnameHeader1797760453135 implements MigrationInterface {
    name = 'AddOrganizationToOpnameHeader1797760453135'

    public async up(queryRunner: QueryRunner): Promise<void> {
         await queryRunner.query(`
            ALTER TABLE "sas"."opname_headers" ADD COLUMN "organization_id" uuid NOT NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "sas"."opname_headers"
            ADD CONSTRAINT "FK_opname_headers_organization_id"
            FOREIGN KEY ("organization_id")
            REFERENCES "sas"."organizations" ("id")
            ON DELETE RESTRICT
            ON UPDATE NO ACTION
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_opname_headers_organization_id"
            ON "sas"."opname_headers" ("organization_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX IF EXISTS "sas"."IDX_opname_headers_organization_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "sas"."opname_headers"
            DROP CONSTRAINT IF EXISTS "FK_opname_headers_organization_id"
        `);

        await queryRunner.query(`
            ALTER TABLE "sas"."opname_headers"
            DROP COLUMN IF EXISTS "organization_id"
        `);
    }

}
