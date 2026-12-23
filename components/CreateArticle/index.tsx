"use client";

import React, { useEffect } from "react";
import { EditorContent } from "@tiptap/react";
import { RotateCcw, X } from "lucide-react";
import { ArticleFeedback, ArticleContributor, JoinedArticle } from "@/types/article";
import { AuthResult } from "@/lib/auth";
import { blocksToHtml, sanitizeHtml } from "@/lib/content-parser";
import { useArticleEditor } from "./useArticleEditor";
import EditorHeader from "./EditorHeader";
import EditorToolbar from "./EditorToolbar";
import MetadataSidebar from "./MetadataSidebar";
import FeedbackPanel from "./FeedbackPanel";
import TeamPanel from "./TeamPanel";
import EditorModals from "./EditorModals";

interface ArticleEditorProps {
  authUser?: AuthResult;
  article?: JoinedArticle;
  isOwner?: boolean;
  isAdmin?: boolean;
  feedback?: ArticleFeedback[];
  unresolvedCount?: number;
  contributors?: ArticleContributor[];
  allAuthors?: { id: string; name: string; image_url: string | null }[];
  isNewArticle?: boolean;
}

export default function ArticleEditor(props: ArticleEditorProps) {
  const editor = useArticleEditor(props);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".relative")) {
        editor.setShowImageOptions(false);
        editor.setShowVideoOptions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const el = editor.editor?.view.dom;
    if (el) el.addEventListener("click", editor.handleAssetClick);
    return () => {
      if (el) el.removeEventListener("click", editor.handleAssetClick);
    };
  }, [editor.editor, editor.handleAssetClick]);

  const wordCount = editor.editor?.getText().split(/\s+/).filter(Boolean).length || 0;

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30">
      <EditorHeader
        metadata={editor.metadata}
        setMetadata={editor.setMetadata}
        wordCount={wordCount}
        initialAuthorName={props.article?.author?.name}
        isOwner={editor.isOwner}
        isPublished={editor.isPublished}
        articleId={editor.articleId}
        articleFormat={editor.articleFormat}
        setArticleFormat={editor.setArticleFormat}
        unresolvedCount={editor.unresolvedCount}
        showTeamPanel={editor.showTeamPanel}
        setShowTeamPanel={editor.setShowTeamPanel}
        isAdmin={editor.isAdmin}
        showFeedbackPanel={editor.showFeedbackPanel}
        setShowFeedbackPanel={editor.setShowFeedbackPanel}
        feedbackCount={editor.feedback.length}
        showPreview={editor.showPreview}
        setShowPreview={editor.setShowPreview}
        isSaving={editor.isSaving}
        autosaveStatus={editor.autosaveStatus}
        lastSavedAt={editor.lastSavedAt}
        hasUnsavedChanges={editor.hasUnsavedChanges}
        canPublish={editor.canPublish}
        authUser={editor.authUser}
        onBackClick={editor.handleBackNavigation}
        onOpenHistory={editor.openHistoryModal}
        onSaveDraft={editor.handleSaveDraft}
        onPublishCheck={editor.handlePublishCheck}
        onUpdateCheck={editor.handleUpdateCheck}
      />

      {editor.localRecoveryDraft && (
        <div className="flex items-center justify-between gap-4 px-6 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
          <span>
            Unsaved local draft backup found from{" "}
            {new Date(editor.localRecoveryDraft.savedAt).toLocaleString()}.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={editor.applyLocalRecovery}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded"
            >
              <RotateCcw className="w-3 h-3" />
              Restore Draft
            </button>
            <button
              type="button"
              onClick={editor.dismissLocalRecovery}
              className="p-1 text-amber-700 hover:bg-amber-100 rounded"
              aria-label="Dismiss local draft"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {editor.isOwner && (
        <EditorToolbar
          editor={editor.editor}
          uploadingEditorImage={editor.uploadingEditorImage}
          showImageOptions={editor.showImageOptions}
          showVideoOptions={editor.showVideoOptions}
          showLinkInput={editor.showLinkInput}
          linkUrl={editor.linkUrl}
          onLinkUrlChange={editor.setLinkUrl}
          onSetLink={editor.setLink}
          onToggleLinkInput={() => editor.setShowLinkInput(!editor.showLinkInput)}
          onToggleImageOptions={() => editor.setShowImageOptions(!editor.showImageOptions)}
          onToggleVideoOptions={() => editor.setShowVideoOptions(!editor.showVideoOptions)}
          onUploadImage={editor.handleEditorImageUpload}
          onUploadVideo={editor.handleEditorVideoUpload}
          onInlineImageSelect={editor.handleInlineImageSelect}
          onInlineVideoSelect={editor.handleInlineVideoSelect}
          onOpenAIArticleModal={() => editor.setShowAIArticleModal(true)}
        />
      )}

      <div className="flex flex-1 overflow-hidden">
        <MetadataSidebar
          metadata={editor.metadata}
          setMetadata={editor.setMetadata}
          categories={editor.categories}
          uploadingImage={editor.uploadingImage}
          isOwner={editor.isOwner}
          isAdmin={editor.isAdmin}
          allAuthors={editor.allAuthors}
          selectedOwnerId={editor.selectedOwnerId}
          setSelectedOwnerId={editor.setSelectedOwnerId}
          authUser={editor.authUser}
          setShowAssetModal={editor.setShowAssetModal}
          removeThumbnail={editor.removeThumbnail}
          isGeneratingSEO={editor.isGeneratingSEO}
          handleGenerateSEO={editor.handleGenerateSEO}
          partners={editor.partners}
          canPublish={editor.canPublish}
          isPublished={editor.isPublished}
          isSaving={editor.isSaving}
          onSchedulePublish={editor.handleSchedulePublish}
        />

        <main className={`flex-1 overflow-y-auto p-8 pb-32 ${editor.showFeedbackPanel && !editor.isOwner ? "pr-80" : ""}`}>
          <div className="max-w-3xl mx-auto">
            {editor.showPreview ? (
              <div className="bg-white rounded-md shadow-sm border border-gray-200 p-12 min-h-[500px]">
                <h1 className="text-4xl font-bold text-gray-900 mb-8">
                  {editor.metadata.title || "Untitled Article"}
                </h1>
                {editor.metadata.image && (
                  <img src={editor.metadata.image} className="w-full h-64 object-cover rounded-md mb-8" alt="Thumbnail" />
                )}
                <div
                  className="prose prose-lg max-w-none"
                  dangerouslySetInnerHTML={{
                    __html:
                      editor.articleFormat === "blocks" && editor.parsedBlocks.length > 0
                        ? blocksToHtml(editor.parsedBlocks, {})
                        : sanitizeHtml(editor.editor?.getHTML() || ""),
                  }}
                />
              </div>
            ) : (
              <div className="bg-white shadow-sm border border-gray-200 rounded-md overflow-hidden">
                {editor.metadata.image && (
                  <div className="relative w-full h-40 bg-gray-50 border-b border-gray-100">
                    <img src={editor.metadata.image} className="w-full h-full object-cover" alt="Thumbnail" />
                  </div>
                )}
                <EditorContent editor={editor.editor} className="min-h-[500px]" />
              </div>
            )}
          </div>
        </main>

        {editor.showFeedbackPanel && (
          <FeedbackPanel
            feedback={editor.feedback}
            unresolvedCount={editor.unresolvedCount}
            newComment={editor.newComment}
            setNewComment={editor.setNewComment}
            isSubmittingComment={editor.isSubmittingComment}
            isOwner={editor.isOwner}
            canReview={editor.canReviewFeedback}
            isGeneratingAI={editor.isGeneratingAI}
            handleSubmitComment={editor.handleSubmitComment}
            handleGenerateAIFeedback={editor.handleGenerateAIFeedback}
            handleResolveFeedback={editor.handleResolveFeedback}
          />
        )}

        {editor.showTeamPanel && (editor.isOwner || editor.isAdmin) && (
          <TeamPanel
            isOwner={editor.isOwner}
            isAdmin={editor.isAdmin}
            article={props.article}
            contributors={editor.contributors}
            allAuthors={editor.allAuthors}
            selectedOwnerId={editor.selectedOwnerId}
            setSelectedOwnerId={editor.setSelectedOwnerId}
            isUpdatingOwner={editor.isUpdatingOwner}
            handleChangeOwner={editor.handleChangeOwner}
            handleAddContributor={editor.handleAddContributor}
            handleRemoveContributor={editor.handleRemoveContributor}
          />
        )}
      </div>

      <EditorModals editor={editor} />
    </div>
  );
}
