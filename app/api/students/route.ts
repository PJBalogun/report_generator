import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../lib/auth";
import { writeAuditLog } from "../../../lib/audit";
import { saveStudentCredential } from "../../../lib/student-credentials";
import {
  createAdvancedStudent,
  deleteAdvancedStudentResult,
  getAdvancedStudentByResultId,
  getLatestAdvancedStudentForProfile,
  listAdvancedStudents,
  updateAdvancedStudent,
} from "../../../lib/advanced-students";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Login required.", 401);

    if (user.role === "student") {
      if (!user.studentId) return jsonError("Student account is not linked.", 403);
      const student = await getLatestAdvancedStudentForProfile(user.studentId);
      return NextResponse.json({ students: student ? [student] : [] });
    }

    const { searchParams } = new URL(request.url);
    const students = await listAdvancedStudents({
      schoolId: user.role === "teacher" ? user.schoolId : searchParams.get("schoolId") ?? undefined,
      classId: searchParams.get("classId") ?? undefined,
      termId: searchParams.get("termId") ?? undefined,
    });

    return NextResponse.json({ students });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load students.";
    return jsonError(message, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Login required.", 401);
    if (user.role === "student") return jsonError("Students cannot add records.", 403);

    const payload = await request.json();
    if (user.role === "teacher") {
      payload.schoolId = user.schoolId;
    }

    const student = await createAdvancedStudent(payload);
    if (student.loginPassword) {
      await saveStudentCredential({
        profileId: student.profileId,
        resultId: student.resultId,
        schoolId: student.schoolId,
        classId: student.classId,
        termId: student.termId,
        name: student.name,
        password: student.loginPassword,
        reason: "created",
        createdByRole: user.role,
        createdByName: user.name,
      });
    }
    await writeAuditLog({
      action: "student.create",
      actor: user,
      targetType: "student",
      targetId: student.id,
      targetName: student.name,
      details: {
        schoolId: student.schoolId,
        classId: student.classId,
        termId: student.termId,
        result: student.result,
      },
    });
    return NextResponse.json({ student }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add student.";
    return jsonError(message);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Login required.", 401);
    if (user.role === "student") return jsonError("Students cannot edit records.", 403);

    const payload = await request.json();
    const studentId = String(payload.id ?? "");

    if (!studentId) {
      return jsonError("Student id is required.");
    }

    const existingStudent = await getAdvancedStudentByResultId(studentId);
    if (!existingStudent) return jsonError("Student not found.", 404);

    if (user.role === "teacher") {
      if (existingStudent.schoolId !== user.schoolId) {
        return jsonError("You can only edit students in your school.", 403);
      }
      payload.schoolId = user.schoolId;
    }

    const before = existingStudent;
    const student = await updateAdvancedStudent(studentId, payload);
    await writeAuditLog({
      action: "student.update",
      actor: user,
      targetType: "student",
      targetId: student.id,
      targetName: student.name,
      details: {
        before: {
          schoolId: before.schoolId,
          classId: before.classId,
          termId: before.termId,
          name: before.name,
          gender: before.gender,
          result: before.result,
          remarks: before.remarks,
        },
        after: {
          schoolId: student.schoolId,
          classId: student.classId,
          termId: student.termId,
          name: student.name,
          gender: student.gender,
          result: student.result,
          remarks: student.remarks,
        },
      },
    });
    return NextResponse.json({ student });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update student.";
    return jsonError(message);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Login required.", 401);
    if (user.role === "student") return jsonError("Students cannot delete records.", 403);

    const resultId = new URL(request.url).searchParams.get("id") ?? "";
    const existingStudent = await getAdvancedStudentByResultId(resultId);
    if (!existingStudent) return jsonError("Student not found.", 404);
    if (user.role === "teacher" && existingStudent.schoolId !== user.schoolId) {
      return jsonError("You can only delete students in your school.", 403);
    }

    const deleted = await deleteAdvancedStudentResult(resultId);
    await writeAuditLog({
      action: "student.delete",
      actor: user,
      targetType: "student",
      targetId: deleted.id,
      targetName: deleted.name,
      details: {
        schoolId: deleted.schoolId,
        classId: deleted.classId,
        termId: deleted.termId,
      },
    });
    return NextResponse.json({ deleted });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete student.";
    return jsonError(message, 500);
  }
}
