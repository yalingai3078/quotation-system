import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const quotes = sqliteTable("quotes", {
  id: text("id").primaryKey(), owner: text("owner").notNull(), number: text("number").notNull(),
  data: text("data").notNull(), revision: integer("revision").notNull().default(1), updatedAt: integer("updated_at").notNull(),
}, (t) => [uniqueIndex("quotes_owner_number").on(t.owner, t.number), index("quotes_owner_updated").on(t.owner, t.updatedAt)]);
export const profiles = sqliteTable("profiles", {
  owner: text("owner").primaryKey(), data: text("data").notNull(), revision: integer("revision").notNull().default(1),
});
