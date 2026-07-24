import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/auth";
import { writeAuditLog } from "../../../../lib/audit";
import {
  getAdvancedMigrationStatus,
  migrateLegacyStudentsToAdvancedRecords,
} from "../../../../lib/advanced-records";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);

    const status = await getAdvancedMigrationStatus();
    return NextResponse.json({ status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to read migration status.";
    return jsonError(message, 500);
  }
}

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "admin") return jsonError("Admin access required.", 403);

    const summary = await migrateLegacyStudentsToAdvancedRecords();
    await writeAuditLog({
      action: "migration.advancedFlow",
      actor: user,
      targetType: "student",
      details: summary,
    });

    return NextResponse.json({ summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to run advanced migration.";
    return jsonError(message, 500);
  }
}
