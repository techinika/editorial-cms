"use client";

import React from "react";
import { Loader2, Search, Shield, UserPlus, AlertTriangle } from "lucide-react";
import { AuthResult, isAdminRole } from "@/lib/auth";
import TopNavbar from "@/components/TopNavbar";
import QuickActionsBar from "@/components/QuickActionsBar";
import AuthorsDirectoryTable from "@/components/authors/AuthorsDirectoryTable";
import PermissionsMatrix from "@/components/authors/PermissionsMatrix";
import UserPermissionsModal from "@/components/authors/UserPermissionsModal";
import AddAuthorModal from "@/components/authors/AddAuthorModal";
import CompanyRequestsPanel from "@/components/authors/CompanyRequestsPanel";
import {
  RoleFilter,
  useAuthorsManagement,
} from "@/components/authors/useAuthorsManagement";

interface AuthorsPageProps {
  user?: AuthResult;
}

export default function AuthorsPage({ user }: AuthorsPageProps) {
  const isAdmin = isAdminRole(user);
  const state = useAuthorsManagement(isAdmin);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50">
        <TopNavbar title="Roles & Permissions" user={user} />
        <div className="p-12 text-center">
          <Shield className="w-14 h-14 mx-auto text-slate-300 mb-4" />
          <h1 className="text-xl font-semibold text-slate-900">Access Denied</h1>
          <p className="text-sm text-slate-500 mt-2">
            Administrator access is required to manage team roles and permissions.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopNavbar title="Roles & Permissions" user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <QuickActionsBar
          user={user}
          className="mb-0"
          primaryAction={{
            label: "Add Member",
            onClick: () => state.setShowAddModal(true),
            icon: <UserPlus className="w-4 h-4 shrink-0" />,
          }}
        />

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Team Roles &amp; Granular Permissions
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Assign base roles or tailor per-user capabilities across writers and editors.
          </p>
        </div>

        {!state.permissionsSchemaReady && (
          <div className="p-4 rounded-lg border border-amber-300 bg-amber-50 text-sm text-amber-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Per-user overrides require the permissions column migration</p>
              <p className="text-xs text-amber-800 mt-1">
                Base role permissions work now. Run{" "}
                <code className="font-mono">supabase/migrations/20261218_add_author_permissions.sql</code>{" "}
                in Supabase to enable saving custom privilege grants and revocations per user.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Total Roster</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {state.metrics.total}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Active Writers &amp; Editors</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {state.metrics.activeEditorial}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Administrators</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {state.metrics.adminCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Custom Overrides</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {state.metrics.customCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => state.setActiveTab("directory")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                state.activeTab === "directory"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Team &amp; Permissions
            </button>
            <button
              type="button"
              onClick={() => state.setActiveTab("matrix")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                state.activeTab === "matrix"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Role Matrix
            </button>
            <button
              type="button"
              onClick={() => state.setActiveTab("companies")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                state.activeTab === "companies"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Company Access ({state.companyRequests.length})
            </button>
          </div>

          {state.activeTab === "directory" && (
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter by role"
                value={state.roleFilter}
                onChange={(e) => state.setRoleFilter(e.target.value as RoleFilter)}
                className="bg-white border border-slate-200 rounded-md px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
              >
                <option value="all">All members</option>
                <option value="author">Writers</option>
                <option value="manager">Chief Editors</option>
                <option value="admin">Admins</option>
                <option value="custom">Custom privileges</option>
                <option value="undecided">Undecided / Readers</option>
                <option value="inactive">Inactive</option>
              </select>

              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search name or username..."
                  value={state.search}
                  onChange={(e) => state.setSearch(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-md py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
                />
              </div>
            </div>
          )}
        </div>

        {state.loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 text-[#3182ce] animate-spin" />
          </div>
        ) : state.activeTab === "directory" ? (
          <AuthorsDirectoryTable
            authors={state.filteredAuthors}
            currentUserId={user?.user?.id}
            savingId={state.savingId}
            onRoleChange={state.handleRoleChange}
            onAdminToggle={state.handleAdminToggle}
            onActiveToggle={state.handleActiveToggle}
            onManagePermissions={(author) => state.setSelectedAuthor(author)}
          />
        ) : state.activeTab === "matrix" ? (
          <PermissionsMatrix authors={state.authors} />
        ) : (
          <CompanyRequestsPanel
            companyRequests={state.companyRequests}
            verifiedCompanies={state.verifiedCompanies}
            saving={state.savingId}
            onApprove={state.handleApproveCompany}
            onReject={state.handleRejectCompany}
          />
        )}
      </main>

      <UserPermissionsModal
        open={Boolean(state.selectedAuthor)}
        author={state.selectedAuthor}
        saving={state.savingPermissions}
        migrationNeeded={!state.permissionsSchemaReady}
        onClose={() => state.setSelectedAuthor(null)}
        onSave={state.handleSavePermissions}
      />

      <AddAuthorModal
        open={state.showAddModal}
        onClose={() => state.setShowAddModal(false)}
        onCreate={state.handleCreateAuthor}
      />
    </div>
  );
}
