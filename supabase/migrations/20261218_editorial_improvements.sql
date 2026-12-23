-- Editorial CMS improvements migration:
-- 1) Article version history & rollback (public.article_revisions)
-- 2) Scheduled publishing support on public.articles (scheduled_at, updated_at)
-- 3) Image alt text on public.assets (alt_text)

-- ── 1. articles: scheduled_at & updated_at ──────────────────────────────────
alter table public.articles
  add column if not exists scheduled_at timestamptz null,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_articles_scheduled_at
  on public.articles (scheduled_at)
  where status = 'draft' and scheduled_at is not null;

-- ── 2. assets: alt_text ─────────────────────────────────────────────────────
alter table public.assets
  add column if not exists alt_text text null;

-- ── 3. article_revisions ────────────────────────────────────────────────────
create table if not exists public.article_revisions (
  id              uuid primary key default gen_random_uuid(),
  article_id      uuid not null references public.articles (id) on delete cascade,
  revision_number integer not null,
  title           text not null,
  content         text not null,
  blocks          jsonb null,
  summary         text null,
  tags            text null,
  status          text null,
  category_id     uuid null references public.categories (id) on delete set null,
  thumbnail_id    uuid null references public.assets (id) on delete set null,
  image           text null,
  read_time       text null,
  change_note     text null,
  edited_by       uuid null references public.authors (id) on delete set null,
  edited_by_name  text null,
  created_at      timestamptz not null default now(),
  constraint article_revisions_article_rev_unique unique (article_id, revision_number)
);

create index if not exists idx_article_revisions_article_created
  on public.article_revisions (article_id, created_at desc);

create index if not exists idx_article_revisions_edited_by
  on public.article_revisions (edited_by)
  where edited_by is not null;

alter table public.article_revisions enable row level security;

revoke all on public.article_revisions from anon, authenticated;
grant all on public.article_revisions to service_role;
