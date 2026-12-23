"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Loader2, Search, Shield } from "lucide-react";
import TopNavbar from "@/components/TopNavbar";
import QuickActionsBar from "@/components/QuickActionsBar";
import ConfirmModal from "@/components/ConfirmModal";
import CompaniesTable from "@/components/companies/CompaniesTable";
import CompanyFormModal from "@/components/companies/CompanyFormModal";
import { useToast } from "@/components/Toast";
import { AuthResult, isAdminRole } from "@/lib/auth";
import type { AdminCompanyRecord } from "@/supabase/modules/companies";

interface CompaniesPageProps {
  user?: AuthResult;
}

export default function CompaniesPage({ user }: CompaniesPageProps) {
  const { showToast } = useToast();
  const isAdmin = isAdminRole(user);

  const [companies, setCompanies] = useState<AdminCompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [industryFilter, setIndustryFilter] = useState("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<AdminCompanyRecord | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<AdminCompanyRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCompanies = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await fetch("/api/companies");
      if (!res.ok) {
        showToast("error", "Failed to load companies");
        return;
      }
      const data = await res.json();
      setCompanies(data.companies ?? []);
    } catch (err) {
      console.error("Error loading companies:", err);
      showToast("error", "Failed to load companies");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const industries = useMemo(() => {
    const set = new Set<string>();
    for (const c of companies) {
      if (c.industry?.trim()) set.add(c.industry.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (industryFilter !== "all" && (c.industry || "") !== industryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.slug || "").toLowerCase().includes(q) ||
        (c.industry || "").toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q) ||
        (c.tags || "").toLowerCase().includes(q)
      );
    });
  }, [companies, search, industryFilter]);

  const metrics = useMemo(
    () => ({
      total: companies.length,
      withLogo: companies.filter((c) => Boolean(c.image?.url)).length,
      withWebsite: companies.filter((c) => Boolean(c.website)).length,
      linkedToArticles: companies.filter((c) => (c.article_count || 0) > 0).length,
    }),
    [companies],
  );

  const openCreate = () => {
    setEditingCompany(null);
    setFormOpen(true);
  };

  const openEdit = (company: AdminCompanyRecord) => {
    setEditingCompany(company);
    setFormOpen(true);
  };

  const handleSaved = (saved: AdminCompanyRecord, isEdit: boolean) => {
    setCompanies((prev) =>
      isEdit
        ? prev.map((c) =>
            c.id === saved.id ? { ...saved, article_count: c.article_count ?? 0 } : c,
          )
        : [saved, ...prev],
    );
  };

  const confirmDelete = async () => {
    if (!deletingCompany) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/companies/${deletingCompany.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast("error", data.error || "Failed to delete company");
        return;
      }
      setCompanies((prev) => prev.filter((c) => c.id !== deletingCompany.id));
      setDeletingCompany(null);
      showToast("success", "Company deleted");
    } catch (err) {
      console.error("Failed to delete company:", err);
      showToast("error", "Failed to delete company");
    } finally {
      setDeleteLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50">
        <TopNavbar title="Companies" user={user} />
        <div className="p-12 text-center">
          <Shield className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <h2 className="text-lg font-semibold text-slate-900">Access Denied</h2>
          <p className="text-sm text-slate-500 mt-1">
            Administrator access is required to manage featured startups and companies.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-slate-900">
      <TopNavbar title="Companies" user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <QuickActionsBar
          user={user}
          className="mb-0"
          primaryAction={{ label: "New Company", onClick: openCreate }}
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Total Companies</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
              {metrics.total}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">With Logo</p>
            <p className="text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
              {metrics.withLogo}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">With Website</p>
            <p className="text-2xl font-semibold text-[#3182ce] mt-1 tabular-nums">
              {metrics.withWebsite}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Linked to Articles</p>
            <p className="text-2xl font-semibold text-slate-700 mt-1 tabular-nums">
              {metrics.linkedToArticles}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search companies by name, slug, industry, tags..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
            />
          </div>

          <select
            aria-label="Filter by industry"
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20"
          >
            <option value="all">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#3182ce]" />
              <span>Loading companies...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <Building2 className="w-10 h-10 mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-medium text-slate-700">
                {search || industryFilter !== "all"
                  ? "No companies match your filters"
                  : "No companies added yet"}
              </p>
              {!search && industryFilter === "all" && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="mt-4 px-4 py-2 bg-[#3182ce] hover:bg-[#2c5282] text-white text-sm font-medium rounded-md transition-colors"
                >
                  Add First Company
                </button>
              )}
            </div>
          ) : (
            <CompaniesTable
              companies={filtered}
              onEdit={openEdit}
              onDelete={setDeletingCompany}
            />
          )}
        </div>
      </main>

      <CompanyFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        company={editingCompany}
        user={user}
        onSaved={handleSaved}
      />

      <ConfirmModal
        open={Boolean(deletingCompany)}
        onClose={() => setDeletingCompany(null)}
        onConfirm={confirmDelete}
        title="Delete Company"
        message={`Delete "${deletingCompany?.name || ""}"? Any article or event links referencing this company may be affected.`}
        confirmLabel="Delete"
        type="danger"
        loading={deleteLoading}
      />
    </div>
  );
}
