import { ObjectId } from "mongodb";
import { SessionUser } from "./auth-types";
import { getDb } from "./mongodb";

type AuditActor = Pick<SessionUser, "role" | "schoolId" | "studentId" | "name">;

type AuditLogDocument = {
  _id?: ObjectId;
  action: string;
  actor: AuditActor;
  targetType: "student" | "term" | "project" | "schoolPassword";
  targetId?: string;
  targetName?: string;
  details?: Record<string, unknown>;
  createdAt: Date;
};

const auditLogsCollection = async () => {
  const db = await getDb();
  const collection = db.collection<AuditLogDocument>("auditLogs");
  await collection.createIndex({ action: 1, createdAt: -1 });
  await collection.createIndex({ targetType: 1, targetId: 1, createdAt: -1 });
  await collection.createIndex({ "actor.role": 1, "actor.schoolId": 1, createdAt: -1 });
  return collection;
};

export async function writeAuditLog(input: Omit<AuditLogDocument, "_id" | "createdAt">) {
  const collection = await auditLogsCollection();
  await collection.insertOne({
    ...input,
    createdAt: new Date(),
  });
}
