import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261103120000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "bonus_code" ("id" text not null, "code" text not null, "batch" text not null, "status" text check ("status" in ('new', 'chosen', 'used')) not null default 'new', "bonus" text check ("bonus" in ('discount5', 'privilege3', 'free_delivery')) null, "cart_id" text null, "customer_id" text null, "order_id" text null, "used_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "bonus_code_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_bonus_code_code_unique" ON "bonus_code" ("code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bonus_code_deleted_at" ON "bonus_code" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bonus_code_batch" ON "bonus_code" ("batch") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bonus_code_cart_id" ON "bonus_code" ("cart_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "bonus_code" cascade;`);
  }

}
