"use client";

import React from "react";
import ConfirmModal from "@/components/ConfirmModal";
import AssetSelectionModal from "@/components/AssetSelectionModal";
import AssetEditModal from "./AssetEditModal";
import AIGenerateArticleModal from "./AIGenerateArticleModal";
import VersionHistoryModal from "./VersionHistoryModal";
import type { useArticleEditor } from "./useArticleEditor";

type EditorState = ReturnType<typeof useArticleEditor>;

export default function EditorModals({ editor }: { editor: EditorState }) {
  return (
    <>
      <ConfirmModal
        open={editor.showPublishModal}
        onClose={() => editor.setShowPublishModal(false)}
        onConfirm={editor.handlePublish}
        title="Publish Article"
        message={`Are you sure you want to publish "${editor.metadata.title}"?`}
        confirmLabel="Publish"
        type="info"
        loading={editor.isSaving}
      />

      <ConfirmModal
        open={editor.showUpdateModal}
        onClose={() => editor.setShowUpdateModal(false)}
        onConfirm={editor.handleUpdate}
        title="Update Article"
        message={`Are you sure you want to update "${editor.metadata.title}"?`}
        confirmLabel="Update"
        type="info"
        loading={editor.isSaving}
      />

      <ConfirmModal
        open={editor.showLeaveModal}
        onClose={() => editor.setShowLeaveModal(false)}
        onConfirm={editor.confirmLeave}
        title="Unsaved Changes"
        message="You have unsaved changes in this editor. Leave without saving?"
        confirmLabel="Leave Editor"
        type="warning"
      />

      <VersionHistoryModal
        open={editor.showHistoryModal}
        onClose={() => editor.setShowHistoryModal(false)}
        articleId={editor.articleId}
        canEdit={editor.isOwner}
        revisions={editor.revisions}
        loading={editor.revisionsLoading}
        tableMissing={editor.revisionsTableMissing}
        onRestore={editor.handleRestoreRevision}
        onSaveCheckpoint={editor.handleSaveCheckpoint}
      />

      <AssetSelectionModal
        isOpen={editor.showAssetModal}
        onClose={() => editor.setShowAssetModal(false)}
        onSelect={(asset) => {
          editor.setMetadata((prev) => ({ ...prev, image: asset.url, thumbnail_id: asset.id }));
          editor.setShowAssetModal(false);
        }}
        user={editor.authUser || undefined}
      />

      <AssetSelectionModal
        isOpen={editor.showInlineAssetModal}
        onClose={() => editor.setShowInlineAssetModal(false)}
        onSelect={(asset) => editor.handleExistingAssetSelect(asset.id, asset.url, asset.alt_text)}
        user={editor.authUser || undefined}
        filterType={editor.inlineAssetType}
      />

      {editor.showAssetEditModal && editor.editingAsset && (
        <AssetEditModal
          editingAsset={editor.editingAsset}
          assetAltText={editor.assetAltText}
          setAssetAltText={editor.setAssetAltText}
          assetCaption={editor.assetCaption}
          setAssetCaption={editor.setAssetCaption}
          handleRemoveAsset={editor.handleRemoveAsset}
          handleSwapAsset={editor.handleSwapAsset}
          updateAssetAltText={editor.updateAssetAltText}
          onClose={() => {
            editor.setShowAssetEditModal(false);
            editor.setEditingAsset(null);
          }}
        />
      )}

      <AIGenerateArticleModal
        open={editor.showAIArticleModal}
        onClose={() => editor.setShowAIArticleModal(false)}
        isGenerating={editor.isGeneratingArticle}
        onGenerate={editor.handleGenerateArticle}
      />
    </>
  );
}
