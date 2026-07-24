import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../lib/auth";

const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return jsonError("Admin access required.", 403);

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    return jsonError("Cloudinary upload is not configured.", 500);
  }

  const incomingForm = await request.formData();
  const file = incomingForm.get("file");

  if (!(file instanceof File)) {
    return jsonError("Image file is required.");
  }

  const uploadForm = new FormData();
  uploadForm.append("file", file);
  uploadForm.append("upload_preset", uploadPreset);
  uploadForm.append("folder", "yep-report-projects");

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: uploadForm,
  });
  const data = await response.json();

  if (!response.ok) {
    return jsonError(data.error?.message ?? "Unable to upload image.", response.status);
  }

  return NextResponse.json({
    imageUrl: data.secure_url,
    publicId: data.public_id,
  });
}
