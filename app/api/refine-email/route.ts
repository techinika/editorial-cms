import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  isAuthorizedEditor,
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
    if (!isAuthorizedEditor(auth)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { subject, body } = await request.json();

    const cleanSubject = typeof subject === "string" ? subject.trim().slice(0, 300) : "";
    const cleanBody = typeof body === "string" ? body.trim().slice(0, 50000) : "";

    if (!cleanSubject && !cleanBody) {
      return NextResponse.json(
        { error: "Provide subject and/or body to refine" },
        { status: 400 }
      );
    }

    const aiRes = await fetch(`${AI_WORKER_URL}/api/ai/refine`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.WORKER_API_KEY || "",
      },
      body: JSON.stringify({ subject: cleanSubject, body: cleanBody }),
      signal: AbortSignal.timeout(25000),
    });

    const aiData = await aiRes.json().catch(() => ({}));

    if (!aiRes.ok) {
      return NextResponse.json(
        { error: aiData.error || "Failed to refine content" },
        { status: aiRes.ok ? 500 : aiRes.status }
      );
    }

    return NextResponse.json({ subject: aiData.subject, body: aiData.body });
  } catch (error) {
    console.error("Failed to refine email content:", error);
    return NextResponse.json(
      { error: "Failed to refine content" },
      { status: 500 }
    );
  }
}
