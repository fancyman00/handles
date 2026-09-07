import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260907113239 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "customer_sign_in_method" drop constraint if exists "customer_sign_in_method_provider_provider_user_id_unique";`);
    this.addSql(`create table if not exists "customer_sign_in_method" ("id" text not null, "customer_id" text not null, "provider" text check ("provider" in ('yandex', 'vk')) not null, "provider_user_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "customer_sign_in_method_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_sign_in_method_customer_id" ON "customer_sign_in_method" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_sign_in_method_deleted_at" ON "customer_sign_in_method" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_customer_sign_in_method_provider_provider_user_id_unique" ON "customer_sign_in_method" ("provider", "provider_user_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "customer_sign_in_method" cascade;`);
  }

}
