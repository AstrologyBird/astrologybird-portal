-- Open questions: anyone with an account asks (shown without their name), listed readers answer
-- for free. Each answer shows the reader's profile, so a good answer can turn into a booking.
-- Server-only tables: RLS on, no policies (the app reads and writes with the secret key).

create table if not exists public.questions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null default 'other' check (topic in ('love', 'work', 'self', 'other')),
  body text not null check (char_length(body) between 15 and 600),
  lang text not null default 'en' check (lang in ('en', 'nl')),
  status text not null default 'live' check (status in ('live', 'hidden')),
  notify boolean not null default true,
  notified_at timestamptz,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists questions_live_idx on public.questions (status, created_at desc);
create index if not exists questions_user_idx on public.questions (user_id, created_at desc);
alter table public.questions enable row level security;

create table if not exists public.question_answers (
  id bigint generated always as identity primary key,
  question_id bigint not null references public.questions (id) on delete cascade,
  reader_id uuid not null references public.readers (id) on delete cascade,
  body text not null check (char_length(body) between 40 and 2000),
  status text not null default 'live' check (status in ('live', 'hidden')),
  created_at timestamptz not null default now(),
  unique (question_id, reader_id)
);
create index if not exists question_answers_q_idx on public.question_answers (question_id, created_at);
alter table public.question_answers enable row level security;

-- Readers get at most one e-mail a day about new questions, and can stop it with one click.
alter table public.reader_private add column if not exists question_mail boolean not null default true;
alter table public.reader_private add column if not exists questions_mailed_at timestamptz;
