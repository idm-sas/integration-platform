import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSASPlatform1796780609012 implements MigrationInterface {
  name = 'CreateSASPlatform1796780609012';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS "sas"`);

    await queryRunner.query(`
      CREATE TABLE "sas"."user_account" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "idempiere_id" BIGINT NOT NULL,
        "username" VARCHAR(100) NOT NULL,
        "full_name" VARCHAR(255) NOT NULL,
        "email" VARCHAR(255),
        "phone" VARCHAR(50),
        "isactive" BOOLEAN NOT NULL DEFAULT TRUE,
        "date_last_login" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "pk_sas_user_account" PRIMARY KEY ("id"),
        CONSTRAINT "uq_sas_user_account_idempiere_id" UNIQUE ("idempiere_id"),
        CONSTRAINT "uq_sas_user_account_username" UNIQUE ("username")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."user_context" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL,
        "idempiere_client_id" BIGINT NOT NULL,
        "idempiere_org_id" BIGINT NOT NULL,
        "idempiere_role_id" BIGINT NOT NULL,
        "idempiere_warehouse_id" BIGINT,
        "isdefault" BOOLEAN NOT NULL DEFAULT FALSE,
        "isactive" BOOLEAN NOT NULL DEFAULT TRUE,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "pk_sas_user_context" PRIMARY KEY ("id"),
        CONSTRAINT "fk_sas_user_context_user" FOREIGN KEY ("user_id") REFERENCES "sas"."user_account" ("id") ON DELETE CASCADE,
        CONSTRAINT "uq_sas_user_context_scope" UNIQUE NULLS NOT DISTINCT ("user_id", "idempiere_client_id", "idempiere_org_id", "idempiere_role_id","idempiere_warehouse_id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_sas_user_context_default"
      ON "sas"."user_context" ("user_id")
      WHERE "isdefault" = TRUE
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."application" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "code" VARCHAR(100) NOT NULL,
        "name" VARCHAR(150) NOT NULL,
        "description" TEXT,
        "base_path" VARCHAR(255),
        "isactive" BOOLEAN NOT NULL DEFAULT TRUE,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "pk_sas_application" PRIMARY KEY ("id"),
        CONSTRAINT "uq_sas_application_code" UNIQUE ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."application_role" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "application_id" UUID,
        "code" VARCHAR(100) NOT NULL,
        "name" VARCHAR(150) NOT NULL,
        "description" TEXT,
        "issystem" BOOLEAN NOT NULL DEFAULT FALSE,
        "isactive" BOOLEAN NOT NULL DEFAULT TRUE,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "pk_sas_application_role" PRIMARY KEY ("id"),
        CONSTRAINT "uq_sas_application_role_application_code" UNIQUE NULLS NOT DISTINCT ("application_id", "code"),
        CONSTRAINT "fk_sas_application_role_application" FOREIGN KEY ("application_id") REFERENCES "sas"."application" ("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."application_permission" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "application_id" UUID,
        "code" VARCHAR(150) NOT NULL,
        "name" VARCHAR(150) NOT NULL,
        "description" TEXT,
        "module" VARCHAR(100),
        "isactive" BOOLEAN NOT NULL DEFAULT TRUE,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "pk_sas_application_permission" PRIMARY KEY ("id"),
        CONSTRAINT "uq_sas_application_permission_application_code" UNIQUE NULLS NOT DISTINCT ("application_id", "code"),
        CONSTRAINT "fk_sas_application_permission_application" FOREIGN KEY ("application_id") REFERENCES "sas"."application" ("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."user_application_role" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL,
        "role_id" UUID NOT NULL,
        "client_id" BIGINT,
        "org_id" BIGINT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_sas_user_application_role" PRIMARY KEY ("id"),
        CONSTRAINT "fk_sas_user_application_role_user"
          FOREIGN KEY ("user_id")
          REFERENCES "sas"."user_account" ("id")
          ON DELETE CASCADE,
        CONSTRAINT "fk_sas_user_application_role_role"
          FOREIGN KEY ("role_id")
          REFERENCES "sas"."application_role" ("id")
          ON DELETE RESTRICT,
        CONSTRAINT "uq_sas_user_application_role_scope"
          UNIQUE NULLS NOT DISTINCT ("user_id", "role_id", "client_id", "org_id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."role_permission" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "role_id" UUID NOT NULL,
        "permission_id" UUID NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_sas_role_permission" PRIMARY KEY ("id"),
        CONSTRAINT "fk_sas_role_permission_role"
          FOREIGN KEY ("role_id")
          REFERENCES "sas"."application_role" ("id")
          ON DELETE CASCADE,
        CONSTRAINT "fk_sas_role_permission_permission"
          FOREIGN KEY ("permission_id")
          REFERENCES "sas"."application_permission" ("id")
          ON DELETE CASCADE,
        CONSTRAINT "uq_sas_role_permission"
          UNIQUE ("role_id", "permission_id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."user_session" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL,
        "context_id" UUID,
        "refresh_token_hash" VARCHAR(255) NOT NULL,
        "device_name" VARCHAR(255),
        "device_type" VARCHAR(50),
        "ipaddress" INET,
        "user_agent" TEXT,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "revoked_at" TIMESTAMPTZ,
        "last_used_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_sas_user_session" PRIMARY KEY ("id"),
        CONSTRAINT "uq_sas_user_session_refresh_token_hash"
          UNIQUE ("refresh_token_hash"),
        CONSTRAINT "fk_sas_user_session_user"
          FOREIGN KEY ("user_id")
          REFERENCES "sas"."user_account" ("id")
          ON DELETE CASCADE,
        CONSTRAINT "fk_sas_user_session_context"
          FOREIGN KEY ("context_id")
          REFERENCES "sas"."user_context" ("id")
          ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."login_history" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id" UUID,
        "username" VARCHAR(100) NOT NULL,
        "status" VARCHAR(20) NOT NULL,
        "failure_reason" TEXT,
        "ipaddress" INET,
        "user_agent" TEXT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_sas_login_history" PRIMARY KEY ("id"),
        CONSTRAINT "fk_sas_login_history_user"
          FOREIGN KEY ("user_id")
          REFERENCES "sas"."user_account" ("id")
          ON DELETE SET NULL,
        CONSTRAINT "chk_sas_login_history_status"
          CHECK ("status" IN ('SUCCESS', 'FAILED'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."user_preference" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL,
        "preferences" JSONB NOT NULL DEFAULT '{}'::JSONB,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_sas_user_preference" PRIMARY KEY ("id"),
        CONSTRAINT "uq_sas_user_preference_user" UNIQUE ("user_id"),
        CONSTRAINT "fk_sas_user_preference_user"
          FOREIGN KEY ("user_id")
          REFERENCES "sas"."user_account" ("id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sas"."audit_log" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id" UUID,
        "session_id" UUID,
        "module" VARCHAR(100) NOT NULL,
        "action" VARCHAR(100) NOT NULL,
        "entity_type" VARCHAR(150),
        "entity_id" VARCHAR(150),
        "old_values" JSONB,
        "new_values" JSONB,
        "ipaddress" INET,
        "user_agent" TEXT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT "pk_sas_audit_log" PRIMARY KEY ("id"),
        CONSTRAINT "fk_sas_audit_log_user"
          FOREIGN KEY ("user_id")
          REFERENCES "sas"."user_account" ("id")
          ON DELETE SET NULL,
        CONSTRAINT "fk_sas_audit_log_session"
          FOREIGN KEY ("session_id")
          REFERENCES "sas"."user_session" ("id")
          ON DELETE SET NULL
      )
    `);

    // Indexes
    await queryRunner.query(`
      CREATE INDEX "idx_sas_user_account_isactive"
      ON "sas"."user_account" ("isactive")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_user_context_user_id"
      ON "sas"."user_context" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_user_context_erp_scope"
      ON "sas"."user_context" (
        "idempiere_client_id",
        "idempiere_org_id",
        "idempiere_role_id"
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_user_session_user_id"
      ON "sas"."user_session" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_user_session_expires_at"
      ON "sas"."user_session" ("expires_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_login_history_created_at"
      ON "sas"."login_history" ("created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_login_history_username_created_at"
      ON "sas"."login_history" ("username", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_audit_log_created_at"
      ON "sas"."audit_log" ("created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_audit_log_user_created_at"
      ON "sas"."audit_log" ("user_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_audit_log_entity"
      ON "sas"."audit_log" ("entity_type", "entity_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_user_application_role_user_id"
      ON "sas"."user_application_role" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sas_role_permission_role_id"
      ON "sas"."role_permission" ("role_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."audit_log"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."user_preference"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."login_history"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."user_session"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."role_permission"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."user_application_role"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."application_permission"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."application_role"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."application"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."user_context"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sas"."user_account"`);
    await queryRunner.query(`DROP SCHEMA IF EXISTS "sas"`);
  }
}
