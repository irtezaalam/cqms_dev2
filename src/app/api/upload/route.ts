// src/app/api/upload/route.ts
import { put } from "@vercel/blob";
import { mkdir, writeFile } from "fs/promises";
import { NextResponse } from "next/server";
import path from "path";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const projectCode = (formData.get("projectId") as string) || "GENERIC";
    const category = (formData.get("category") as string) || "evidence";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // 1. Generate YYYYMMDDHHmmss timestamp
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

    // 2. Format: project_category_YYYYMMDDHHmmss.jpg
    const safeProject = projectCode.replace(/[^a-zA-Z0-9\-_]/g, "_");
    const safeCategory = category.replace(/[^a-zA-Z0-9\-_]/g, "_");
    const filename = `${safeProject}_${safeCategory}_${timestamp}.jpg`;

    // Virtual or physical subfolder structure: project/category/
    const relativePath = `${safeProject}/${safeCategory}/${filename}`;

    const isVercel = process.env.VERCEL === "1";

    if (isVercel) {
      // Vercel Blob Mode
      const blob = await put(relativePath, file, { access: "public" });
      return NextResponse.json({ url: blob.url });
    } else {
      // Local Server Storage Mode
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const targetDir = path.join(
        process.cwd(),
        "public",
        "uploads",
        safeProject,
        safeCategory,
      );
      await mkdir(targetDir, { recursive: true });

      const filePath = path.join(targetDir, filename);
      await writeFile(filePath, buffer);

      return NextResponse.json({ url: `/uploads/${relativePath}` });
    }
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
