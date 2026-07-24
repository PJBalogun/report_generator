import { NextRequest, NextResponse } from "next/server";
import { getSchools } from "../../../../lib/database";
import { loginStudent, loginTeacher, sessionCookie } from "../../../../lib/auth";
import { SessionUser } from "../../../../lib/auth-types";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function POST(request: NextRequest) {
  const payload = await request.json();
  const role = String(payload.role ?? "");
  const password = String(payload.password ?? "");
  let user: SessionUser | null = null;

  if (role === "admin") {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) return jsonError("Admin password is not configured.", 500);
    if (password === adminPassword) user = { role: "admin", name: "Admin" };
  }

  if (role === "teacher") {
    const schoolId = String(payload.schoolId ?? "");
    user = await loginTeacher(schoolId, password);
  }

  if (role === "student") {
    const name = String(payload.name ?? "");
    user = await loginStudent(name, password);
  }

  if (!user) {
    return jsonError("Invalid login details.", 401);
  }

  const response = NextResponse.json({ user });
  const cookie = sessionCookie(user);
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}

export async function GET() {
  return NextResponse.json({ schools: getSchools() });
}
