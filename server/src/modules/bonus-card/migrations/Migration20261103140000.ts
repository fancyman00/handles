import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261103140000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "bonus_code" add column if not exists "percent" integer null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "bonus_code" drop column if exists "percent";`);
  }

}
