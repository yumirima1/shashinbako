-- 毎週のお題と、スポットの種類。

-- 部員が足したお題。使われるのを待っている間だけここにある
create table hako.themes (
  id uuid primary key default gen_random_uuid(),
  member uuid not null references hako.members on delete cascade,
  words text not null check (char_length(words) between 1 and 24),
  at timestamptz not null default now()
);
create index themes_member on hako.themes (member);

-- 決まったお題。月曜0時（日本時間）から始まる週に1つ
create table hako.weeks (
  week date primary key,
  words text not null check (char_length(words) between 1 and 24),
  member uuid references hako.members on delete set null   -- 足した部員。用意したお題なら空
);

alter table hako.shared add column theme text not null default '' check (char_length(theme) <= 24);
alter table hako.spots add column kind text not null default '' check (char_length(kind) <= 10);
create index stamps_member on hako.stamps (member);

alter table hako.themes enable row level security;
alter table hako.weeks enable row level security;
revoke all on hako.themes, hako.weeks from public, anon, authenticated;
