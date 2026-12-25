-- Progreso: una fila por usuario, solo accesible por su dueño.
create table if not exists public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
create policy "ver lo mio" on public.progress for select using (auth.uid() = user_id);
create policy "crear lo mio" on public.progress for insert with check (auth.uid() = user_id);
create policy "editar lo mio" on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Uso diario de la IA por usuario (sin políticas: solo lo toca el servidor).
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
