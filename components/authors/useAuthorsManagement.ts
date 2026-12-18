"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Author } from "@/types/author";
import { UserCompany } from "@/types/user-company";
import {
  approveUserCompanyAction,
  createAuthorAction,
  getAuthorsManagementDataAction,
  rejectUserCompanyAction,
  toggleAuthorActiveAction,
  toggleAuthorAdminAction,
  updateAuthorPermissionsAction,
  updateAuthorRoleAction,
} from "@/app/actions/authors";
import {
  AuthorPermissionsOverride,
  countCustomOverrides,
} from "@/lib/permissions";
import { useToast } from "@/components/Toast";

export type WorkspaceTab = "directory" | "matrix" | "companies";
export type RoleFilter =
  | "all"
  | "author"
  | "manager"
  | "admin"
  | "custom"
  | "undecided"
  | "inactive";

export function useAuthorsManagement(isAdmin: boolean) {
  const { showToast } = useToast();
  const [authors, setAuthors] = useState<Author[]>([]);
  const [companyRequests, setCompanyRequests] = useState<UserCompany[]>([]);
  const [verifiedCompanies, setVerifiedCompanies] = useState<UserCompany[]>([]);
  const [permissionsSchemaReady, setPermissionsSchemaReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("directory");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectedAuthor, setSelectedAuthor] = useState<Author | null>(null);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const didMountRef = useRef(false);

  const loadData = useCallback(
    async (searchTerm?: string) => {
      if (!isAdmin) return;
      setLoading(true);
      try {
        const res = await getAuthorsManagementDataAction(searchTerm);
        setAuthors(res.authors);
        setCompanyRequests(res.companyRequests);
        setVerifiedCompanies(res.verifiedCompanies);
        setPermissionsSchemaReady(res.permissionsSchemaReady);
      } catch (err) {
        console.error("Failed to load team data:", err);
        showToast("error", "Failed to load team directory");
      } finally {
        setLoading(false);
      }
    },
    [isAdmin, showToast],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      loadData(search || undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, loadData]);

  const filteredAuthors = useMemo(() => {
    return authors.filter((author) => {
      if (roleFilter === "author") return author.role === "author";
      if (roleFilter === "manager") return author.role === "manager";
      if (roleFilter === "admin") return Boolean(author.is_admin);
      if (roleFilter === "undecided") {
        return author.role === "undecided" || author.role === "reader";
      }
      if (roleFilter === "inactive") return author.active === false;
      if (roleFilter === "custom") {
        const { grantedCount, revokedCount } = countCustomOverrides(
          author.role,
          Boolean(author.is_admin),
          author.permissions,
        );
        return grantedCount > 0 || revokedCount > 0;
      }
      return true;
    });
  }, [authors, roleFilter]);

  const metrics = useMemo(() => {
    const activeEditorial = authors.filter(
      (a) => a.active !== false && (a.role === "author" || a.role === "manager"),
    ).length;
    const adminCount = authors.filter((a) => a.is_admin).length;
    const customCount = authors.filter((a) => {
      const { grantedCount, revokedCount } = countCustomOverrides(
        a.role,
        Boolean(a.is_admin),
        a.permissions,
      );
      return grantedCount > 0 || revokedCount > 0;
    }).length;
    return {
      total: authors.length,
      activeEditorial,
      adminCount,
      customCount,
    };
  }, [authors]);

  const handleRoleChange = async (authorId: string, role: string) => {
    setSavingId(authorId);
    try {
      const ok = await updateAuthorRoleAction(authorId, role);
      if (ok) {
        showToast("success", "Role updated");
        await loadData(search || undefined);
      } else {
        showToast("error", "Failed to update role");
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setSavingId(null);
    }
  };

  const handleAdminToggle = async (authorId: string, value: boolean) => {
    setSavingId(authorId);
    try {
      const ok = await toggleAuthorAdminAction(authorId, value);
      if (ok) {
        showToast(
          "success",
          value ? "Administrator access granted" : "Administrator access removed",
        );
        await loadData(search || undefined);
      } else {
        showToast("error", "Failed to update admin access");
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to update admin access",
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleActiveToggle = async (authorId: string, active: boolean) => {
    setSavingId(authorId);
    try {
      const ok = await toggleAuthorActiveAction(authorId, active);
      if (ok) {
        showToast("success", active ? "Account activated" : "Account deactivated");
        await loadData(search || undefined);
      } else {
        showToast("error", "Failed to update account status");
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to update account status",
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleSavePermissions = async (
    authorId: string,
    override: AuthorPermissionsOverride | null,
  ) => {
    setSavingPermissions(true);
    try {
      const res = await updateAuthorPermissionsAction(authorId, override);
      if (res.ok) {
        showToast("success", "Privileges updated");
        setSelectedAuthor(null);
        await loadData(search || undefined);
      } else {
        if (res.migrationRequired) setPermissionsSchemaReady(false);
        showToast("error", res.error || "Failed to save privileges");
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to save privileges",
      );
    } finally {
      setSavingPermissions(false);
    }
  };

  const handleApproveCompany = async (id: string) => {
    setSavingId(id);
    try {
      const ok = await approveUserCompanyAction(id);
      if (ok) {
        showToast("success", "Company request approved");
        await loadData(search || undefined);
      } else {
        showToast("error", "Failed to approve request");
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleRejectCompany = async (id: string) => {
    setSavingId(id);
    try {
      const ok = await rejectUserCompanyAction(id);
      if (ok) {
        showToast("success", "Company request rejected");
        await loadData(search || undefined);
      } else {
        showToast("error", "Failed to reject request");
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateAuthor = async (
    input: Parameters<typeof createAuthorAction>[0],
  ) => {
    const res = await createAuthorAction(input);
    if (res.ok) {
      showToast("success", "Team member added");
      await loadData(search || undefined);
    }
    return res;
  };

  return {
    authors,
    filteredAuthors,
    companyRequests,
    verifiedCompanies,
    permissionsSchemaReady,
    loading,
    search,
    setSearch,
    roleFilter,
    setRoleFilter,
    activeTab,
    setActiveTab,
    savingId,
    selectedAuthor,
    setSelectedAuthor,
    savingPermissions,
    showAddModal,
    setShowAddModal,
    metrics,
    handleRoleChange,
    handleAdminToggle,
    handleActiveToggle,
    handleSavePermissions,
    handleApproveCompany,
    handleRejectCompany,
    handleCreateAuthor,
  };
}
