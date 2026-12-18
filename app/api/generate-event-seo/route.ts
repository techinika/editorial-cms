import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
} from "@/lib/auth-server";

const AI_WORKER_URL = (
  process.env.NEXT_PUBLIC_AI_WORKER_URL || "http://localhost:8788"
).replace(/\/+$/, "");

export async function POST(request: Request) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const auth = await checkAuthStatusServer();
    if (!hasServerPermission(auth, "events.create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { title, content } = await request.json();

    if (
      typeof title !== "string" ||
      typeof content !== "string" ||
      !title.trim() ||
      !content.trim()
    ) {
      return NextResponse.json(
        { error: "Missing required fields: title, content" },
        { status: 400 }
      );
    }

    const aiRes = await fetch(`${AI_WORKER_URL}/api/ai/seo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.WORKER_API_KEY || "",
      },
      body: JSON.stringify({
        title: title.trim().slice(0, 300),
        content: content.trim().slice(0, 15000),
      }),
      signal: AbortSignal.timeout(25000),
    });

    const aiData = await aiRes.json().catch(() => ({}));

    if (!aiRes.ok || typeof aiData.tags !== "string" || typeof aiData.description !== "string") {
      return NextResponse.json(
        { error: aiData.error || "Failed to generate SEO metadata" },
        { status: aiRes.ok ? 500 : aiRes.status }
      );
    }

    return NextResponse.json({ tags: aiData.tags, description: aiData.description });
  } catch (error) {
    console.error("Failed to generate event SEO metadata:", error);
    return NextResponse.json({ error: "Failed to generate SEO metadata" }, { status: 500 });
  }
}
