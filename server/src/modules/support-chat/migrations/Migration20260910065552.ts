import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260910065552 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "support_thread" drop constraint if exists "support_thread_visitor_key_unique";`);
    this.addSql(`alter table if exists "support_knowledge_item" drop constraint if exists "support_knowledge_item_source_message_id_unique";`);
    this.addSql(`create table if not exists "support_knowledge_item" ("id" text not null, "question" text not null, "answer" text not null, "topic" text null, "status" text check ("status" in ('draft', 'approved')) not null default 'approved', "thread_id" text null, "source_message_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "support_knowledge_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_support_knowledge_item_deleted_at" ON "support_knowledge_item" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_support_knowledge_item_status" ON "support_knowledge_item" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_support_knowledge_item_source_message_id_unique" ON "support_knowledge_item" ("source_message_id") WHERE source_message_id IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "support_message" ("id" text not null, "thread_id" text not null, "author" text check ("author" in ('visitor', 'seller')) not null, "body" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "support_message_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_support_message_deleted_at" ON "support_message" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_support_message_thread_id_created_at" ON "support_message" ("thread_id", "created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "support_thread" ("id" text not null, "visitor_key" text not null, "customer_id" text null, "email" text null, "name" text null, "subject" text not null, "status" text check ("status" in ('open', 'answered', 'closed')) not null default 'open', "seller_unread" boolean not null default true, "visitor_unread" boolean not null default false, "last_message_at" timestamptz not null, "page_url" text null, "locale" text null, "ip_hash" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "support_thread_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_support_thread_deleted_at" ON "support_thread" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_support_thread_visitor_key_unique" ON "support_thread" ("visitor_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_support_thread_status_last_message_at" ON "support_thread" ("status", "last_message_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_support_thread_customer_id" ON "support_thread" ("customer_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "support_knowledge_item" cascade;`);

    this.addSql(`drop table if exists "support_message" cascade;`);

    this.addSql(`drop table if exists "support_thread" cascade;`);
  }

}
