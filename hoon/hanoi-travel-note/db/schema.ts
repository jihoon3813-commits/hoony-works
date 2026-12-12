import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const trips = sqliteTable("trips", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull(),
  plan: text("plan").notNull(),
});
export const uploads = sqliteTable("uploads", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  event: text("event").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  size: integer("size").notNull(),
  created: integer("created").notNull(),
});
