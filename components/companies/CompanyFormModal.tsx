"use client";

import React, { useEffect, useState } from "react";
import { Building2, Loader2, X } from "lucide-react";
import Modal from "@/components/Modal";
import AssetSelectionModal from "@/components/AssetSelectionModal";
import CompanyLogoField from "@/components/companies/CompanyLogoField";
import { useToast } from "@/components/Toast";
import { AuthResult } from "@/lib/auth";
import { slugify } from "@/lib/idea";
import type { AdminCompanyRecord } from "@/supabase/modules/companies";

interface CompanyFormModalProps {
  open: boolean;
  onClose: () => void;
  company: AdminCompanyRecord | null;
  user?: AuthResult;
  onSaved: (company: AdminCompanyRecord, isEdit: boolean) => void;
}

const inputClass =
  "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]";

export default function CompanyFormModal({
  open,
  onClose,
  company,
  user,
  onSaved,
}: CompanyFormModalProps) {
  const { showToast } = useToast();
  const isEdit = Boolean(company);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const [imageRef, setImageRef] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [assetModalOpen, setAssetModalOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (company) {
      setName(company.name || "");
      setSlug(company.slug || "");
      setSlugTouched(true);
      setIndustry(company.industry || "");
      setWebsite(company.website || "");
      setTags(company.tags || "");
      setDescription(company.description || "");
      setImageRef(company.image_ref || null);
      setImageUrl(company.image?.url || null);
    } else {
      setName("");
      setSlug("");
      setSlugTouched(false);
      setIndustry("");
      setWebsite("");
      setTags("");
      setDescription("");
      setImageRef(null);
      setImageUrl(null);
    }
  }, [open, company]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    if (!name.trim()) {
      setErrors({ name: "Company name is required" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim() || slugify(name.trim()),
        industry: industry.trim() || null,
        website: website.trim() || null,
        tags: tags.trim() || null,
        description: description.trim() || null,
        image_ref: imageRef,
      };

      const res = await fetch(
        isEdit && company ? `/api/companies/${company.id}` : "/api/companies",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.company) {
        if (data.details && typeof data.details === "object") {
          setErrors(data.details);
        }
        showToast("error", data.error || "Failed to save company");
        return;
      }

      showToast("success", isEdit ? "Company updated" : "Company created");
      onSaved(data.company, isEdit);
      onClose();
    } catch (err) {
      console.error("Error saving company:", err);
      showToast("error", "Failed to save company");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={isEdit ? "Edit Company" : "New Company"}
        className="bg-white rounded-lg shadow-xl w-full max-w-xl mx-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#3182ce]" />
            <h2 className="text-base font-semibold text-slate-900">
              {isEdit ? "Edit Company" : "New Company"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g., Acme Robotics"
                className={inputClass}
              />
              {errors.name && (
                <p className="text-xs text-red-600 mt-1">{errors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Slug *
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                placeholder="acme-robotics"
                className={inputClass}
              />
              {errors.slug && (
                <p className="text-xs text-red-600 mt-1">{errors.slug}</p>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Industry
              </label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g., Fintech, AI, Climate"
                className={inputClass}
              />
              {errors.industry && (
                <p className="text-xs text-red-600 mt-1">{errors.industry}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Website
              </label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.com"
                className={inputClass}
              />
              {errors.website && (
                <p className="text-xs text-red-600 mt-1">{errors.website}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tags
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="saas, rwanda, seed-stage"
              className={inputClass}
            />
            {errors.tags && (
              <p className="text-xs text-red-600 mt-1">{errors.tags}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of what the startup or company builds..."
              className={inputClass}
            />
            {errors.description && (
              <p className="text-xs text-red-600 mt-1">{errors.description}</p>
            )}
          </div>

          <CompanyLogoField
            companyName={name}
            imageRef={imageRef}
            imageUrl={imageUrl}
            error={errors.image_ref}
            onSelectClick={() => setAssetModalOpen(true)}
            onClear={() => {
              setImageRef(null);
              setImageUrl(null);
            }}
          />

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving || !name.trim()} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3182ce] hover:bg-[#2c5282] rounded-md disabled:opacity-50">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEdit ? "Save Changes" : "Create Company"}</span>
            </button>
          </div>
        </form>
      </Modal>

      <AssetSelectionModal
        isOpen={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        filterType="image"
        user={user}
        currentAssetId={imageRef}
        onSelect={(asset) => {
          setImageRef(asset.id);
          setImageUrl(asset.url);
          setAssetModalOpen(false);
        }}
      />
    </>
  );
}
