import Link from "next/link";
import { ShieldAlert, ExternalLink } from "lucide-react";
import { getAuthAccountUrl } from "@/lib/auth";

export default async function UnauthorizedPage({
  searchParams,
}: {
  searchParams?: Promise<{ reason?: string }>;
}) {
  const params = searchParams ? await searchParams : undefined;
  const isSessionIssue = params?.reason === "session";
  const accountUrl = getAuthAccountUrl();
  const mainAppUrl =
    process.env.NEXT_PUBLIC_BASE_MAIN_APP || "https://techinika.com";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-gray-200 rounded-xl shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto bg-amber-100 rounded-full flex items-center justify-center mb-5">
          <ShieldAlert className="w-8 h-8 text-amber-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {isSessionIssue ? "Session Could Not Be Verified" : "Editorial Access Required"}
        </h1>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">
          {isSessionIssue
            ? "The auth portal returned you here, but this app did not receive a valid editorial session cookie. Make sure cookies are shared on .techinika.com and the auth service URL/client settings match this environment."
            : "Your Techinika account does not currently have permission to access this section of the editorial platform. If you are a writer, chief editor, or administrator, please check your account or contact an admin."}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={isSessionIssue ? "/" : accountUrl}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#3182ce] text-white text-sm font-semibold rounded-lg hover:bg-[#2c5282] transition-colors"
          >
            <span>{isSessionIssue ? "Try Again" : "Switch Account"}</span>
            {!isSessionIssue && <ExternalLink className="w-4 h-4" />}
          </Link>
          <Link
            href={isSessionIssue ? accountUrl : mainAppUrl}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-700 text-sm font-semibold rounded-lg hover:bg-gray-200 transition-colors"
          >
            {isSessionIssue ? "Open Auth Portal" : "Go to Techinika"}
          </Link>
        </div>
      </div>
    </div>
  );
}
