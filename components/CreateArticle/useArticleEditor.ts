"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Underline from "@tiptap/extension-underline";
import Strike from "@tiptap/extension-strike";
import { checkAuthStatus, AuthResult, hasPermission } from "@/lib/auth";
import { useToast } from "@/components/Toast";
import { Category } from "@/types/category";
import type { ContentType, PartnerOption } from "@/types/idea";
import {
  JoinedArticle,
  ArticleFeedback,
  ArticleContributor,
} from "@/types/article";
import { addFeedback, markFeedbackResolved } from "@/app/actions/feedback";
import {
  addArticleContributor,
  removeArticleContributor,
  changeArticleOwner,
  fetchAllAuthors,
} from "@/app/actions/contributors";
import {
  Block,
  TOCEntry,
  convertLegacyContent,
  isSafeHttpOrRelativeUrl,
} from "@/lib/content-parser";
import {
  clearLocalDraftBackup,
  useArticleAutosaveAndHistory,
} from "./useArticleAutosaveAndHistory";

export interface Metadata {
  title: string;
  slug: string;
  seoDescription: string;
  tags: string;
  readTime: number;
  category_id: string;
  image: string | null;
  thumbnail_id: string | null;
  sponsored: boolean;
  content_type: ContentType;
  partner_id: string | null;
  scheduled_at: string | null;
}

export interface ArticleEditorProps {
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

export function useArticleEditor({
  authUser: initialAuthUser,
  article: initialArticle,
  isOwner: initialIsOwner = true,
  isAdmin: initialIsAdmin = false,
  feedback: initialFeedback = [],
  unresolvedCount: initialUnresolvedCount = 0,
  contributors: initialContributors = [],
  allAuthors: initialAllAuthors = [],
  isNewArticle: initialIsNewArticle = false,
}: ArticleEditorProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [metadata, setMetadataState] = useState<Metadata>({
    title: initialArticle?.title || "",
    slug: initialArticle?.slug || "",
    seoDescription: initialArticle?.summary || "",
    tags: initialArticle?.tags || "",
    readTime: parseInt(initialArticle?.read_time || "5") || 5,
    category_id: initialArticle?.category?.id || "",
    image: initialArticle?.image || null,
    thumbnail_id: initialArticle?.thumbnail_id || null,
    sponsored: initialArticle?.sponsored || false,
    content_type: (initialArticle?.content_type as ContentType) || "editorial",
    partner_id: initialArticle?.partner_id || null,
    scheduled_at: initialArticle?.scheduled_at || null,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [isPublished, setIsPublished] = useState(initialArticle?.status === "published");
  const [articleId, setArticleId] = useState<string | null>(initialArticle?.id || null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [partners, setPartners] = useState<PartnerOption[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingEditorImage, setUploadingEditorImage] = useState(false);
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [showInlineAssetModal, setShowInlineAssetModal] = useState(false);
  const [inlineAssetType, setInlineAssetType] = useState<"image" | "video">("image");
  const [showImageOptions, setShowImageOptions] = useState(false);
  const [showVideoOptions, setShowVideoOptions] = useState(false);
  const [editingAsset, setEditingAsset] = useState<{ type: "image" | "video"; element: any } | null>(null);
  const [assetAltText, setAssetAltText] = useState("");
  const [assetCaption, setAssetCaption] = useState("");
  const [showAssetEditModal, setShowAssetEditModal] = useState(false);
  const [authUser, setAuthUser] = useState<AuthResult | null>(initialAuthUser || null);
  const [isOwner, setIsOwner] = useState(initialIsOwner);
  const [feedback, setFeedback] = useState<ArticleFeedback[]>(initialFeedback);
  const [unresolvedCount, setUnresolvedCount] = useState(initialUnresolvedCount);
  const [newComment, setNewComment] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [showFeedbackPanel, setShowFeedbackPanel] = useState(true);
  const [isAdmin] = useState(initialIsAdmin);
  const [isNewArticle] = useState(initialIsNewArticle);
  const [contributors, setContributors] = useState<ArticleContributor[]>(initialContributors);
  const [allAuthors, setAllAuthors] = useState<{ id: string; name: string; image_url: string | null }[]>(initialAllAuthors);
  const [showTeamPanel, setShowTeamPanel] = useState(false);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(
    initialArticle?.author?.id || (initialAllAuthors.length > 0 ? initialAllAuthors[0].id : null),
  );
  const [isUpdatingOwner, setIsUpdatingOwner] = useState(false);
  const [isAddingContributor, setIsAddingContributor] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [isGeneratingSEO, setIsGeneratingSEO] = useState(false);
  const [isGeneratingArticle, setIsGeneratingArticle] = useState(false);
  const [showAIArticleModal, setShowAIArticleModal] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [parsedBlocks, setParsedBlocks] = useState<Block[]>([]);
  const [toc, setToc] = useState<TOCEntry[]>([]);
  const [articleFormat, setArticleFormat] = useState<"html" | "blocks">(
    initialArticle?.blocks && initialArticle.blocks.length > 0 ? "blocks" : "html",
  );

  const setMetadata: React.Dispatch<React.SetStateAction<Metadata>> = useCallback((updater) => {
    setMetadataState(updater);
    setHasUnsavedChanges(true);
  }, []);

  const canPublish = hasPermission(authUser, "articles.publish");
  const canReviewFeedback = isOwner || hasPermission(authUser, "feedback.review") || isAdmin;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false, underline: false, strike: false }),
      Placeholder.configure({ placeholder: "Start writing your amazing story..." }),
      Underline,
      Strike,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { class: "text-[#3182ce] underline hover:text-[#2c5282] cursor-pointer" },
      }),
      Image.configure({ HTMLAttributes: { class: "rounded-md max-w-full h-auto" } }),
    ],
    content: initialArticle?.content || "",
    immediatelyRender: false,
    editable: initialIsOwner,
    editorProps: {
      attributes: {
        class: "prose prose-lg max-w-none focus:outline-none min-h-[500px] leading-relaxed text-gray-700 px-8 py-8",
      },
    },
    onUpdate: ({ editor }) => {
      if (editor) {
        const result = convertLegacyContent(editor.getHTML());
        setParsedBlocks(result.blocks);
        setToc(result.toc);
      }
    },
  });

  const autosaveAndHistory = useArticleAutosaveAndHistory({
    articleId,
    isOwner,
    isPublished,
    isSaving,
    initialUpdatedAt: initialArticle?.updated_at,
    editor,
    metadata,
    setMetadata: setMetadataState,
    articleFormat,
    setArticleFormat,
    parsedBlocks,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    showToast,
  });

  useEffect(() => {
    if (editor && articleFormat === "blocks") {
      const result = convertLegacyContent(editor.getHTML());
      setParsedBlocks(result.blocks);
      setToc(result.toc);
    } else {
      setParsedBlocks([]);
      setToc([]);
    }
  }, [articleFormat, editor]);

  const wordCount = editor?.getText().split(/\s+/).filter(Boolean).length || 0;

  useEffect(() => {
    if (initialAuthUser) setAuthUser(initialAuthUser);
    else checkAuthStatus().then(setAuthUser);

    fetch("/api/categories")
      .then((r) => (r.ok ? r.json() : { categories: [] }))
      .then((d) => setCategories(d.categories || []))
      .catch(console.error);

    fetch("/api/partners?picker=1")
      .then((r) => (r.ok ? r.json() : { partners: [] }))
      .then((d) => setPartners(d.partners ?? []))
      .catch((e) => console.error("Failed to load partner options:", e));

    if (initialIsAdmin) fetchAllAuthors().then(setAllAuthors).catch(console.error);
  }, []);

  useEffect(() => {
    if (editor && initialArticle?.content) {
      const result = convertLegacyContent(initialArticle.content);
      setParsedBlocks(result.blocks);
      setToc(result.toc);
    }
  }, [editor, initialArticle?.content]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges && !isSaving) {
        e.preventDefault();
        e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges, isSaving]);

  useEffect(() => {
    if (editor) {
      const handleUpdate = () => {
        if (!isSaving) setHasUnsavedChanges(true);
      };
      editor.on("update", handleUpdate);
      return () => {
        editor.off("update", handleUpdate);
      };
    }
  }, [editor, isSaving]);

  const handleBackNavigation = useCallback(() => {
    if (hasUnsavedChanges && !isSaving) {
      setShowLeaveModal(true);
    } else {
      router.push("/");
    }
  }, [hasUnsavedChanges, isSaving, router]);

  const setLink = useCallback(() => {
    if (!linkUrl) return;
    if (!isSafeHttpOrRelativeUrl(linkUrl, true)) {
      showToast("warning", "Please enter a valid http(s):// or relative URL");
      return;
    }
    editor?.chain().focus().extendMarkRange("link").setLink({ href: linkUrl.trim() }).run();
    setLinkUrl("");
    setShowLinkInput(false);
  }, [editor, linkUrl, showToast]);

  const handleEditorImageUpload = useCallback(async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploadingEditorImage(true);
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = async () => {
        try {
          const response = await fetch("/api/inline-upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ file: reader.result, fileName: file.name, articleId }),
          });
          const data = await response.json();
          if (typeof data.url === "string" && isSafeHttpOrRelativeUrl(data.url, false)) {
            const safeId = String(data.assetId || "").replace(/[^a-zA-Z0-9_-]/g, "");
            editor?.chain().focus().insertContent(`<img src="${encodeURI(data.url)}" data-asset-id="${safeId}" />`).run();
          }
        } finally {
          setUploadingEditorImage(false);
        }
      };
    };
    input.click();
  }, [editor, articleId]);

  const handleEditorVideoUpload = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "video/*";
    input.onchange = (e: Event) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploadingEditorImage(true);
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = () => {
        (async () => {
          try {
            const response = await fetch("/api/inline-video-upload", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ file: reader.result, fileName: file.name, articleId }),
            });
            const data = await response.json();
            if (typeof data.url === "string" && isSafeHttpOrRelativeUrl(data.url, false)) {
              const safeId = String(data.assetId || "").replace(/[^a-zA-Z0-9_-]/g, "");
              editor?.chain().focus().insertContent(`<video src="${encodeURI(data.url)}" controls data-asset-id="${safeId}"></video>`).run();
            }
          } finally {
            setUploadingEditorImage(false);
          }
        })();
      };
    };
    input.click();
  }, [editor, articleId]);

  const handleInlineImageSelect = useCallback(() => { setInlineAssetType("image"); setShowInlineAssetModal(true); }, []);
  const handleInlineVideoSelect = useCallback(() => { setInlineAssetType("video"); setShowInlineAssetModal(true); }, []);

  const handleExistingAssetSelect = useCallback(async (assetId: string, assetUrl: string, altText?: string | null) => {
    setShowInlineAssetModal(false);
    if (!isSafeHttpOrRelativeUrl(assetUrl, false)) {
      showToast("error", "Selected asset has an invalid URL");
      return;
    }
    const safeId = assetId.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeUrl = encodeURI(assetUrl.trim());
    const safeAlt = (altText || "").replace(/"/g, "&quot;");
    if (inlineAssetType === "image") {
      editor?.chain().focus().insertContent(`<img src="${safeUrl}" alt="${safeAlt}" data-asset-id="${safeId}" />`).run();
    } else {
      editor?.chain().focus().insertContent(`<video src="${safeUrl}" controls data-asset-id="${safeId}"></video>`).run();
    }
  }, [editor, inlineAssetType, showToast]);

  const handleAssetClick = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const img = target.closest("img") as HTMLImageElement;
    const video = target.closest("video") as HTMLVideoElement;
    if (img) {
      setEditingAsset({ type: "image", element: img });
      setAssetAltText(img.getAttribute("alt") || "");
      setAssetCaption("");
      setShowAssetEditModal(true);
    } else if (video) {
      setEditingAsset({ type: "video", element: video });
      setAssetAltText("");
      setAssetCaption("");
      setShowAssetEditModal(true);
    }
  }, []);

  const updateAssetAltText = useCallback(() => {
    if (!editingAsset) return;
    if (editingAsset.type === "image") {
      editingAsset.element.setAttribute("alt", assetAltText);
      const result = convertLegacyContent(editor?.getHTML() || "");
      setParsedBlocks(result.blocks);
      setToc(result.toc);
      setHasUnsavedChanges(true);
    }
    setShowAssetEditModal(false);
    setEditingAsset(null);
  }, [editingAsset, assetAltText, editor]);

  const handleSwapAsset = useCallback(() => {
    setShowAssetEditModal(false);
    if (editingAsset?.type === "image") handleInlineImageSelect();
    else if (editingAsset?.type === "video") handleInlineVideoSelect();
  }, [editingAsset, handleInlineImageSelect, handleInlineVideoSelect]);

  const handleRemoveAsset = useCallback(() => {
    if (!editingAsset) return;
    editingAsset.element.remove();
    setHasUnsavedChanges(true);
    setShowAssetEditModal(false);
    setEditingAsset(null);
  }, [editingAsset]);

  const removeThumbnail = () => setMetadata((prev) => ({ ...prev, image: null, thumbnail_id: null }));

  const saveArticleViaApi = async (
    targetStatus: "draft" | "published",
    overrides?: { scheduled_at?: string | null; changeNote?: string },
  ) => {
    if (!authUser?.authenticated || !authUser.user) return null;
    const htmlContent = editor?.getHTML() || "";
    const authorId = isAdmin && selectedOwnerId ? selectedOwnerId : authUser.user.id;
    const blocksToSave = articleFormat === "blocks" ? parsedBlocks : null;
    const payload = {
      title: metadata.title,
      content: htmlContent,
      blocks: blocksToSave,
      image: metadata.image,
      category_id: metadata.category_id || null,
      tags: metadata.tags,
      summary: metadata.seoDescription,
      read_time: `${metadata.readTime} min`,
      status: targetStatus,
      author_id: authorId,
      author_name: authUser.user.user_metadata.full_name || null,
      thumbnail_id: metadata.thumbnail_id || null,
      sponsored: metadata.sponsored,
      content_type: metadata.content_type,
      partner_id: metadata.partner_id,
      scheduled_at: targetStatus === "published" ? null : (overrides?.scheduled_at !== undefined ? overrides.scheduled_at : metadata.scheduled_at),
      changeNote: overrides?.changeNote,
    };

    const endpoint = articleId ? `/api/articles/${articleId}` : "/api/articles";
    const method = articleId ? "PATCH" : "POST";
    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.article) {
      throw new Error(data?.error || "Failed to save article");
    }
    return data.article;
  };

  const markSavedClean = (savedId: string) => {
    clearLocalDraftBackup(articleId);
    clearLocalDraftBackup(savedId);
    setArticleId(savedId);
    setHasUnsavedChanges(false);
    autosaveAndHistory.setAutosaveStatus("saved");
    autosaveAndHistory.setLastSavedAt(
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    );
  };

  const handleSaveDraft = async () => {
    if (!metadata.title.trim()) {
      showToast("warning", "Please add a title before saving");
      return;
    }
    setIsSaving(true);
    try {
      const saved = await saveArticleViaApi(isPublished ? "published" : "draft");
      if (saved) {
        markSavedClean(saved.id);
        showToast("success", "Draft saved");
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to save draft");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSchedulePublish = async (scheduledIso: string | null) => {
    if (!canPublish) {
      showToast("error", "You do not have permission to schedule publishing");
      return;
    }
    if (!metadata.title.trim()) {
      showToast("warning", "Please add a title before scheduling");
      return;
    }
    setIsSaving(true);
    try {
      const saved = await saveArticleViaApi("draft", {
        scheduled_at: scheduledIso,
        changeNote: scheduledIso
          ? `Scheduled for ${new Date(scheduledIso).toLocaleString()}`
          : "Cleared publish schedule",
      });
      if (saved) {
        setMetadataState((prev) => ({ ...prev, scheduled_at: scheduledIso }));
        setIsPublished(false);
        markSavedClean(saved.id);
        showToast(
          "success",
          scheduledIso
            ? `Scheduled for ${new Date(scheduledIso).toLocaleString()}`
            : "Schedule cleared",
        );
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to save schedule");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!authUser?.authenticated || !authUser.user) { setShowPublishModal(false); return; }
    if (!canPublish) {
      showToast("error", "You do not have permission to publish articles");
      setShowPublishModal(false);
      return;
    }
    setIsSaving(true);
    try {
      const result = await saveArticleViaApi("published", { scheduled_at: null, changeNote: "Published article" });
      if (result) {
        setMetadataState((prev) => ({ ...prev, scheduled_at: null }));
        setIsPublished(true);
        markSavedClean(result.id);
        showToast("success", "Article published!");
        fetch(`${process.env.NEXT_PUBLIC_BASE_MAIN_APP || "https://techinika.com"}/api/push/send`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "New Article Published!",
            message: metadata.title,
            url: `${process.env.NEXT_PUBLIC_BASE_MAIN_APP || "https://techinika.com"}/${result.slug || result.id}`,
            articleId: result.id,
          }),
        }).catch(() => {});
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to publish article");
    } finally {
      setIsSaving(false);
      setShowPublishModal(false);
    }
  };

  const handleUpdate = async () => {
    if (!authUser?.authenticated || !authUser.user) { setShowUpdateModal(false); return; }
    if (isPublished && !canPublish) {
      showToast("error", "You do not have permission to update published articles");
      setShowUpdateModal(false);
      return;
    }
    setIsSaving(true);
    try {
      const result = await saveArticleViaApi(isPublished ? "published" : "draft", {
        changeNote: isPublished ? "Updated published article" : "Updated draft",
      });
      if (result) {
        markSavedClean(result.id);
        showToast("success", "Article updated!");
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to update article");
    } finally {
      setIsSaving(false);
      setShowUpdateModal(false);
    }
  };

  const handlePublishCheck = () => {
    if (!canPublish) { showToast("warning", "You do not have publish permission. Save as draft for review instead."); return; }
    if (!metadata.title.trim()) { showToast("warning", "Please add a title"); return; }
    if (!editor?.getText().trim()) { showToast("warning", "Please add some content"); return; }
    if (isNewArticle && !canReviewFeedback && !isAdmin && unresolvedCount === 0) { showToast("warning", "Please add at least one feedback comment before publishing."); return; }
    if (isOwner && !canReviewFeedback && !isAdmin && unresolvedCount > 0) { showToast("warning", `Please resolve all ${unresolvedCount} feedback item(s) before publishing.`); return; }
    setShowPublishModal(true);
  };

  const handleUpdateCheck = () => {
    if (isPublished && !canPublish) { showToast("warning", "You do not have publish permission to update live articles."); return; }
    if (!metadata.title.trim()) { showToast("warning", "Please add a title"); return; }
    if (!editor?.getText().trim()) { showToast("warning", "Please add some content"); return; }
    setShowUpdateModal(true);
  };

  const handleGenerateAIFeedback = async () => {
    if (!articleId) { showToast("warning", "Please save the article first"); return; }
    if (!authUser?.authenticated || !authUser.user) return;
    setIsGeneratingAI(true);
    try {
      const response = await fetch("/api/generate-feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId, authorId: authUser.user.id }),
      });
      if (response.ok) {
        const newFeedbacks = await response.json();
        if (newFeedbacks?.length > 0) {
          setFeedback((prev) => [...newFeedbacks, ...prev]);
          setUnresolvedCount((prev) => prev + newFeedbacks.length);
          showToast("success", `Generated ${newFeedbacks.length} AI feedback(s)!`);
        } else { showToast("info", "No feedback generated"); }
      } else { showToast("error", "Failed to generate feedback"); }
    } catch { showToast("error", "Failed to generate feedback"); }
    finally { setIsGeneratingAI(false); }
  };

  const handleGenerateSEO = async () => {
    if (!articleId) { showToast("warning", "Please save the article first"); return; }
    if (!authUser?.authenticated || !authUser.user) return;
    setIsGeneratingSEO(true);
    try {
      const response = await fetch("/api/generate-seo", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId }),
      });
      if (response.ok) {
        const data = await response.json();
        if (typeof data.tags === "string" && typeof data.description === "string") {
          setMetadata((prev) => ({ ...prev, tags: data.tags, seoDescription: data.description }));
          showToast("success", "Tags & SEO description generated!");
        } else { showToast("info", "No SEO metadata generated"); }
      } else { showToast("error", "Failed to generate SEO metadata"); }
    } catch { showToast("error", "Failed to generate SEO metadata"); }
    finally { setIsGeneratingSEO(false); }
  };

  const handleGenerateArticle = async (sourceMaterial: string) => {
    if (!sourceMaterial.trim()) { showToast("warning", "Please provide some source material"); return; }
    if (!authUser?.authenticated || !authUser.user) return;
    setIsGeneratingArticle(true);
    try {
      const response = await fetch("/api/generate-article", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceMaterial: sourceMaterial.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && typeof data.title === "string" && typeof data.body === "string") {
        setMetadata((prev) => ({ ...prev, title: data.title }));
        setArticleFormat("html");
        editor?.commands.setContent(data.body);
        setHasUnsavedChanges(true);
        setShowAIArticleModal(false);
        showToast("success", "Article generated! Review it before publishing.");
      } else {
        showToast("error", data?.error || "Failed to generate the article");
      }
    } catch {
      showToast("error", "Failed to generate the article");
    } finally { setIsGeneratingArticle(false); }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() || !authUser?.authenticated || !authUser.user || !articleId) return;
    setIsSubmittingComment(true);
    try {
      const result = await addFeedback(articleId, authUser.user.id, newComment.trim());
      if (result) { setFeedback((prev) => [result, ...prev]); setUnresolvedCount((prev) => prev + 1); setNewComment(""); }
    } finally { setIsSubmittingComment(false); }
  };

  const handleResolveFeedback = async (feedbackId: string) => {
    if (!articleId) return;
    const success = await markFeedbackResolved(feedbackId, articleId);
    if (success) {
      setFeedback((prev) => prev.map((f) => f.id === feedbackId ? { ...f, resolved: true, resolved_at: new Date().toISOString() } : f));
      setUnresolvedCount((prev) => Math.max(0, prev - 1));
    }
  };

  const handleChangeOwner = async () => {
    if (!selectedOwnerId || !articleId) return;
    setIsUpdatingOwner(true);
    try {
      const success = await changeArticleOwner(articleId, selectedOwnerId);
      if (success) router.refresh();
    } finally { setIsUpdatingOwner(false); }
  };

  const handleAddContributor = async (authorId: string) => {
    if (!articleId) return;
    setIsAddingContributor(true);
    try {
      const result = await addArticleContributor(articleId, authorId);
      if (result) setContributors((prev) => [...prev, result]);
    } finally { setIsAddingContributor(false); }
  };

  const handleRemoveContributor = async (contributorId: string) => {
    if (!articleId) return;
    const success = await removeArticleContributor(contributorId, articleId);
    if (success) setContributors((prev) => prev.filter((c) => c.id !== contributorId));
  };

  return {
    metadata, setMetadata, isSaving, showPreview, setShowPreview,
    linkUrl, setLinkUrl, showLinkInput, setShowLinkInput,
    isPublished, articleId, categories, partners,
    uploadingImage, setUploadingImage, uploadingEditorImage,
    showAssetModal, setShowAssetModal, showInlineAssetModal, setShowInlineAssetModal,
    inlineAssetType, showImageOptions, setShowImageOptions,
    showVideoOptions, setShowVideoOptions, editingAsset, setEditingAsset,
    assetAltText, setAssetAltText, assetCaption, setAssetCaption,
    showAssetEditModal, setShowAssetEditModal, authUser, isOwner, setIsOwner,
    feedback, unresolvedCount, newComment, setNewComment, isSubmittingComment,
    showFeedbackPanel, setShowFeedbackPanel, isAdmin, isNewArticle,
    contributors, allAuthors, showTeamPanel, setShowTeamPanel,
    selectedOwnerId, setSelectedOwnerId, isUpdatingOwner, isAddingContributor,
    isGeneratingAI, isGeneratingSEO, isGeneratingArticle,
    showAIArticleModal, setShowAIArticleModal,
    hasUnsavedChanges, setHasUnsavedChanges,
    showPublishModal, setShowPublishModal, showUpdateModal, setShowUpdateModal,
    showLeaveModal, setShowLeaveModal, handleBackNavigation, confirmLeave: () => router.push("/"),
    parsedBlocks, toc, articleFormat, setArticleFormat, editor, wordCount,
    setLink, handleEditorImageUpload, handleEditorVideoUpload,
    handleInlineImageSelect, handleInlineVideoSelect, handleExistingAssetSelect,
    handleAssetClick, updateAssetAltText, handleSwapAsset, handleRemoveAsset,
    removeThumbnail, handleSaveDraft, handleSchedulePublish, handlePublish, handleUpdate,
    handlePublishCheck, handleUpdateCheck, handleGenerateAIFeedback,
    handleGenerateSEO, handleGenerateArticle,
    handleSubmitComment, handleResolveFeedback, handleChangeOwner,
    handleAddContributor, handleRemoveContributor,
    canPublish, canReviewFeedback,
    ...autosaveAndHistory,
  };
}
