export type UserRole = "student" | "teacher" | "admin";

export type SessionUser = {
  role: UserRole;
  schoolId?: string;
  classId?: string;
  termId?: string;
  studentId?: string;
  name?: string;
};
