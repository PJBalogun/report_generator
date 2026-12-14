import { ObjectId } from "mongodb";
import { Term } from "./database";
import { getDb } from "./mongodb";
import { termNameOptions } from "./term-options";

type TermDocument = Omit<Term, "id"> & {
  _id?: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type TermInput = {
  schoolId: string;
  classId: string;
  name: string;
  session: string;
  projectIds: string[];
};

const termsCollection = async () => {
  const db = await getDb();
  const collection = db.collection<TermDocument>("terms");
  await collection.createIndex({ schoolId: 1, classId: 1, name: 1, session: 1 });
  return collection;
};

const serializeTerm = (term: TermDocument): Term => ({
  id: term._id?.toString() ?? "",
  schoolId: term.schoolId,
  classId: term.classId,
  name: term.name,
  session: term.session,
  projectIds: term.projectIds ?? [],
});

const normalizeTermInput = (payload: Partial<TermInput>): TermInput => {
  const schoolId = String(payload.schoolId ?? "");
  const classId = String(payload.classId ?? "");
  const name = String(payload.name ?? "").trim();
  const session = String(payload.session ?? "").trim();
  const projectIds = Array.isArray(payload.projectIds)
    ? payload.projectIds.map((projectId) => String(projectId)).filter(Boolean)
    : [];

  if (!schoolId || !classId || !name || !session) {
    throw new Error("School, class, term name, and session are required.");
  }

  if (!termNameOptions.includes(name as (typeof termNameOptions)[number])) {
    throw new Error("Term name must be First Term, Second Term, or Third Term.");
  }

  return { schoolId, classId, name, session, projectIds };
};

export async function listTerms(filters: { schoolId?: string; classId?: string }) {
  const collection = await termsCollection();
  const query: Record<string, string> = {};

  if (filters.schoolId) query.schoolId = filters.schoolId;
  if (filters.classId) query.classId = filters.classId;

  const termOrder = (name: string) => {
    const normalized = name.toLowerCase();
    if (normalized.includes("third")) return 3;
    if (normalized.includes("second")) return 2;
    if (normalized.includes("first")) return 1;
    return 0;
  };

  const terms = await collection.find(query).sort({ session: -1, createdAt: -1 }).toArray();
  return terms
    .map(serializeTerm)
    .sort((a, b) => b.session.localeCompare(a.session) || termOrder(b.name) - termOrder(a.name));
}

export async function createTerm(payload: Partial<TermInput>) {
  const input = normalizeTermInput(payload);
  const collection = await termsCollection();
  const now = new Date();
  const result = await collection.insertOne({
    ...input,
    createdAt: now,
    updatedAt: now,
  });

  return { id: result.insertedId.toString(), ...input };
}

export async function updateTerm(termId: string, payload: Partial<TermInput>) {
  if (!ObjectId.isValid(termId)) throw new Error("Invalid term id.");
  const input = normalizeTermInput(payload);
  const collection = await termsCollection();
  const _id = new ObjectId(termId);
  const existing = await collection.findOne({ _id });
  if (!existing) throw new Error("Term not found.");
  const changingRecordScope = existing.schoolId !== input.schoolId || existing.classId !== input.classId || existing.session !== input.session;
  if (changingRecordScope) {
    const db = await getDb();
    const [resultCount, legacyCount] = await Promise.all([
      db.collection("results").countDocuments({ termId }),
      db.collection("students").countDocuments({ termId }),
    ]);
    if (resultCount || legacyCount) {
      throw new Error("School, class, or session cannot be changed while student records are linked to this term.");
    }
  }
  const result = await collection.updateOne({ _id }, { $set: { ...input, updatedAt: new Date() } });
  if (!result.matchedCount) throw new Error("Term not found.");
  return { id: termId, ...input };
}

export async function deleteTerm(termId: string) {
  if (!ObjectId.isValid(termId)) throw new Error("Invalid term id.");
  const db = await getDb();
  const collection = await termsCollection();
  const term = await collection.findOne({ _id: new ObjectId(termId) });
  if (!term) throw new Error("Term not found.");

  const [resultCount, legacyCount] = await Promise.all([
    db.collection("results").countDocuments({ termId }),
    db.collection("students").countDocuments({ termId }),
  ]);
  if (resultCount || legacyCount) {
    throw new Error(`Cannot delete this term while it has ${resultCount + legacyCount} linked student record(s).`);
  }

  await collection.deleteOne({ _id: term._id });
  return serializeTerm(term);
}
