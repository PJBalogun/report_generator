import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, listSchoolPasswordStatus, setSchoolPassword } from "../../../lib/auth";
import { writeAuditLog } from "../../../lib/audit";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return jsonError("Admin access required.", 403);

  return NextResponse.json({ schools: await listSchoolPasswordStatus() });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return jsonError("Admin access required.", 403);

  try {
    const payload = await request.json();
    const school = await setSchoolPassword(String(payload.schoolId ?? ""), String(payload.password ?? ""));
    await writeAuditLog({
      action: "schoolPassword.set",
      actor: user,
      targetType: "schoolPassword",
      targetId: school.schoolId,
      targetName: school.schoolName,
    });
    return NextResponse.json({ school });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Unable to set school password.");
  }
}
