import { Author } from "./author";
import { Category } from "./category";
import { Asset } from "./asset";
import type { ContentType } from "./idea";

export type ArticleStatus = "draft" | "published" | "cancelled";

export type BlockType = "paragraph" | "heading" | "image" | "quote" | "code" | "list" | "link" | "video";

export type Block = {
  id: string;
  type: BlockType;
  content: string;
  level?: number;
  assetId?: string | null;
  language?: string;
  url?: string;
  href?: string;
};

export type TOCEntry = {
  slug: string;
  level: number;
  title: string;
};

export type Article = {
  id: string;
  lang: string;
  created_at: string;
  title: string;
  slug: string;
  author_id: string | null;
  category_id: string | null;
  date: string | null;
  read_time: string | null;
  image: string | null;
  content: string;
  blocks: Block[] | null;
  table_of_contents: TOCEntry[] | null;
  tags: string | null;
  summary: string | null;
  views: number;
  status: ArticleStatus | null;
  ai_summary: string | null;
  feedback: string | null;
  featured_images: string | null;
  sources: string | null;
  author_name: string | null;
  drafted_at: string | null;
  published_at: string | null;
  published_by: string | null;
  thumbnail_id: string | null;
  sponsored: boolean | null;
  /** Internal editorial classification. NOT the public `sponsored` badge. */
  content_type: ContentType;
  /** Who the piece came from, if anyone. */
  partner_id: string | null;
  scheduled_at?: string | null;
  updated_at?: string | null;
};

export interface JoinedArticle extends Omit<
  Article,
  "author_id" | "category_id"
> {
  author: Author | null;
  category: Category | null;
  thumbnailAsset: Asset | null;
  hasPendingActivity?: boolean;
}

export interface ArticleFormData {
  title: string;
  slug?: string;
  content: string;
  blocks?: Block[] | null;
  image?: string | null;
  category_id?: string | null;
  tags?: string;
  summary?: string;
  read_time?: string;
  lang?: string;
  status?: ArticleStatus;
  author_id?: string | null;
  author_name?: string | null;
  date?: string | null;
  drafted_at?: string | null;
  feedback?: string | null;
  published_at?: string | null;
  published_by?: string | null;
  thumbnail_id?: string | null;
  sponsored?: boolean;
  content_type?: ContentType;
  partner_id?: string | null;
  scheduled_at?: string | null;
}

export interface ArticleFeedback {
  id: string;
  created_at: string;
  author_id: string;
  article_id: string;
  feedback_content: string;
  resolved: boolean;
  resolved_at: string | null;
  ai_generated: boolean;
  author?: {
    name: string | null;
    image_url: string | null;
  } | null;
}

export interface ArticleContributor {
  id: string;
  article_id: string;
  author_id: string;
  contribution_type?: string;
  author?: {
    name: string | null;
    image_url: string | null;
  } | null;
}

export interface Comment {
  id: string;
  created_at: string | null;
  user_id: string;
  article_id: string;
  message: string;
  status: string;
  read: boolean | null;
  user?: {
    id: string;
    nickname: string | null;
  } | null;
  article?: {
    id: string;
    title: string;
    slug: string;
  } | null;
}

export interface ArticlePendingActivity {
  articleId: string;
  unreadComments: number;
  unresolvedFeedback: number;
}

export interface ArticleRevision {
  id: string;
  article_id: string;
  revision_number: number;
  title: string;
  content: string;
  blocks: Block[] | null;
  summary: string | null;
  tags: string | null;
  status: ArticleStatus | string | null;
  category_id: string | null;
  thumbnail_id: string | null;
  image: string | null;
  read_time: string | null;
  change_note: string | null;
  edited_by: string | null;
  edited_by_name: string | null;
  created_at: string;
}
