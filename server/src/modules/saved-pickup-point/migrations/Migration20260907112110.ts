import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260907112110 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "saved_pickup_point" ("id" text not null, "customer_id" text not null, "carrier" text check ("carrier" in ('ozon', 'yandex', 'wb')) not null, "external_id" text null, "name" text not null, "address" text not null, "city" text not null, "postal_code" text null, "latitude" real null, "longitude" real null, "last_used_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "saved_pickup_point_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_saved_pickup_point_deleted_at" ON "saved_pickup_point" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_saved_pickup_point_customer_id_carrier" ON "saved_pickup_point" ("customer_id", "carrier") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "saved_pickup_point" cascade;`);
  }

}
