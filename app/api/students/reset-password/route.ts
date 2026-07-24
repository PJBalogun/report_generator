import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/auth";
import { writeAuditLog } from "../../../../lib/audit";
import { resetAdvancedStudentPassword } from "../../../../lib/advanced-students";
import { saveStudentCredential } from "../../../../lib/student-credentials";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Login required.", 401);
    if (user.role !== "admin") return jsonError("Only admin can reset student passwords.", 403);

    const payload = await request.json();
    const studentId = String(payload.studentId ?? "");
    if (!studentId) return jsonError("Student id is required.");

    const result = await resetAdvancedStudentPassword(studentId);
    await saveStudentCredential({
      profileId: result.student.profileId,
      resultId: result.student.resultId,
      schoolId: result.student.schoolId,
      classId: result.student.classId,
      termId: result.student.termId,
      name: result.student.name,
      password: result.loginPassword,
      reason: "reset",
      createdByRole: user.role,
      createdByName: user.name,
    });
    await writeAuditLog({
      action: "student.passwordReset",
      actor: user,
      targetType: "student",
      targetId: result.student.id,
      targetName: result.student.name,
      details: {
        schoolId: result.student.schoolId,
        classId: result.student.classId,
        termId: result.student.termId,
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to reset student password.";
    return jsonError(message);
  }
}
