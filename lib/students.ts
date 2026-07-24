import { ObjectId } from "mongodb";
import { Gender, Result, Student, generateRemark } from "./database";
import { getDb } from "./mongodb";
import { createStudentPassword, hashPassword, verifyPassword } from "./passwords";

type StudentDocument = Omit<Student, "id"> & {
  _id?: ObjectId;
  normalizedName?: string;
  loginPasswordHash?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type StudentInput = {
  schoolId: string;
  classId: string;
  termId?: string;
  name: string;
  gender: Gender;
  result: Result;
  remarks?: string;
};

const scoreKeys = ["cw", "understanding", "creativity", "teamwork", "assignment"] as const;

const normalizeNameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

const clampScore = (value: unknown) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(20, Math.round(parsed)));
};

export const normalizeResult = (result: Partial<Result> = {}): Result => ({
  cw: clampScore(result.cw),
  understanding: clampScore(result.understanding),
  creativity: clampScore(result.creativity),
  teamwork: clampScore(result.teamwork),
  assignment: clampScore(result.assignment),
});

export const normalizeStudentInput = (payload: Partial<StudentInput>): StudentInput => {
  const gender: Gender = payload.gender === "Male" ? "Male" : "Female";
  const result = normalizeResult(payload.result);
  const name = String(payload.name ?? "").trim();

  const termId = payload.termId ? String(payload.termId) : "";

  if (!payload.schoolId || !payload.classId || !termId || !name) {
    throw new Error("School, class, term, and student name are required.");
  }

  return {
    schoolId: String(payload.schoolId),
    classId: String(payload.classId),
    termId,
    name,
    gender,
    result,
    remarks: payload.remarks?.trim() || generateRemark({ name, gender }, result),
  };
};

const serializeStudent = (student: StudentDocument): Student => ({
  id: student._id?.toString() ?? "",
  schoolId: student.schoolId,
  classId: student.classId,
  termId: student.termId,
  name: student.name,
  gender: student.gender,
  result: normalizeResult(student.result),
  remarks: student.remarks,
});

const serializeStudentWithAuth = (student: StudentDocument) => ({
  ...serializeStudent(student),
  loginPasswordHash: student.loginPasswordHash,
});

const studentsCollection = async () => {
  const db = await getDb();
  const collection = db.collection<StudentDocument>("students");
  await collection.createIndex({ schoolId: 1, classId: 1, termId: 1, normalizedName: 1 });
  await collection.createIndex({ schoolId: 1, classId: 1, termId: 1 });
  return collection;
};

const duplicateQuery = (input: Pick<StudentInput, "schoolId" | "classId" | "termId" | "name">) => ({
  schoolId: input.schoolId,
  classId: input.classId,
  termId: input.termId,
  $or: [
    { normalizedName: normalizeNameKey(input.name) },
    { name: { $regex: `^${input.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
  ],
});

const assertNoDuplicateStudent = async (input: StudentInput, exceptId?: ObjectId) => {
  const collection = await studentsCollection();
  const existing = await collection.findOne({
    ...duplicateQuery(input),
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  });

  if (existing) {
    throw new Error("A student with this name already exists for this school, class, and term.");
  }
};

export async function listStudents(filters: { schoolId?: string; classId?: string; termId?: string }) {
  const collection = await studentsCollection();
  const query: Record<string, unknown> = {};

  if (filters.schoolId) query.schoolId = filters.schoolId;
  if (filters.classId) query.classId = filters.classId;
  if (filters.termId) query.termId = filters.termId;

  const students = await collection.find(query).sort({ name: 1 }).toArray();
  return students.map(serializeStudent);
}

export async function createStudent(payload: Partial<StudentInput>) {
  const input = normalizeStudentInput(payload);
  const collection = await studentsCollection();
  const now = new Date();
  const loginPassword = createStudentPassword(input.name);
  await assertNoDuplicateStudent(input);
  const result = await collection.insertOne({
    ...input,
    normalizedName: normalizeNameKey(input.name),
    loginPasswordHash: hashPassword(loginPassword),
    createdAt: now,
    updatedAt: now,
  });

  return {
    id: result.insertedId.toString(),
    loginPassword,
    ...input,
  };
}

export async function getStudentById(studentId: string) {
  if (!ObjectId.isValid(studentId)) return null;
  const collection = await studentsCollection();
  const student = await collection.findOne({ _id: new ObjectId(studentId) });
  return student ? serializeStudent(student) : null;
}

export async function findStudentForLogin(name: string, password: string) {
  const collection = await studentsCollection();
  const students = await collection
    .find({ name: { $regex: `^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } })
    .toArray();

  const matchedStudent = students.find((student) => verifyPassword(password, student.loginPasswordHash));
  return matchedStudent ? serializeStudentWithAuth(matchedStudent) : null;
}

export async function updateStudent(studentId: string, payload: Partial<StudentInput>) {
  if (!ObjectId.isValid(studentId)) {
    throw new Error("Invalid student id.");
  }

  const input = normalizeStudentInput(payload);
  const collection = await studentsCollection();
  const _id = new ObjectId(studentId);
  const existingStudent = await collection.findOne({ _id });
  if (!existingStudent) {
    throw new Error("Student not found.");
  }
  await assertNoDuplicateStudent(input, _id);
  const loginPassword = existingStudent.loginPasswordHash ? undefined : createStudentPassword(input.name);

  await collection.updateOne(
    { _id },
    {
      $set: {
        ...input,
        normalizedName: normalizeNameKey(input.name),
        ...(loginPassword ? { loginPasswordHash: hashPassword(loginPassword) } : {}),
        updatedAt: new Date(),
      },
    },
  );

  const updatedStudent = await collection.findOne({ _id });
  if (!updatedStudent) {
    throw new Error("Student not found.");
  }

  return {
    ...serializeStudent(updatedStudent),
    ...(loginPassword ? { loginPassword } : {}),
  };
}

export async function resetStudentPassword(studentId: string) {
  if (!ObjectId.isValid(studentId)) {
    throw new Error("Invalid student id.");
  }

  const collection = await studentsCollection();
  const _id = new ObjectId(studentId);
  const student = await collection.findOne({ _id });
  if (!student) {
    throw new Error("Student not found.");
  }

  const loginPassword = createStudentPassword(student.name);
  await collection.updateOne(
    { _id },
    {
      $set: {
        loginPasswordHash: hashPassword(loginPassword),
        updatedAt: new Date(),
      },
    },
  );

  const updatedStudent = await collection.findOne({ _id });
  if (!updatedStudent) {
    throw new Error("Student not found.");
  }

  return {
    student: serializeStudent(updatedStudent),
    loginPassword,
  };
}

export async function listLegacyStudentsWithoutTerm(filters: { schoolId?: string; classId?: string }) {
  const collection = await studentsCollection();
  const query: Record<string, unknown> = {
    $or: [{ termId: { $exists: false } }, { termId: null }, { termId: "" }],
  };

  if (filters.schoolId) query.schoolId = filters.schoolId;
  if (filters.classId) query.classId = filters.classId;

  const students = await collection.find(query).sort({ name: 1 }).toArray();
  return students.map(serializeStudent);
}

export async function assignLegacyStudentsToTerm(filters: { schoolId: string; classId: string; termId: string }) {
  if (!filters.schoolId || !filters.classId || !filters.termId) {
    throw new Error("School, class, and term are required.");
  }

  const collection = await studentsCollection();
  const legacyQuery: Record<string, unknown> = {
    schoolId: filters.schoolId,
    classId: filters.classId,
    $or: [{ termId: { $exists: false } }, { termId: null }, { termId: "" }],
  };

  const legacyStudents = await collection
    .find(legacyQuery)
    .sort({ name: 1, createdAt: 1 })
    .toArray();

  const assigned: Student[] = [];
  const skipped: Student[] = [];

  for (const student of legacyStudents) {
    const input = {
      schoolId: filters.schoolId,
      classId: filters.classId,
      termId: filters.termId,
      name: student.name,
    };
    const duplicate = await collection.findOne({
      ...duplicateQuery(input),
      _id: { $ne: student._id },
    });

    if (duplicate || !student._id) {
      skipped.push(serializeStudent(student));
      continue;
    }

    await collection.updateOne(
      { _id: student._id },
      {
        $set: {
          termId: filters.termId,
          normalizedName: normalizeNameKey(student.name),
          updatedAt: new Date(),
        },
      },
    );
    assigned.push(serializeStudent({ ...student, termId: filters.termId, normalizedName: normalizeNameKey(student.name) }));
  }

  return { assigned, skipped };
}

export const scoreFieldNames = scoreKeys;
