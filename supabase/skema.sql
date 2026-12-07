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

  -- Batas anti-penyalahgunaan: kunci anon terlihat di aplikasi, jadi siapa pun
  -- bisa memanggil fungsi ini. Batasi ukuran data dan jumlah kode sinkron
  -- (aplikasi ini untuk satu orang) agar kuota database tidak bisa dibanjiri.
  if p_data is null or pg_column_size(p_data) > 5 * 1024 * 1024 then
    raise exception 'Data progres kosong atau lebih dari 5 MB.' using errcode = '22023';
  end if;

  -- Kunci transaksi agar dua kode baru yang datang bersamaan tidak lolos batas.
  perform pg_advisory_xact_lock(hashtext('progres_batas_kode'));
  if not exists (select 1 from public.progres where kode = p_kode)
     and (select count(*) from public.progres) >= 3 then
    raise exception 'Batas 3 kode sinkron tercapai. Hapus kode lama di Supabase dulu.' using errcode = '22023';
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
