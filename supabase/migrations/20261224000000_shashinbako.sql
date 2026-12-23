-- 写真箱のデータ。
-- hako という、外から見える API（Data API）に出さない場所に置く。
-- さらに行レベルの守り（RLS）を有効にし、許可の決まりを一つも作らないので、
-- anon / authenticated の鍵では何も読めず、何も書けない。触れるのはサーバーの処理だけ。

create schema hako;
revoke all on schema hako from public;

create table hako.settings (
  id boolean primary key default true check (id),
  club_hash text not null
);

create table hako.members (
  id uuid primary key default gen_random_uuid(),
  nick text not null check (char_length(nick) between 1 and 12),
  pass_hash text,
  reset boolean not null default false,          -- 「再設定」の印
  staff boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index members_nick on hako.members (lower(nick));

create table hako.devices (
  token_hash bytea primary key,                  -- ログインの印は、元に戻せない形で持つ
  member uuid not null references hako.members on delete cascade,
  last_used date not null default current_date
);
create index devices_member on hako.devices (member);

create table hako.pins (
  id uuid primary key default gen_random_uuid(),
  member uuid not null references hako.members on delete cascade,
  path text not null unique,
  thumb_path text not null unique,
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  maybe boolean not null default false,          -- 大会に出すかも
  edited boolean not null default false,
  pinned_at timestamptz not null default now()
);
create index pins_member on hako.pins (member);

create table hako.shared (
  id uuid primary key default gen_random_uuid(),
  member uuid not null references hako.members,
  path text not null unique,
  thumb_path text not null unique,
  tags text[] not null default '{}',
  edited boolean not null default false,
  shared_at timestamptz not null default now(),
  -- 月曜0時（日本時間）に切り替わる週
  week date not null default (date_trunc('week', now() at time zone 'Asia/Tokyo'))::date,
  unique (member, week)                          -- 一人週に1枚
);
create index shared_at on hako.shared (shared_at desc);

create table hako.notes (
  id uuid primary key default gen_random_uuid(),
  photo uuid not null references hako.shared on delete cascade,
  member uuid not null references hako.members,
  words text not null check (char_length(words) between 1 and 60),
  at timestamptz not null default now()
);
create index notes_photo on hako.notes (photo);

create table hako.reports (
  id uuid primary key default gen_random_uuid(),
  photo uuid not null references hako.shared on delete cascade,
  why text not null check (char_length(why) between 1 and 200),
  done boolean not null default false,
  at timestamptz not null default now()
);
create index reports_open on hako.reports (photo) where not done;

create table hako.contests (
  id uuid primary key default gen_random_uuid(),
  member uuid not null references hako.members,
  name text not null check (char_length(name) between 1 and 60),
  ends date not null,
  theme text not null default '' check (char_length(theme) <= 60),
  url text not null check (url ~ '^https?://' and char_length(url) <= 500),
  tags text[] not null default '{}'
);

create table hako.stamps (
  contest uuid references hako.contests on delete cascade,
  member uuid references hako.members on delete cascade,
  at timestamptz not null default now(),
  primary key (contest, member)
);

create table hako.spots (
  id uuid primary key default gen_random_uuid(),
  member uuid not null references hako.members,
  name text not null check (char_length(name) between 1 and 30),
  note text not null default '' check (char_length(note) <= 80),
  lat double precision not null check (lat between 33.41 and 33.74),
  lon double precision not null check (lon between 130.04 and 130.53)
);

create table hako.log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  member uuid references hako.members on delete set null,
  what text not null
);

-- 続けて間違えた回数。相手の番号は、鍵を混ぜて元に戻せない形にしてから入れる
create table hako.tries (
  key text primary key,
  n int not null default 0,
  until timestamptz,
  at timestamptz not null default now()
);

-- 消すと決めた写真ファイル。消し終わるまで覚えておき、消し忘れを防ぐ
create table hako.trash (path text primary key, at timestamptz not null default now());

-- 留められるのは10枚まで。処理の書き間違いがあっても、ここで必ず止まる
create function hako.pin_limit() returns trigger language plpgsql set search_path = '' as $$
begin
  perform 1 from hako.members where id = new.member for update;
  if (select count(*) from hako.pins where member = new.member) >= 10 then
    raise exception 'pin_limit' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger pin_limit before insert on hako.pins for each row execute function hako.pin_limit();

-- 係の最後の一人は、外すことも止めることもできない
create function hako.last_staff() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.staff and old.active and not (new.staff and new.active) then
    perform pg_advisory_xact_lock(7316);
    if not exists (select 1 from hako.members where staff and active and id <> old.id) then
      raise exception 'last_staff' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
create trigger last_staff before update on hako.members for each row execute function hako.last_staff();

do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'hako' loop
    execute format('alter table hako.%I enable row level security', t.tablename);
  end loop;
end $$;
revoke all on all tables in schema hako from public, anon, authenticated;
revoke all on all functions in schema hako from public, anon, authenticated;

-- 写真ファイルの置き場所。公開しない。見せる時は、サーバーが短い時間で切れるリンクを作る
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 307200, array['image/jpeg']);
