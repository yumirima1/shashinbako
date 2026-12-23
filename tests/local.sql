-- 手元で試す時だけ使う、Supabase の代わりの下ごしらえ
drop schema if exists hako, storage cascade; drop role if exists anon, authenticated;
create role anon; create role authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
