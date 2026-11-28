import {
  integer,
  pgTable,
  real,
  serial,
  smallint,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

/** Un sujet appris = une « carte » FSRS. */
export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    sourceUrl: text("source_url"),
    tags: text("tags").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),

    // Dernière question de rappel actif écrite par Claude (mail quotidien).
    lastPrompt: text("last_prompt"),
    lastPromptAt: timestamp("last_prompt_at", { withTimezone: true }),

    // État FSRS
    due: timestamp("due", { withTimezone: true }).notNull(),
    stability: real("stability").notNull().default(0),
    difficulty: real("difficulty").notNull().default(0),
    elapsedDays: integer("elapsed_days").notNull().default(0),
    scheduledDays: integer("scheduled_days").notNull().default(0),
    learningSteps: integer("learning_steps").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    state: smallint("state").notNull().default(0),
    lastReview: timestamp("last_review", { withTimezone: true }),
  },
  (t) => [index("topics_due_idx").on(t.due)],
);

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    rating: smallint("rating").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
    scheduledDays: integer("scheduled_days").notNull(),
    nextDue: timestamp("next_due", { withTimezone: true }).notNull(),
    via: text("via").notNull().default("app"), // "app" | "email"
  },
  (t) => [index("reviews_topic_idx").on(t.topicId)],
);

export type Topic = typeof topics.$inferSelect;
export type Review = typeof reviews.$inferSelect;
