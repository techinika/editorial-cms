import { NextResponse } from "next/server";
import { checkAuthStatusServer } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await checkAuthStatusServer();
    const status =
      result.error === "Auth URL not configured" ||
      result.error === "Invalid auth configuration"
        ? 500
        : 200;

    return NextResponse.json(result, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
        role: null,
        profilePicture: null,
        isAdmin: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
