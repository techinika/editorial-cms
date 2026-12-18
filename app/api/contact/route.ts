import { NextResponse } from "next/server";
import { createQuery } from "@/supabase/CRUD/queries";

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW = 60 * 1000;

export async function POST(request: Request) {
  try {
    const forwarded = request.headers.get("x-forwarded-for");
    const ip =
      forwarded?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim() ||
      "unknown";
    const now = Date.now();

    if (rateLimitMap.size > 500) {
      for (const [k, v] of rateLimitMap.entries()) {
        if (now >= v.resetAt) rateLimitMap.delete(k);
      }
    }

    const entry = rateLimitMap.get(ip);

    if (entry && now < entry.resetAt) {
      if (entry.count >= RATE_LIMIT) {
        return NextResponse.json(
          { error: "Too many requests. Please try again later." },
          { status: 429 }
        );
      }
      entry.count++;
    } else {
      rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW });
    }

    const body = await request.json();
    const { email, message, subject, name } = body ?? {};

    if (typeof email !== "string" || typeof message !== "string") {
      return NextResponse.json(
        { error: "Email and message are required" },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (!cleanEmail || !cleanMessage) {
      return NextResponse.json(
        { error: "Email and message are required" },
        { status: 400 }
      );
    }

    if (cleanEmail.length > 254 || cleanMessage.length > 5000) {
      return NextResponse.json(
        { error: "Input exceeds maximum allowed length" },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    const cleanSubject =
      typeof subject === "string" ? subject.trim().slice(0, 200) : undefined;
    const cleanName =
      typeof name === "string" ? name.trim().slice(0, 120) : undefined;

    const query = await createQuery({
      email: cleanEmail,
      message: cleanMessage,
      subject: cleanSubject,
      name: cleanName,
    });

    if (!query) {
      return NextResponse.json(
        { error: "Failed to save your message. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Thank you for contacting us!",
    });
  } catch (error) {
    console.error("Error in contact form submission:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}
