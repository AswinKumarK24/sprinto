import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireProjectMembership } from "@/lib/permissions";
import {
  getSupabaseAdmin,
  TASK_ATTACHMENTS_BUCKET,
} from "@/lib/supabase-admin";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

function sanitizeFilename(filename: string): string {
  const base = path.basename(filename).trim() || "attachment";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const taskId = String(formData.get("taskId") ?? "").trim();
    const file = formData.get("file");

    if (!taskId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "taskId and file are required." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 10MB." },
        { status: 400 }
      );
    }

    const task = await db.issue.findUnique({
      where: { id: taskId },
      select: { id: true, projectId: true },
    });
    if (!task) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    await requireProjectMembership(task.projectId, user.id, Role.MEMBER);

    const safeName = sanitizeFilename(file.name);
    const storagePath = `${task.projectId}/${task.id}/${Date.now()}-${safeName}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    let publicUrl = "";
    const supabaseAdmin = getSupabaseAdmin();

    if (supabaseAdmin) {
      const { error: uploadError } = await supabaseAdmin.storage
        .from(TASK_ATTACHMENTS_BUCKET)
        .upload(storagePath, bytes, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });

      if (uploadError) {
        console.error("[upload] Supabase Storage error:", uploadError);
        return NextResponse.json(
          { error: "Failed to upload file to Supabase Storage." },
          { status: 502 }
        );
      }

      const { data: urlData } = supabaseAdmin.storage
        .from(TASK_ATTACHMENTS_BUCKET)
        .getPublicUrl(storagePath);
      publicUrl = urlData.publicUrl;
    } else {
      // Local dev fallback when Supabase Storage env vars are not set
      const uploadDir = path.join(
        process.cwd(),
        "public",
        "uploads",
        TASK_ATTACHMENTS_BUCKET,
        task.projectId,
        task.id
      );
      await mkdir(uploadDir, { recursive: true });
      const localFileName = `${Date.now()}-${safeName}`;
      await writeFile(path.join(uploadDir, localFileName), bytes);
      publicUrl = `/uploads/${TASK_ATTACHMENTS_BUCKET}/${task.projectId}/${task.id}/${localFileName}`;
    }

    const attachment = await db.taskAttachment.create({
      data: {
        taskId: task.id,
        uploadedById: user.id,
        type: "FILE",
        title: file.name,
        url: publicUrl,
        fileSize: file.size,
      },
      include: {
        uploadedBy: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    revalidatePath(`/projects/${task.projectId}`);

    return NextResponse.json({
      attachment: {
        id: attachment.id,
        taskId: attachment.taskId,
        type: "FILE",
        title: attachment.title,
        url: attachment.url,
        fileSize: attachment.fileSize,
        createdAt: attachment.createdAt.toISOString(),
        uploadedBy: attachment.uploadedBy,
      },
    });
  } catch (error) {
    console.error("[upload] Error:", error);
    return NextResponse.json(
      { error: "Unable to upload attachment." },
      { status: 500 }
    );
  }
}
