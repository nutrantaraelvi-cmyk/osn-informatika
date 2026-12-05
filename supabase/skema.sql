begin;

create table if not exists public.progres (
  kode text primary key check (char_length(kode) >= 20),
  data jsonb not null,
  diubah timestamptz not null default now()
);

alter table public.progres enable row level security;
revoke all on table public.progres from public, anon, authenticated;

create or replace function public.ambil_progres(p_kode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_kode is null or char_length(p_kode) < 20 then
    raise exception 'Kode sinkron minimal 20 karakter.' using errcode = '22023';
  end if;

  return (select data from public.progres where kode = p_kode);
end;
$$;

create or replace function public.simpan_progres(p_kode text, p_data jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  waktu timestamptz;
begin
  if p_kode is null or char_length(p_kode) < 20 then
    raise exception 'Kode sinkron minimal 20 karakter.' using errcode = '22023';
  end if;

  insert into public.progres (kode, data)
  values (p_kode, p_data)
  on conflict (kode) do update
    set data = excluded.data, diubah = now()
  returning diubah into waktu;

  return waktu;
end;
$$;

revoke all on function public.ambil_progres(text) from public, anon, authenticated;
revoke all on function public.simpan_progres(text, jsonb) from public, anon, authenticated;
grant execute on function public.ambil_progres(text) to anon;
grant execute on function public.simpan_progres(text, jsonb) to anon;

commit;
