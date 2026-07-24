import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";

type StudentCredentialDocument = {
  _id?: ObjectId;
  profileId?: string;
  resultId?: string;
  schoolId?: string;
  classId?: string;
  termId?: string;
  name: string;
  password: string;
  reason: "created" | "reset";
  createdByRole?: string;
  createdByName?: string;
  createdAt: Date;
};

export type StudentCredentialInput = Omit<StudentCredentialDocument, "_id" | "createdAt">;

const credentialsCollection = async () => {
  const db = await getDb();
  const collection = db.collection<StudentCredentialDocument>("studentCredentials");
  await collection.createIndex({ createdAt: -1 });
  await collection.createIndex({ profileId: 1, createdAt: -1 });
  await collection.createIndex({ schoolId: 1, classId: 1, termId: 1, createdAt: -1 });
  return collection;
};

export async function saveStudentCredential(input: StudentCredentialInput) {
  if (!input.name || !input.password) return;

  const collection = await credentialsCollection();
  await collection.insertOne({
    ...input,
    createdAt: new Date(),
  });
}

export async function listStudentCredentials(filters: { schoolId?: string; classId?: string; termId?: string }) {
  const collection = await credentialsCollection();
  const query: Record<string, string> = {};

  if (filters.schoolId) query.schoolId = filters.schoolId;
  if (filters.classId) query.classId = filters.classId;
  if (filters.termId) query.termId = filters.termId;

  return collection.find(query).sort({ createdAt: -1 }).toArray();
}

const csvCell = (value: unknown) => {
  const text = value instanceof Date ? value.toISOString() : String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
};

export async function studentCredentialsCsv(filters: { schoolId?: string; classId?: string; termId?: string }) {
  const credentials = await listStudentCredentials(filters);
  const headers = [
    "name",
    "password",
    "schoolId",
    "classId",
    "termId",
    "profileId",
    "resultId",
    "reason",
    "createdAt",
  ];
  const rows = credentials.map((credential) =>
    [
      credential.name,
      credential.password,
      credential.schoolId,
      credential.classId,
      credential.termId,
      credential.profileId,
      credential.resultId,
      credential.reason,
      credential.createdAt,
    ].map(csvCell).join(","),
  );

  return [headers.join(","), ...rows].join("\n");
}
