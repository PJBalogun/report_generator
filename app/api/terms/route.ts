import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../lib/auth";
import { writeAuditLog } from "../../../lib/audit";
import { createTerm, deleteTerm, listTerms, updateTerm } from "../../../lib/terms";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Login required.", 401);
    if (user.role === "student" && (!user.schoolId || !user.classId)) {
      return jsonError("Student account is not linked to a school and class.", 403);
    }
    if (user.role === "teacher" && !user.schoolId) {
      return jsonError("Teacher account is not linked to a school.", 403);
    }

    const { searchParams } = new URL(request.url);
    const terms = await listTerms({
      schoolId: user.role === "admin" ? searchParams.get("schoolId") ?? undefined : user.schoolId,
      classId: user.role === "student" ? user.classId : searchParams.get("classId") ?? undefined,
    });

    return NextResponse.json({ terms });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load terms.";
    return jsonError(message, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);

    const payload = await request.json();
    const term = await createTerm(payload);
    await writeAuditLog({
      action: "term.create",
      actor: user,
      targetType: "term",
      targetId: term.id,
      targetName: `${term.name} ${term.session}`,
      details: {
        schoolId: term.schoolId,
        classId: term.classId,
        projectIds: term.projectIds,
      },
    });
    return NextResponse.json({ term }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add term.";
    return jsonError(message);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);
    const payload = await request.json();
    const term = await updateTerm(String(payload.id ?? ""), payload);
    await writeAuditLog({
      action: "term.update",
      actor: user,
      targetType: "term",
      targetId: term.id,
      targetName: `${term.name} ${term.session}`,
      details: { schoolId: term.schoolId, classId: term.classId, projectIds: term.projectIds },
    });
    return NextResponse.json({ term });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Unable to update term.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);
    const termId = new URL(request.url).searchParams.get("id") ?? "";
    const term = await deleteTerm(termId);
    await writeAuditLog({
      action: "term.delete",
      actor: user,
      targetType: "term",
      targetId: term.id,
      targetName: `${term.name} ${term.session}`,
      details: { schoolId: term.schoolId, classId: term.classId, projectIds: term.projectIds },
    });
    return NextResponse.json({ term });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Unable to delete term.");
  }
}
