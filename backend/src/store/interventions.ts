import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Intervention, InterventionStatus } from "@tanymtor/shared";
import { db, pool } from "../db/client";
import { interventions } from "../db/schema";

type Row = typeof interventions.$inferSelect;

function toDomain(row: Row): Intervention {
  return {
    id: row.id,
    assessmentType: row.assessmentType,
    signalId: row.signalId,
    studentId: row.studentId,
    subjectId: row.subjectId,
    teacherId: row.teacherId,
    presumedCause: row.presumedCause,
    action: row.action,
    baseline: row.baseline,
    dropLevel: row.dropLevel,
    startedAt: row.startedAt.toISOString(),
    reviewAfterWeeks: row.reviewAfterWeeks,
    status: row.status as InterventionStatus,
    closedAt: row.closedAt?.toISOString(),
    completionNote: row.completionNote ?? undefined,
    finalReview: row.finalReview ?? undefined,
  };
}

export const interventionStore = {
  async list(): Promise<Intervention[]> {
    const rows = await db
      .select()
      .from(interventions)
      .orderBy(asc(interventions.startedAt));
    return rows.map(toDomain);
  },

  async get(id: string): Promise<Intervention | undefined> {
    const [row] = await db
      .select()
      .from(interventions)
      .where(eq(interventions.id, id))
      .limit(1);
    return row ? toDomain(row) : undefined;
  },

  async findBySignal(signalId: string): Promise<Intervention | undefined> {
    const [row] = await db
      .select()
      .from(interventions)
      .where(eq(interventions.signalId, signalId))
      .limit(1);
    return row ? toDomain(row) : undefined;
  },

  async add(intervention: Intervention): Promise<Intervention> {
    return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${JSON.stringify([intervention.teacherId, intervention.studentId, intervention.subjectId, intervention.assessmentType ?? "FO"])}))`);
    const [active] = await tx.select().from(interventions).where(and(
      eq(interventions.teacherId, intervention.teacherId), eq(interventions.studentId, intervention.studentId),
      eq(interventions.subjectId, intervention.subjectId), eq(interventions.assessmentType, intervention.assessmentType ?? "FO"),
      inArray(interventions.status, ["active", "under_review"])));
    if (active) throw Object.assign(new Error("По этому ученику, предмету и типу оценивания уже есть решение в работе"), { status: 409 });
    const [row] = await tx
      .insert(interventions)
      .values({
        ...intervention,
        startedAt: new Date(intervention.startedAt),
        closedAt: intervention.closedAt ? new Date(intervention.closedAt) : undefined,
      })
      .returning();
    return toDomain(row);
    });
  },

  async close(id: string, input: Pick<Intervention, "status" | "closedAt" | "completionNote" | "finalReview">): Promise<Intervention | undefined> {
    const [row] = await db.update(interventions).set({ ...input, closedAt: input.closedAt ? new Date(input.closedAt) : undefined })
      .where(and(eq(interventions.id, id), inArray(interventions.status, ["active", "under_review"]))).returning();
    return row ? toDomain(row) : undefined;
  },

  async nextId(): Promise<string> {
    const result = await pool.query<{ value: string }>(
      "SELECT nextval('interventions_id_seq') AS value"
    );
    return `int-${result.rows[0].value}`;
  },
};
