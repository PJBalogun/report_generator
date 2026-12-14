import { ObjectId } from "mongodb";
import { Gender, Result, Student, generateRemark } from "./database";
import { getDb } from "./mongodb";
import { createStudentPassword, hashPassword, verifyPassword } from "./passwords";
import {
  EnrollmentDocument,
  StudentProfileDocument,
  TermResultDocument,
  ensureAdvancedIndexes,
} from "./advanced-records";
import { normalizeResult } from "./students";

type TermDocument = {
  _id?: ObjectId;
  schoolId: string;
  classId: string;
  name: string;
  session: string;
};

export type AdvancedStudent = Student & {
  profileId: string;
  enrollmentId: string;
  resultId: string;
  loginPassword?: string;
};

export type AdvancedStudentInput = {
  schoolId: string;
  classId: string;
  termId: string;
  name: string;
  gender: Gender;
  result: Result;
  remarks?: string;
};

const normalizeNameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

const profileKeyFor = (schoolId: string, gender: Gender, name: string) =>
  `${schoolId}:${gender}:${normalizeNameKey(name)}`;

const enrollmentKeyFor = (studentProfileId: ObjectId, schoolId: string, classId: string, session: string) =>
  `${studentProfileId.toString()}:${schoolId}:${classId}:${session}`;

const resultKeyFor = (studentProfileId: ObjectId, termId: string) =>
  `${studentProfileId.toString()}:${termId}`;

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeAdvancedStudentInput = (payload: Partial<AdvancedStudentInput>): AdvancedStudentInput => {
  const gender: Gender = payload.gender === "Male" ? "Male" : "Female";
  const result = normalizeResult(payload.result);
  const schoolId = String(payload.schoolId ?? "");
  const classId = String(payload.classId ?? "");
  const termId = String(payload.termId ?? "");
  const name = String(payload.name ?? "").trim();

  if (!schoolId || !classId || !termId || !name) {
    throw new Error("School, class, term, and student name are required.");
  }

  return {
    schoolId,
    classId,
    termId,
    name,
    gender,
    result,
    remarks: payload.remarks?.trim() || generateRemark({ name, gender }, result),
  };
};

const getTerm = async (termId: string) => {
  if (!ObjectId.isValid(termId)) throw new Error("Invalid term id.");
  const db = await getDb();
  const term = await db.collection<TermDocument>("terms").findOne({ _id: new ObjectId(termId) });
  if (!term?._id) throw new Error("Term not found.");
  return term;
};

const toAdvancedStudent = (
  result: TermResultDocument,
  profile: StudentProfileDocument,
  enrollment: EnrollmentDocument,
): AdvancedStudent => ({
  id: result._id?.toString() ?? "",
  profileId: profile._id?.toString() ?? "",
  enrollmentId: enrollment._id?.toString() ?? "",
  resultId: result._id?.toString() ?? "",
  schoolId: result.schoolId,
  classId: result.classId,
  termId: result.termId,
  name: profile.name,
  gender: profile.gender,
  result: normalizeResult(result.scores),
  remarks: result.remarks,
});

const loadJoinedStudent = async (result: TermResultDocument) => {
  if (!result._id) return null;
  const db = await getDb();
  const [profile, enrollment] = await Promise.all([
    db.collection<StudentProfileDocument>("studentProfiles").findOne({ _id: result.studentProfileId }),
    db.collection<EnrollmentDocument>("enrollments").findOne({ _id: result.enrollmentId }),
  ]);

  if (!profile || !enrollment) return null;
  return toAdvancedStudent(result, profile, enrollment);
};

export async function listAdvancedStudents(filters: { schoolId?: string; classId?: string; termId?: string }) {
  await ensureAdvancedIndexes();
  const db = await getDb();
  const query: Record<string, unknown> = {};

  if (filters.schoolId) query.schoolId = filters.schoolId;
  if (filters.classId) query.classId = filters.classId;
  if (filters.termId) query.termId = filters.termId;

  const results = await db.collection<TermResultDocument>("results").find(query).sort({ updatedAt: -1 }).toArray();
  const profileIds = [...new Set(results.map((result) => result.studentProfileId.toString()))]
    .filter(ObjectId.isValid)
    .map((id) => new ObjectId(id));
  const enrollmentIds = [...new Set(results.map((result) => result.enrollmentId.toString()))]
    .filter(ObjectId.isValid)
    .map((id) => new ObjectId(id));

  const [profiles, enrollments] = await Promise.all([
    db.collection<StudentProfileDocument>("studentProfiles").find({ _id: { $in: profileIds } }).toArray(),
    db.collection<EnrollmentDocument>("enrollments").find({ _id: { $in: enrollmentIds } }).toArray(),
  ]);

  const profilesById = new Map(profiles.map((profile) => [profile._id?.toString() ?? "", profile]));
  const enrollmentsById = new Map(enrollments.map((enrollment) => [enrollment._id?.toString() ?? "", enrollment]));

  return results
    .map((result) => {
      const profile = profilesById.get(result.studentProfileId.toString());
      const enrollment = enrollmentsById.get(result.enrollmentId.toString());
      return profile && enrollment ? toAdvancedStudent(result, profile, enrollment) : null;
    })
    .filter((student): student is AdvancedStudent => Boolean(student))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getAdvancedStudentByResultId(resultId: string) {
  if (!ObjectId.isValid(resultId)) return null;
  await ensureAdvancedIndexes();
  const db = await getDb();
  const result = await db.collection<TermResultDocument>("results").findOne({ _id: new ObjectId(resultId) });
  return result ? loadJoinedStudent(result) : null;
}

export async function getLatestAdvancedStudentForProfile(profileId: string) {
  if (!ObjectId.isValid(profileId)) return null;
  await ensureAdvancedIndexes();
  const db = await getDb();
  const result = await db
    .collection<TermResultDocument>("results")
    .find({ studentProfileId: new ObjectId(profileId) })
    .sort({ session: -1, updatedAt: -1 })
    .limit(1)
    .next();
  return result ? loadJoinedStudent(result) : null;
}

export async function createAdvancedStudent(payload: Partial<AdvancedStudentInput>) {
  const input = normalizeAdvancedStudentInput(payload);
  const term = await getTerm(input.termId);
  if (term.schoolId !== input.schoolId || term.classId !== input.classId) {
    throw new Error("Selected term does not belong to this school and class.");
  }

  await ensureAdvancedIndexes();
  const db = await getDb();
  const now = new Date();
  const profileCollection = db.collection<StudentProfileDocument>("studentProfiles");
  const enrollmentCollection = db.collection<EnrollmentDocument>("enrollments");
  const resultCollection = db.collection<TermResultDocument>("results");
  const profileKey = profileKeyFor(input.schoolId, input.gender, input.name);
  let loginPassword = "";
  let profile = await profileCollection.findOne({ profileKey });

  if (!profile) {
    loginPassword = createStudentPassword(input.name);
    profile = {
      _id: new ObjectId(),
      profileKey,
      name: input.name,
      normalizedName: normalizeNameKey(input.name),
      gender: input.gender,
      loginPasswordHash: hashPassword(loginPassword),
      legacyStudentIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await profileCollection.insertOne(profile);
  } else if (!profile.loginPasswordHash) {
    loginPassword = createStudentPassword(input.name);
    profile = {
      ...profile,
      loginPasswordHash: hashPassword(loginPassword),
      updatedAt: now,
    };
    await profileCollection.updateOne(
      { _id: profile._id },
      { $set: { loginPasswordHash: profile.loginPasswordHash, updatedAt: now } },
    );
  }

  if (!profile?._id) throw new Error("Unable to create student profile.");

  const enrollmentKey = enrollmentKeyFor(profile._id, input.schoolId, input.classId, term.session);
  let enrollment = await enrollmentCollection.findOne({ enrollmentKey });
  if (!enrollment) {
    enrollment = {
      _id: new ObjectId(),
        enrollmentKey,
        studentProfileId: profile._id,
        schoolId: input.schoolId,
        classId: input.classId,
        session: term.session,
        status: "active",
        legacyStudentIds: [],
        createdAt: now,
        updatedAt: now,
    };
    await enrollmentCollection.insertOne(enrollment);
  } else {
    enrollment = { ...enrollment, updatedAt: now };
    await enrollmentCollection.updateOne({ _id: enrollment._id }, { $set: { updatedAt: now } });
  }
  if (!enrollment?._id) throw new Error("Unable to create enrollment.");

  const resultKey = resultKeyFor(profile._id, input.termId);
  const existingResult = await resultCollection.findOne({ resultKey });
  if (existingResult) {
    throw new Error("This student already has a result for the selected term.");
  }

  const savedResult: TermResultDocument = {
    _id: new ObjectId(),
    resultKey,
    studentProfileId: profile._id,
    enrollmentId: enrollment._id,
    termId: input.termId,
    schoolId: input.schoolId,
    classId: input.classId,
    session: term.session,
    scores: input.result,
    remarks: input.remarks,
    legacyStudentId: "",
    createdAt: now,
    updatedAt: now,
  };
  await resultCollection.insertOne(savedResult);
  const student = toAdvancedStudent(savedResult, profile, enrollment);

  return {
    ...student,
    ...(loginPassword ? { loginPassword } : {}),
  };
}

export async function updateAdvancedStudent(resultId: string, payload: Partial<AdvancedStudentInput>) {
  if (!ObjectId.isValid(resultId)) throw new Error("Invalid result id.");

  const input = normalizeAdvancedStudentInput(payload);
  const term = await getTerm(input.termId);
  if (term.schoolId !== input.schoolId || term.classId !== input.classId) {
    throw new Error("Selected term does not belong to this school and class.");
  }

  await ensureAdvancedIndexes();
  const db = await getDb();
  const now = new Date();
  const resultCollection = db.collection<TermResultDocument>("results");
  const profileCollection = db.collection<StudentProfileDocument>("studentProfiles");
  const enrollmentCollection = db.collection<EnrollmentDocument>("enrollments");
  const existingResult = await resultCollection.findOne({ _id: new ObjectId(resultId) });
  if (!existingResult) throw new Error("Student result not found.");

  const existingProfile = await profileCollection.findOne({ _id: existingResult.studentProfileId });
  if (!existingProfile?._id) throw new Error("Student profile not found.");

  const profileKey = profileKeyFor(input.schoolId, input.gender, input.name);
  const duplicateProfile = await profileCollection.findOne({
    profileKey,
    _id: { $ne: existingProfile._id },
  });
  if (duplicateProfile) {
    const duplicateResult = await resultCollection.findOne({
      studentProfileId: duplicateProfile._id,
      termId: input.termId,
      _id: { $ne: existingResult._id },
    });
    if (duplicateResult) throw new Error("This student already has a result for the selected term.");
  }

  await profileCollection.updateOne(
    { _id: existingProfile._id },
    {
      $set: {
        profileKey,
        name: input.name,
        normalizedName: normalizeNameKey(input.name),
        gender: input.gender,
        updatedAt: now,
      },
    },
  );

  const enrollmentKey = enrollmentKeyFor(existingProfile._id, input.schoolId, input.classId, term.session);
  await enrollmentCollection.updateOne(
    { enrollmentKey },
    {
      $setOnInsert: {
        enrollmentKey,
        studentProfileId: existingProfile._id,
        schoolId: input.schoolId,
        classId: input.classId,
        session: term.session,
        status: "active",
        legacyStudentIds: [],
        createdAt: now,
      },
      $set: { updatedAt: now },
    },
    { upsert: true },
  );

  const enrollment = await enrollmentCollection.findOne({ enrollmentKey });
  if (!enrollment?._id) throw new Error("Unable to load enrollment.");

  const resultKey = resultKeyFor(existingProfile._id, input.termId);
  const duplicateResult = await resultCollection.findOne({
    resultKey,
    _id: { $ne: existingResult._id },
  });
  if (duplicateResult) {
    throw new Error("This student already has a result for the selected term.");
  }

  await resultCollection.updateOne(
    { _id: existingResult._id },
    {
      $set: {
        resultKey,
        enrollmentId: enrollment._id,
        termId: input.termId,
        schoolId: input.schoolId,
        classId: input.classId,
        session: term.session,
        scores: input.result,
        remarks: input.remarks,
        updatedAt: now,
      },
    },
  );

  const updatedResult = await resultCollection.findOne({ _id: existingResult._id });
  if (!updatedResult) throw new Error("Student result not found.");
  const student = await loadJoinedStudent(updatedResult);
  if (!student) throw new Error("Unable to load student result.");
  return student;
}

export async function deleteAdvancedStudentResult(resultId: string) {
  if (!ObjectId.isValid(resultId)) throw new Error("Invalid result id.");

  await ensureAdvancedIndexes();
  const db = await getDb();
  const resultCollection = db.collection<TermResultDocument>("results");
  const result = await resultCollection.findOne({ _id: new ObjectId(resultId) });
  if (!result) throw new Error("Student result not found.");

  const profileCollection = db.collection<StudentProfileDocument>("studentProfiles");
  const enrollmentCollection = db.collection<EnrollmentDocument>("enrollments");
  const profile = await profileCollection.findOne({ _id: result.studentProfileId });
  const enrollment = await enrollmentCollection.findOne({ _id: result.enrollmentId });

  await resultCollection.deleteOne({ _id: result._id });
  if (result.legacyStudentId && ObjectId.isValid(result.legacyStudentId)) {
    await db.collection("students").deleteOne({ _id: new ObjectId(result.legacyStudentId) });
  }
  await db.collection("studentCredentials").deleteMany({ resultId: resultId });

  if (enrollment?._id) {
    const remainingEnrollmentResults = await resultCollection.countDocuments({ enrollmentId: enrollment._id });
    if (remainingEnrollmentResults === 0) {
      await enrollmentCollection.deleteOne({ _id: enrollment._id });
    }
  }

  if (profile?._id) {
    const [remainingResults, remainingEnrollments] = await Promise.all([
      resultCollection.countDocuments({ studentProfileId: profile._id }),
      enrollmentCollection.countDocuments({ studentProfileId: profile._id }),
    ]);
    if (remainingResults === 0 && remainingEnrollments === 0) {
      await profileCollection.deleteOne({ _id: profile._id });
    }
  }

  return {
    id: resultId,
    name: profile?.name ?? "Student",
    schoolId: result.schoolId,
    classId: result.classId,
    termId: result.termId,
  };
}

export async function resetAdvancedStudentPassword(id: string) {
  if (!ObjectId.isValid(id)) throw new Error("Invalid student id.");

  await ensureAdvancedIndexes();
  const db = await getDb();
  const result = await db.collection<TermResultDocument>("results").findOne({ _id: new ObjectId(id) });
  const profileId = result?.studentProfileId ?? new ObjectId(id);
  const profile = await db.collection<StudentProfileDocument>("studentProfiles").findOne({ _id: profileId });
  if (!profile?._id) throw new Error("Student profile not found.");

  const loginPassword = createStudentPassword(profile.name);
  await db.collection<StudentProfileDocument>("studentProfiles").updateOne(
    { _id: profile._id },
    { $set: { loginPasswordHash: hashPassword(loginPassword), updatedAt: new Date() } },
  );

  const student = result ? await loadJoinedStudent(result) : await getLatestAdvancedStudentForProfile(profile._id.toString());
  return {
    student: student ?? {
      id: profile._id.toString(),
      profileId: profile._id.toString(),
      enrollmentId: "",
      resultId: "",
      schoolId: "",
      classId: "",
      name: profile.name,
      gender: profile.gender,
      result: normalizeResult(),
    },
    loginPassword,
  };
}

export async function findAdvancedStudentForLogin(name: string, password: string) {
  await ensureAdvancedIndexes();
  const db = await getDb();
  const profiles = await db
    .collection<StudentProfileDocument>("studentProfiles")
    .find({ name: { $regex: `^${escapeRegex(name.trim())}$`, $options: "i" } })
    .toArray();

  const profile = profiles.find((item) => verifyPassword(password, item.loginPasswordHash));
  if (!profile?._id) return null;

  const latestStudent = await getLatestAdvancedStudentForProfile(profile._id.toString());
  return {
    id: profile._id.toString(),
    schoolId: latestStudent?.schoolId,
    classId: latestStudent?.classId,
    termId: latestStudent?.termId,
    name: profile.name,
  };
}
