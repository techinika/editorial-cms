"use client";

import React, { useState, useEffect, useCallback, ChangeEvent } from "react";
import { X, Loader2, Check, Upload, FileText, Image, Video, File } from "lucide-react";
import Modal from "@/components/Modal";
import { Asset, AssetType } from "@/types/asset";
import { useToast } from "@/components/Toast";
import { AuthResult } from "@/lib/auth";

interface AssetEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset?: Asset | null;
  user?: AuthResult;
  onSave: (newAsset: Asset) => void;
}

export default function AssetEditModal({ isOpen, onClose, asset, onSave }: AssetEditModalProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(asset);

  const [formName, setFormName] = useState(asset?.name || "");
  const [formUrl, setFormUrl] = useState<string>(asset?.url || "");
  const [formType, setFormType] = useState<AssetType>(asset?.type || "image");
  const [formAltText, setFormAltText] = useState<string>(asset?.alt_text || "");
  const [formLoading, setFormLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedAssetId, setUploadedAssetId] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<{
    name: string;
    url: string;
    type: AssetType;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormName(asset?.name || "");
      setFormUrl(asset?.url || "");
      setFormType(asset?.type || "image");
      setFormAltText(asset?.alt_text || "");
      setSelectedFile(null);
      setUploadedAssetId(null);
      setPreviewAsset(null);
      setShowPreviewModal(false);
    }
  }, [isOpen, asset]);

  const resetForm = useCallback(() => {
    setFormName("");
    setFormUrl("");
    setFormType("image");
    setFormAltText("");
    setSelectedFile(null);
    setUploadedAssetId(null);
    setPreviewAsset(null);
    setShowPreviewModal(false);
    setFormLoading(false);
    setUploading(false);
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setPreviewAsset(null);
      setShowPreviewModal(false);
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewAsset({
        name: file.name,
        url: reader.result as string,
        type: file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "doc",
      });
      setShowPreviewModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleFileUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    try {
      const fileType: AssetType = selectedFile.type.startsWith("image/")
        ? "image"
        : selectedFile.type.startsWith("video/")
          ? "video"
          : "doc";

      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(selectedFile);
      });

      const response = await fetch("/api/inline-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file: dataUrl,
          fileName: selectedFile.name,
          fileType,
          folder: "/assets",
          altText: formAltText.trim() || undefined,
        }),
      });
      const data = await response.json();

      if (response.ok && data.url) {
        setUploadedAssetId(data.assetId || null);
        setFormUrl(data.url);
        if (!formName.trim()) {
          setFormName(selectedFile.name.split(".").slice(0, -1).join(".") || selectedFile.name);
        }
        setFormType(fileType);
        showToast("success", "File uploaded! Review alt text and save.");
        setShowPreviewModal(false);
      } else {
        showToast("error", data.error || "Failed to upload file.");
      }
    } catch {
      showToast("error", "Error uploading file.");
    } finally {
      setUploading(false);
    }
  };

  const confirmAssetSave = async () => {
    if (!formName.trim() || !formUrl.trim()) {
      showToast("warning", "Name and URL are required.");
      return;
    }

    setFormLoading(true);
    try {
      const payload = {
        name: formName.trim(),
        url: formUrl.trim(),
        type: formType,
        alt_text: formType === "image" ? formAltText.trim() || null : null,
      };

      const targetId = isEditing ? asset?.id : uploadedAssetId;
      const endpoint = targetId ? `/api/assets/${targetId}` : "/api/assets";
      const method = targetId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.asset) {
        onSave(data.asset);
        resetForm();
        showToast("success", `Asset ${isEditing ? "updated" : "saved"} successfully!`);
        onClose();
      } else {
        showToast("error", data?.error || `Failed to ${isEditing ? "update" : "save"} asset.`);
      }
    } finally {
      setFormLoading(false);
    }
  };

  if (!isOpen) return null;

  const getFileIcon = (type: AssetType) => {
    switch (type) {
      case "image": return <Image className="w-12 h-12 text-blue-500" />;
      case "video": return <Video className="w-12 h-12 text-purple-500" />;
      case "doc": return <FileText className="w-12 h-12 text-orange-500" />;
      default: return <File className="w-12 h-12 text-gray-500" />;
    }
  };

  return (
    <Modal open={isOpen} onClose={onClose} title={isEditing ? "Edit Asset" : "Add New Asset"} className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">{isEditing ? "Edit Asset" : "Add New Asset"}</h3>
        <button type="button" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-md">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="assetName" className="block text-sm font-medium text-gray-700">Asset Name</label>
          <input type="text" id="assetName" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Enter asset name" className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 text-sm" disabled={uploading || formLoading} />
        </div>
        <div>
          <label htmlFor="assetUrl" className="block text-sm font-medium text-gray-700">Asset URL</label>
          <input type="text" id="assetUrl" value={formUrl} onChange={(e) => setFormUrl(e.target.value)} placeholder="Enter asset URL or upload file" className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 text-sm" disabled={uploading || formLoading} />
        </div>
        <div>
          <label htmlFor="assetType" className="block text-sm font-medium text-gray-700">Asset Type</label>
          <select id="assetType" value={formType} onChange={(e) => setFormType(e.target.value as AssetType)} className="mt-1 block w-full py-2 px-3 text-sm border border-gray-300 rounded-md" disabled={uploading || formLoading}>
            <option value="image">Image</option>
            <option value="video">Video</option>
            <option value="doc">Document</option>
          </select>
        </div>

        {formType === "image" && (
          <div>
            <label htmlFor="assetAltText" className="block text-sm font-medium text-gray-700">
              Alt Text <span className="text-xs text-gray-400 font-normal">(recommended for SEO &amp; accessibility)</span>
            </label>
            <input
              type="text"
              id="assetAltText"
              value={formAltText}
              onChange={(e) => setFormAltText(e.target.value)}
              maxLength={300}
              placeholder="Describe what appears in this image"
              className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 text-sm"
              disabled={uploading || formLoading}
            />
          </div>
        )}

        <div className="border-t border-gray-200 pt-4">
          <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700">Upload File (Optional)</label>
          <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
            <div className="space-y-1 text-center">
              <Upload className="mx-auto h-10 w-10 text-gray-400" />
              <div className="flex text-sm text-gray-600 justify-center">
                <label htmlFor="file-upload" className="relative cursor-pointer font-medium text-[#3182ce] hover:text-[#2c5282]">
                  <span>Upload a file</span>
                  <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} disabled={uploading || formLoading} />
                </label>
              </div>
              <p className="text-xs text-gray-500">
                {selectedFile ? selectedFile.name : "PNG, JPG, GIF, MP4, PDF up to 10MB"}
              </p>
            </div>
          </div>
        </div>

        {showPreviewModal && previewAsset && (
          <Modal open onClose={() => setShowPreviewModal(false)} title="Confirm Upload" className="bg-white rounded-lg p-6 shadow-xl max-w-sm mx-auto text-center">
            <h4 className="text-lg font-semibold mb-3">Confirm Upload</h4>
            <div className="mb-4 flex items-center justify-center">
              {previewAsset.type === "image" && <img src={previewAsset.url} alt={previewAsset.name} className="max-w-full max-h-48 rounded-md" />}
              {previewAsset.type === "video" && <video src={previewAsset.url} controls className="max-w-full max-h-48 rounded-md" />}
              {previewAsset.type === "doc" && <div className="flex items-center justify-center h-40 w-40 bg-gray-100 rounded-md">{getFileIcon("doc")}</div>}
            </div>
            <p className="text-sm font-medium mb-4 truncate">{previewAsset.name}</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setShowPreviewModal(false)} className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="button" onClick={handleFileUpload} disabled={uploading} className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-md hover:bg-[#2c5282] disabled:opacity-50 text-sm font-medium">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Upload
              </button>
            </div>
          </Modal>
        )}

        <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
          <button type="button" onClick={() => { resetForm(); onClose(); }} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md text-sm font-medium">Cancel</button>
          <button
            type="button"
            onClick={confirmAssetSave}
            disabled={Boolean(formLoading || uploading || (selectedFile && !formUrl))}
            className="flex items-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-md hover:bg-[#2c5282] text-sm font-medium disabled:opacity-50"
          >
            {formLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {isEditing ? "Save Changes" : "Save Asset"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
