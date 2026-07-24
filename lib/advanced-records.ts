import { ObjectId } from "mongodb";
import { Gender, Result } from "./database";
import { getDb } from "./mongodb";
import { normalizeResult } from "./students";

type LegacyStudentDocument = {
  _id?: ObjectId;
  schoolId: string;
  classId: string;
  termId?: string;
  name: string;
  gender: Gender;
  result?: Partial<Result>;
  remarks?: string;
  loginPasswordHash?: string;
  createdAt?: Date;
  updatedAt?: Date;
};

type TermDocument = {
  _id?: ObjectId;
  schoolId: string;
  classId: string;
  name: string;
  session: string;
};

export type StudentProfileDocument = {
  _id?: ObjectId;
  profileKey: string;
  name: string;
  normalizedName: string;
  gender: Gender;
  loginPasswordHash?: string;
  legacyStudentIds: string[];
  createdAt: Date;
  updatedAt: Date;
};

export type EnrollmentDocument = {
  _id?: ObjectId;
  enrollmentKey: string;
  studentProfileId: ObjectId;
  schoolId: string;
  classId: string;
  session: string;
  status: "active" | "left";
  legacyStudentIds: string[];
  createdAt: Date;
  updatedAt: Date;
};

export type TermResultDocument = {
  _id?: ObjectId;
  resultKey: string;
  studentProfileId: ObjectId;
  enrollmentId: ObjectId;
  termId: string;
  schoolId: string;
  classId: string;
  session: string;
  scores: Result;
  remarks?: string;
  legacyStudentId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type AdvancedMigrationSummary = {
  sourceStudents: number;
  migratedProfiles: number;
  migratedEnrollments: number;
  migratedResults: number;
  skippedWithoutTerm: number;
  skippedMissingTerm: number;
};

const normalizeNameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

const profileKeyFor = (student: Pick<LegacyStudentDocument, "schoolId" | "name" | "gender">) =>
  `${student.schoolId}:${student.gender}:${normalizeNameKey(student.name)}`;

const enrollmentKeyFor = (studentProfileId: ObjectId, schoolId: string, classId: string, session: string) =>
  `${studentProfileId.toString()}:${schoolId}:${classId}:${session}`;

const resultKeyFor = (studentProfileId: ObjectId, termId: string) =>
  `${studentProfileId.toString()}:${termId}`;

let advancedIndexesPromise: Promise<void> | null = null;

export async function ensureAdvancedIndexes() {
  advancedIndexesPromise ??= (async () => {
    const db = await getDb();
    await Promise.all([
      db.collection<StudentProfileDocument>("studentProfiles").createIndex({ profileKey: 1 }, { unique: true }),
      db.collection<StudentProfileDocument>("studentProfiles").createIndex({ normalizedName: 1 }),
      db.collection<EnrollmentDocument>("enrollments").createIndex({ enrollmentKey: 1 }, { unique: true }),
      db.collection<EnrollmentDocument>("enrollments").createIndex({ schoolId: 1, classId: 1, session: 1 }),
      db.collection<TermResultDocument>("results").createIndex({ resultKey: 1 }, { unique: true }),
      db.collection<TermResultDocument>("results").createIndex({ termId: 1, enrollmentId: 1 }),
      db.collection<TermResultDocument>("results").createIndex({ schoolId: 1, classId: 1, session: 1 }),
    ]);
  })();

  await advancedIndexesPromise;
}

export async function getAdvancedMigrationStatus(): Promise<AdvancedMigrationSummary> {
  await ensureAdvancedIndexes();
  const db = await getDb();
  const [sourceStudents, migratedProfiles, migratedEnrollments, migratedResults] = await Promise.all([
    db.collection<LegacyStudentDocument>("students").countDocuments({}),
    db.collection<StudentProfileDocument>("studentProfiles").countDocuments({}),
    db.collection<EnrollmentDocument>("enrollments").countDocuments({}),
    db.collection<TermResultDocument>("results").countDocuments({}),
  ]);

  const missingTermQuery: Record<string, unknown> = {
    $or: [{ termId: { $exists: false } }, { termId: null }, { termId: "" }],
  };
  const skippedWithoutTerm = await db.collection<LegacyStudentDocument>("students").countDocuments(missingTermQuery);

  return {
    sourceStudents,
    migratedProfiles,
    migratedEnrollments,
    migratedResults,
    skippedWithoutTerm,
    skippedMissingTerm: 0,
  };
}

export async function migrateLegacyStudentsToAdvancedRecords(): Promise<AdvancedMigrationSummary> {
  await ensureAdvancedIndexes();
  const db = await getDb();
  const legacyStudents = await db.collection<LegacyStudentDocument>("students").find({}).sort({ name: 1 }).toArray();
  const terms = await db.collection<TermDocument>("terms").find({}).toArray();
  const termsById = new Map(terms.map((term) => [term._id?.toString() ?? "", term]));
  const now = new Date();
  const summary: AdvancedMigrationSummary = {
    sourceStudents: legacyStudents.length,
    migratedProfiles: 0,
    migratedEnrollments: 0,
    migratedResults: 0,
    skippedWithoutTerm: 0,
    skippedMissingTerm: 0,
  };

  const profileCollection = db.collection<StudentProfileDocument>("studentProfiles");
  const enrollmentCollection = db.collection<EnrollmentDocument>("enrollments");
  const resultCollection = db.collection<TermResultDocument>("results");

  for (const legacyStudent of legacyStudents) {
    const legacyStudentId = legacyStudent._id?.toString();
    if (!legacyStudentId) continue;

    const profileKey = profileKeyFor(legacyStudent);
    await profileCollection.updateOne(
      { profileKey },
      {
        $setOnInsert: {
          profileKey,
          name: legacyStudent.name,
          normalizedName: normalizeNameKey(legacyStudent.name),
          gender: legacyStudent.gender,
          loginPasswordHash: legacyStudent.loginPasswordHash,
          createdAt: legacyStudent.createdAt ?? now,
        },
        $set: {
          updatedAt: now,
        },
        $addToSet: {
          legacyStudentIds: legacyStudentId,
        },
      },
      { upsert: true },
    );

    const profile = await profileCollection.findOne({ profileKey });
    if (!profile?._id) continue;

    if (!legacyStudent.termId) {
      summary.skippedWithoutTerm += 1;
      continue;
    }

    const term = termsById.get(legacyStudent.termId);
    if (!term) {
      summary.skippedMissingTerm += 1;
      continue;
    }

    const enrollmentKey = enrollmentKeyFor(profile._id, legacyStudent.schoolId, legacyStudent.classId, term.session);
    await enrollmentCollection.updateOne(
      { enrollmentKey },
      {
        $setOnInsert: {
          enrollmentKey,
          studentProfileId: profile._id,
          schoolId: legacyStudent.schoolId,
          classId: legacyStudent.classId,
          session: term.session,
          status: "active",
          createdAt: legacyStudent.createdAt ?? now,
        },
        $set: {
          updatedAt: now,
        },
        $addToSet: {
          legacyStudentIds: legacyStudentId,
        },
      },
      { upsert: true },
    );

    const enrollment = await enrollmentCollection.findOne({ enrollmentKey });
    if (!enrollment?._id) continue;

    const resultKey = resultKeyFor(profile._id, legacyStudent.termId);
    await resultCollection.updateOne(
      { resultKey },
      {
        $setOnInsert: {
          resultKey,
          studentProfileId: profile._id,
          enrollmentId: enrollment._id,
          termId: legacyStudent.termId,
          schoolId: legacyStudent.schoolId,
          classId: legacyStudent.classId,
          session: term.session,
          createdAt: legacyStudent.createdAt ?? now,
        },
        $set: {
          scores: normalizeResult(legacyStudent.result),
          remarks: legacyStudent.remarks,
          legacyStudentId,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
  }

  const finalStatus = await getAdvancedMigrationStatus();
  return {
    ...summary,
    migratedProfiles: finalStatus.migratedProfiles,
    migratedEnrollments: finalStatus.migratedEnrollments,
    migratedResults: finalStatus.migratedResults,
  };
}
