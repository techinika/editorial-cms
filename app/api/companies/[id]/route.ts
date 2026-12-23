import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  isAdminOnly,
} from "@/lib/auth-server";
import {
  COMPANY_UUID_RE,
  validateCompanyInput,
} from "@/lib/company-validation";
import {
  deleteCompanyAdmin,
  updateCompanyAdmin,
} from "@/supabase/modules/companies";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const auth = await checkAuthStatusServer();
    if (!auth.authenticated) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isAdminOnly(auth)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    if (!COMPANY_UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid company ID" }, { status: 400 });
    }

    const body = await request.json();
    const { valid, errors, value } = validateCompanyInput(body, { partial: true });
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid company details", details: errors },
        { status: 400 },
      );
    }

    const result = await updateCompanyAdmin(id, value);
    if (result.conflict) {
      return NextResponse.json(
        {
          error: "A company with that slug already exists",
          details: { slug: "Slug already exists in featured_startups" },
        },
        { status: 409 },
      );
    }
    if (!result.company) {
      return NextResponse.json(
        { error: "Failed to update company" },
        { status: 500 },
      );
    }

    return NextResponse.json({ company: result.company });
  } catch (error) {
    console.error("PATCH /api/companies/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update company" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const auth = await checkAuthStatusServer();
    if (!auth.authenticated) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isAdminOnly(auth)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    if (!COMPANY_UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid company ID" }, { status: 400 });
    }

    const ok = await deleteCompanyAdmin(id);
    if (!ok) {
      return NextResponse.json(
        { error: "Failed to delete company" },
        { status: 500 },
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/companies/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete company" },
      { status: 500 },
    );
  }
}
