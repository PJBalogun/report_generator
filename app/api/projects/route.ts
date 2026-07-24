import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../lib/auth";
import { writeAuditLog } from "../../../lib/audit";
import { createProject, listProjects } from "../../../lib/projects";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Login required.", 401);

    const projects = await listProjects();
    return NextResponse.json({ projects });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load projects.";
    return jsonError(message, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);

    const payload = await request.json();
    const project = await createProject(payload);
    await writeAuditLog({
      action: "project.create",
      actor: user,
      targetType: "project",
      targetId: project.id,
      targetName: project.title,
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add project.";
    return jsonError(message);
  }
}
