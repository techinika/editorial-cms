-- Granular per-author permission overrides for Techinika Editorial CMS.
--
-- Stores `{ "granted": string[], "revoked": string[] }` overrides on top of
-- each user's base `role` (`author` | `manager` | `undecided` | `reader`).
-- When NULL, the user inherits all default permissions for their role.

alter table public.authors
  add column if not exists permissions jsonb default null;

comment on column public.authors.permissions is
  'Optional JSONB object { granted: PermissionKey[], revoked: PermissionKey[] } overriding role defaults.';
