import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../lib/auth";
import { studentCredentialsCsv } from "../../../lib/student-credentials";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);

    const { searchParams } = new URL(request.url);
    const csv = await studentCredentialsCsv({
      schoolId: searchParams.get("schoolId") ?? undefined,
      classId: searchParams.get("classId") ?? undefined,
      termId: searchParams.get("termId") ?? undefined,
    });

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="student-credentials.csv"',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to export student credentials.";
    return jsonError(message, 500);
  }
}
