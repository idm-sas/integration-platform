import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUniqueIndexSasOpnameHeadersDocumentno1797740013497 implements MigrationInterface {
    name = 'AddUniqueIndexSasOpnameHeadersDocumentno1797740013497'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS "uq_sas_opname_headers_documentno" ON "sas"."opname_headers" ("documentno") WHERE "documentno" IS NOT NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "sas"."uq_sas_opname_headers_documentno"`);
    }

}
