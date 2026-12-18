"use client";

import React, { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import Modal from "@/components/Modal";

interface AddAuthorModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    id: string;
    name: string;
    username?: string;
    title?: string;
    role: string;
    isAdmin?: boolean;
    active?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export default function AddAuthorModal({
  open,
  onClose,
  onCreate,
}: AddAuthorModalProps) {
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [title, setTitle] = useState("");
  const [role, setRole] = useState("author");
  const [isAdmin, setIsAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setId("");
    setName("");
    setUsername("");
    setTitle("");
    setRole("author");
    setIsAdmin(false);
    setError(null);
  };

  const handleClose = () => {
    if (saving) return;
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await onCreate({
        id: id.trim(),
        name: name.trim(),
        username: username.trim() || undefined,
        title: title.trim() || undefined,
        role,
        isAdmin,
        active: true,
      });
      if (res.ok) {
        reset();
        onClose();
      } else {
        setError(res.error || "Could not add team member");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Add Team Member"
      className="bg-white rounded-lg border border-slate-200 shadow-xl w-full max-w-lg mx-4 overflow-hidden"
    >
      <form onSubmit={handleSubmit}>
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <UserPlus className="w-5 h-5 text-[#3182ce]" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Add Team Member</h2>
            <p className="text-xs text-slate-500">
              Link an authenticated Techinika account to the editorial roster.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Auth User UUID *
            </label>
            <input
              type="text"
              required
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Username
              </label>
              <input
                type="text"
                maxLength={80}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="janedoe"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Base Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
              >
                <option value="author">Writer</option>
                <option value="manager">Chief Editor</option>
                <option value="undecided">Undecided</option>
                <option value="reader">Reader</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Editorial Title
              </label>
              <input
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Senior Tech Reporter"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              className="rounded border-slate-300 text-[#3182ce] focus:ring-[#3182ce]"
            />
            <span>Grant full Administrator access (all privileges)</span>
          </label>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200/70 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3182ce] hover:bg-[#2c5282] rounded-md transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Add Member
          </button>
        </div>
      </form>
    </Modal>
  );
}
