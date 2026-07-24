import crypto from "crypto";
import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";
import { getSchools } from "./database";
import { findAdvancedStudentForLogin, getLatestAdvancedStudentForProfile } from "./advanced-students";
import { hashPassword, verifyPassword } from "./passwords";
import { SessionUser } from "./auth-types";

type SchoolPasswordDocument = {
  _id?: ObjectId;
  schoolId: string;
  passwordHash: string;
  updatedAt: Date;
};

const cookieName = "yep_session";
const secret = process.env.AUTH_SECRET || process.env.MONGODB_URI || "dev-secret";

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

const signPayload = (payload: string) =>
  crypto.createHmac("sha256", secret).update(payload).digest("base64url");

export const createSessionToken = (user: SessionUser) => {
  const payload = base64url(JSON.stringify(user));
  return `${payload}.${signPayload(payload)}`;
};

export const readSessionToken = (token?: string): SessionUser | null => {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || signPayload(payload) !== signature) return null;

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser;
  } catch {
    return null;
  }
};

export const getCurrentUser = async () => {
  const cookieStore = await cookies();
  return readSessionToken(cookieStore.get(cookieName)?.value);
};

export const sessionCookie = (user: SessionUser) => ({
  name: cookieName,
  value: createSessionToken(user),
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  },
});

export const clearSessionCookie = () => ({
  name: cookieName,
  value: "",
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  },
});

const schoolPasswordsCollection = async () => {
  const db = await getDb();
  const collection = db.collection<SchoolPasswordDocument>("schoolPasswords");
  await collection.createIndex({ schoolId: 1 }, { unique: true });
  return collection;
};

export async function setSchoolPassword(schoolId: string, password: string) {
  const school = getSchools().find((item) => item.id === schoolId);
  if (!school) throw new Error("School not found.");
  if (!password.trim()) throw new Error("Password is required.");

  const collection = await schoolPasswordsCollection();
  await collection.updateOne(
    { schoolId },
    {
      $set: {
        schoolId,
        passwordHash: hashPassword(password),
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );

  return { schoolId, schoolName: school.name };
}

export async function listSchoolPasswordStatus() {
  const collection = await schoolPasswordsCollection();
  const configured = await collection.find({}).toArray();
  const configuredIds = new Set(configured.map((item) => item.schoolId));

  return getSchools().map((school) => ({
    ...school,
    hasPassword: configuredIds.has(school.id),
  }));
}

export async function loginTeacher(schoolId: string, password: string): Promise<SessionUser | null> {
  const collection = await schoolPasswordsCollection();
  const record = await collection.findOne({ schoolId });
  if (!record || !verifyPassword(password, record.passwordHash)) return null;

  const school = getSchools().find((item) => item.id === schoolId);
  return { role: "teacher", schoolId, name: school?.name };
}

export async function loginStudent(name: string, password: string): Promise<SessionUser | null> {
  const student = await findAdvancedStudentForLogin(name, password);
  if (!student) return null;

  return {
    role: "student",
    studentId: student.id,
    schoolId: student.schoolId,
    classId: student.classId,
    termId: student.termId,
    name: student.name,
  };
}

export async function refreshStudentSession(user: SessionUser) {
  if (user.role !== "student" || !user.studentId) return user;
  const student = await getLatestAdvancedStudentForProfile(user.studentId);
  if (!student) return user;

  return {
    ...user,
    schoolId: student.schoolId,
    classId: student.classId,
    termId: student.termId,
    name: student.name,
  };
}
