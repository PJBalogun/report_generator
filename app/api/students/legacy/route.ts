import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/auth";
import { writeAuditLog } from "../../../../lib/audit";
import { assignLegacyStudentsToTerm, listLegacyStudentsWithoutTerm } from "../../../../lib/students";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);

    const { searchParams } = new URL(request.url);
    const students = await listLegacyStudentsWithoutTerm({
      schoolId: searchParams.get("schoolId") ?? undefined,
      classId: searchParams.get("classId") ?? undefined,
    });

    return NextResponse.json({ students });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load legacy students.";
    return jsonError(message, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);

    const payload = await request.json();
    const result = await assignLegacyStudentsToTerm({
      schoolId: String(payload.schoolId ?? ""),
      classId: String(payload.classId ?? ""),
      termId: String(payload.termId ?? ""),
    });

    await writeAuditLog({
      action: "student.legacyAssignTerm",
      actor: user,
      targetType: "student",
      details: {
        schoolId: payload.schoolId,
        classId: payload.classId,
        termId: payload.termId,
        assignedCount: result.assigned.length,
        skippedCount: result.skipped.length,
        assignedStudentIds: result.assigned.map((student) => student.id),
        skippedStudentIds: result.skipped.map((student) => student.id),
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to assign legacy students.";
    return jsonError(message);
  }
}
