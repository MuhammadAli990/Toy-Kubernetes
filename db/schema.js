import { pgTable, uuid, text,timestamp, pgEnum, json } from "drizzle-orm/pg-core";

export const jobState = pgEnum("job_state_enum", ["submitted", "runable", "running", "completed", "failed"]);

export const jobsTable = pgTable("jobs", {
    id: uuid().primaryKey().defaultRandom(),
    image: text().notNull(),
    cmd: json(),
    env: json(),
    containerId: text(),
    state: jobState().default('submitted').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').$onUpdate(()=>new Date()),
});