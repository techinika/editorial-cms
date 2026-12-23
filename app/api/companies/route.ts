import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  isAdminOnly,
} from "@/lib/auth-server";
import { validateCompanyInput } from "@/lib/company-validation";
import {
  createCompanyAdmin,
  listCompaniesAdmin,
} from "@/supabase/modules/companies";

export async function GET(request: NextRequest) {
  try {
    const auth = await checkAuthStatusServer();
    if (!auth.authenticated) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isAdminOnly(auth)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = request.nextUrl;
    const companies = await listCompaniesAdmin({
      search: searchParams.get("search") || undefined,
      industry: searchParams.get("industry") || undefined,
    });

    return NextResponse.json({ companies });
  } catch (error) {
    console.error("GET /api/companies error:", error);
    return NextResponse.json(
      { error: "Failed to load companies" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { valid, errors, value } = validateCompanyInput(body);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid company details", details: errors },
        { status: 400 },
      );
    }

    const result = await createCompanyAdmin(value);
    if (result.conflict) {
      return NextResponse.json(
        {
          error: "A company with that name or slug already exists",
          details: { slug: "Slug already exists in featured_startups" },
        },
        { status: 409 },
      );
    }
    if (!result.company) {
      return NextResponse.json(
        { error: "Failed to create company" },
        { status: 500 },
      );
    }

    return NextResponse.json({ company: result.company }, { status: 201 });
  } catch (error) {
    console.error("POST /api/companies error:", error);
    return NextResponse.json(
      { error: "Failed to create company" },
      { status: 500 },
    );
  }
}
