import { NextResponse } from "next/server";
import crypto from "crypto";
import { checkAuthStatusServer, isAuthorizedEditor } from "@/lib/auth-server";

export async function GET() {
  const auth = await checkAuthStatusServer();
  if (!auth.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAuthorizedEditor(auth)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) {
    return NextResponse.json(
      { error: "ImageKit authentication is not configured" },
      { status: 503 }
    );
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expire = Math.floor(Date.now() / 1000) + 2400; // 40 minutes
  const signature = crypto
    .createHmac("sha1", privateKey)
    .update(token + expire)
    .digest("hex");

  return NextResponse.json({ token, expire, signature });
}
