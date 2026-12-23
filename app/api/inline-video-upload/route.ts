import { NextRequest, NextResponse } from "next/server";
import {
  createAssetAdmin,
  linkArticleAssetAdmin,
} from "@/supabase/modules/assetsAdmin";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  isAuthorizedEditor,
} from "@/lib/auth-server";

const UPLOADS_WORKER_URL = (
  process.env.NEXT_PUBLIC_UPLOADS_WORKER_URL || "http://localhost:8790"
).replace(/\/+$/, "");

const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/ogg",
]);
const ALLOWED_FOLDERS = new Set(["/article-content", "/assets"]);
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { file, fileName, articleId, folder = "/article-content" } = body ?? {};

    if (typeof file !== "string" || !file || typeof fileName !== "string" || !fileName.trim()) {
      return NextResponse.json(
        { error: "File and fileName are required" },
        { status: 400 }
      );
    }

    const targetFolder =
      typeof folder === "string" && ALLOWED_FOLDERS.has(folder)
        ? folder
        : "/article-content";

    const dataUrl = file.match(/^data:([^;,]+)?(;base64)?,([\s\S]+)$/);
    const mime = dataUrl?.[1]?.trim().toLowerCase();
    const base64 = dataUrl ? dataUrl[3] : file;

    if (!mime || !ALLOWED_TYPES.has(mime)) {
      return NextResponse.json(
        { error: "Video must be MP4, WebM, MOV, or OGG" },
        { status: 400 }
      );
    }

    if (!/^[A-Za-z0-9+/=\r\n]+$/.test(base64)) {
      return NextResponse.json({ error: "Malformed video data" }, { status: 400 });
    }

    const approxBytes = Math.floor((base64.replace(/\s/g, "").length * 3) / 4);
    if (approxBytes > MAX_BYTES) {
      return NextResponse.json(
        { error: "Video must be 50 MB or smaller" },
        { status: 400 }
      );
    }

    if (articleId !== undefined && articleId !== null && articleId !== "") {
      if (typeof articleId !== "string" || !UUID_RE.test(articleId)) {
        return NextResponse.json({ error: "Invalid articleId" }, { status: 400 });
      }
    }

    const safeFileName = fileName
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .slice(0, 100);

    const uploadRes = await fetch(`${UPLOADS_WORKER_URL}/api/upload`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.WORKER_API_KEY || "",
      },
      body: JSON.stringify({
        file: `data:${mime};base64,${base64}`,
        fileName: safeFileName,
        folder: targetFolder,
      }),
      signal: AbortSignal.timeout(30000),
    });

    const uploadData = await uploadRes.json().catch(() => ({}));
    const fileUrl = safeUrl(uploadData.url);

    if (!uploadRes.ok || !fileUrl) {
      return NextResponse.json(
        { error: "Failed to upload video" },
        { status: uploadRes.ok ? 500 : uploadRes.status }
      );
    }

    const asset = await createAssetAdmin({
      name: safeFileName,
      url: fileUrl,
      type: "video",
      author_id: authResult.user.id,
    });

    if (!asset) {
      return NextResponse.json(
        { error: "Failed to create asset" },
        { status: 500 }
      );
    }

    if (articleId && asset.id) {
      await linkArticleAssetAdmin(articleId, asset.id);
    }

    return NextResponse.json({
      url: fileUrl,
      assetId: asset.id,
      asset,
    });
  } catch (error) {
    console.error("Inline video upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload video" },
      { status: 500 }
    );
  }
}
