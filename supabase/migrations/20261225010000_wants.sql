-- スポットの「行きたい」印。付けた本人にだけ見せる
create table hako.wants (
  spot uuid references hako.spots on delete cascade,
  member uuid references hako.members on delete cascade,
  at timestamptz not null default now(),
  primary key (spot, member)
);
create index wants_member on hako.wants (member);
alter table hako.wants enable row level security;
revoke all on hako.wants from public, anon, authenticated;
