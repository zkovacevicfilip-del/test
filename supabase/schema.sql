-- Databáze wattCOUNTS: tabulka pro anonymní čísla z aplikace, pravidla přístupu a limity proti zahlcení.
--
-- Jak spustit: Supabase -> projekt -> SQL Editor -> New query -> vlož celý soubor -> Run.
-- Když Supabase upozorní na „destructive operations“, potvrď Run this query: skript jen
-- maže a znovu zakládá vlastní pravidla a limity, data nemaže.
-- Skript jde spustit opakovaně. Úplně dole se musí ukázat „Ochrana je zapnutá“.
--
-- Stejný soubor je v repozitáři wattIF (databaze/schema.sql) i v repozitáři aplikace (supabase/schema.sql)
-- a patří do obou projektů Supabase. Co hlídá:
--   1) Nové tabulky a funkce nejsou automaticky přístupné z internetu (role anon a authenticated).
--   2) Zápisy jdou po jednom, takže limity nejde obejít mnoha souběžnými požadavky.
--   3) Limit na objem stažení vlastních dat za den. Smazání vlastních dat nesmí zablokovat nikdo cizí.
--   4) Limity jsou na jednom místě v tabulce public.limity a jdou změnit bez úpravy funkcí.
--
-- Proč limity: kdokoli zná adresu databáze a veřejný klíč (jsou v kódu aplikace). Bez limitů by bot
-- mohl poslat milion řádků, zaplnit 500 MB tarifu zdarma nebo vyčerpat 5 GB přenosu za měsíc.
-- Tarif zdarma se nikdy neplatí, ale databáze by přestala fungovat i skutečným jezdcům.
-- Limity drží zahlcení v mezích: při útoku se zápisy na chvíli zastaví, data ani peníze se neztratí.

-- ---------------------------------------------------------------------------
-- 1) Nové tabulky a funkce nejsou automaticky veřejné.
--    Supabase jinak dává rolím anon a authenticated práva ke všemu novému ve schématu public
--    a PostgreSQL dovolí každému spustit každou novou funkci.
-- ---------------------------------------------------------------------------
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- 2) Tabulka pro data z aplikace (stejná jako v aplikaci).
-- ---------------------------------------------------------------------------
create table if not exists public.submissions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device_id uuid not null,
  kind text not null check (kind in ('position', 'cda', 'power', 'area')),
  schema_ver int not null default 1 check (schema_ver between 1 and 100),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 16000)
);
create index if not exists submissions_created_at_idx on public.submissions (created_at);
create index if not exists submissions_device_created_idx on public.submissions (device_id, created_at);

-- Aplikace (role anon) smí jen vkládat. Číst a mazat může jen vlastník projektu v Supabase,
-- jezdec svoje data jen přes funkce níže a jen se znalostí svého náhodného ID zařízení.
alter table public.submissions enable row level security;
revoke all on public.submissions from anon, authenticated;
grant insert (device_id, kind, schema_ver, data) on public.submissions to anon;
drop policy if exists "anonymni zapis" on public.submissions;
create policy "anonymni zapis" on public.submissions for insert to anon with check (true);

-- ---------------------------------------------------------------------------
-- 3) Limity na jednom místě. Změna limitu: update public.limity set hodnota = 100 where nazev = '…';
--    Opakované spuštění skriptu změněné hodnoty nepřepíše.
-- ---------------------------------------------------------------------------
create table if not exists public.limity (
  nazev text primary key,
  hodnota bigint not null check (hodnota > 0),
  popis text not null
);
alter table public.limity enable row level security;
revoke all on public.limity from anon, authenticated;
insert into public.limity (nazev, hodnota, popis) values
  ('zapisy_zarizeni_den', 50, 'Zápisů za den z jednoho zařízení'),
  ('zapisy_hodina', 600, 'Zápisů za hodinu celkem'),
  ('zapisy_den', 5000, 'Zápisů za den celkem'),
  ('tabulka_mb', 300, 'Největší velikost tabulky submissions v MB (tarif zdarma má 500 MB na celou databázi)'),
  ('stazeni_mb_den', 50, 'Kolik MB vlastních dat se smí stáhnout za den celkem (tarif zdarma má 5 GB přenosu za měsíc)')
on conflict (nazev) do update set popis = excluded.popis;
-- Do 23. 12. 2026 tu byl limit volání za hodinu celkem: 60 volání s vymyšleným ID zablokovalo smazání dat všem jezdcům.
delete from public.limity where nazev = 'volani_hodina';

-- Počítadla pro limity funkcí: jen název, okno a číslo, žádné ID zařízení ani adresa IP.
create table if not exists public.pocitadla (
  nazev text not null,
  okno timestamptz not null,
  hodnota bigint not null default 0,
  primary key (nazev, okno)
);
alter table public.pocitadla enable row level security;
revoke all on public.pocitadla from anon, authenticated;

create or replace function public.limit_hodnota(p_nazev text, p_vychozi bigint)
returns bigint
language sql stable security definer set search_path = public, pg_catalog as $$
  select coalesce((select hodnota from public.limity where nazev = p_nazev), p_vychozi);
$$;

-- Přičte k počítadlu a odmítne, když by překročilo strop. Při odmítnutí se přičtení vrátí,
-- takže počítadlo zůstane na stropu a další pokusy se odmítají až do dalšího okna.
create or replace function public.zapocitej(p_nazev text, p_okno timestamptz, p_kolik bigint, p_strop bigint)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare n bigint;
begin
  delete from public.pocitadla where okno < now() - interval '3 days';
  insert into public.pocitadla as p (nazev, okno, hodnota) values (p_nazev, p_okno, p_kolik)
    on conflict (nazev, okno) do update set hodnota = p.hodnota + excluded.hodnota
    returning p.hodnota into n;
  if n > p_strop then
    raise exception 'Služba je dočasně přetížená, zkuste to později';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4) Kontrola obsahu (stejná jako v aplikaci): jen čísla, ano/ne a krátké hodnoty bez mezer.
--    Volný text, HTML, odkazy ani e-maily databáze nepřijme.
-- ---------------------------------------------------------------------------
create or replace function public.submission_json_ok(j jsonb, depth int default 0)
returns boolean
language plpgsql immutable set search_path = pg_catalog as $$
declare k text; v jsonb; n int := 0;
begin
  if depth > 6 then return false; end if;
  case jsonb_typeof(j)
    when 'object' then
      for k, v in select * from jsonb_each(j) loop
        n := n + 1;
        if n > 64 or k !~ '^[A-Za-z0-9_]{1,32}$' or not public.submission_json_ok(v, depth + 1) then
          return false;
        end if;
      end loop;
      return true;
    when 'array' then
      if jsonb_array_length(j) > 500 then return false; end if;
      for v in select * from jsonb_array_elements(j) loop
        if not public.submission_json_ok(v, depth + 1) then return false; end if;
      end loop;
      return true;
    when 'string' then
      return (j #>> '{}') ~ '^[0-9A-Za-z._:áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ-]{0,40}$';
    when 'number' then
      -- Číslo jako 1e-16000 zabere pár bajtů, ale vypíše se 16 tisíci nulami: řádek o 410 B by se stahoval jako 15 MB.
      return abs((j #>> '{}')::numeric) <= 1e9 and scale((j #>> '{}')::numeric) <= 100;
    else
      return true; -- true, false, null
  end case;
end $$;

-- ---------------------------------------------------------------------------
-- 5) Limit zápisů: obsah, souhlas, 50 za den ze zařízení, 600 za hodinu a 5000 za den celkem,
--    tabulka nejvýš 300 MB. Zámek pustí zápisy po jednom, takže souběžné požadavky limit nepřelezou.
--    Hlášky jsou stejné jako v aplikaci, aplikace je ukazuje jezdci.
-- ---------------------------------------------------------------------------
create or replace function public.limit_submissions() returns trigger
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  -- Velikost dřív než tvar: procházení 1 MB čísel zaměstná server na 3 s.
  if pg_column_size(new.data) >= 16000 then
    raise exception 'Data jsou moc velká';
  end if;
  if not public.submission_json_ok(new.data) then
    raise exception 'Data mají nečekaný tvar (povolená jsou jen čísla a krátké hodnoty)';
  end if;
  if jsonb_typeof(new.data -> 'consent') is distinct from 'object'
     or coalesce(new.data -> 'consent' ->> 'v', '') !~ '^\d{4}-\d{2}-\d{2}$'
     or coalesce(new.data -> 'consent' ->> 'at', '') !~ '^\d{4}-\d{2}-\d{2}T' then
    raise exception 'Chybí záznam o souhlasu se sdílením';
  end if;
  perform pg_advisory_xact_lock(hashtext('wattif.submissions'));
  if (select count(*) from public.submissions
      where device_id = new.device_id and created_at > now() - interval '1 day')
     >= public.limit_hodnota('zapisy_zarizeni_den', 50) then
    raise exception 'Příliš mnoho odeslání za den';
  end if;
  if (select count(*) from public.submissions where created_at > now() - interval '1 hour')
       >= public.limit_hodnota('zapisy_hodina', 600)
     or (select count(*) from public.submissions where created_at > now() - interval '1 day')
       >= public.limit_hodnota('zapisy_den', 5000)
     or pg_total_relation_size('public.submissions'::regclass)
       > public.limit_hodnota('tabulka_mb', 300) * 1024 * 1024 then
    raise exception 'Služba je dočasně přetížená, zkuste to později';
  end if;
  return new;
end $$;
drop trigger if exists limit_submissions on public.submissions;
create trigger limit_submissions before insert on public.submissions
  for each row execute function public.limit_submissions();

-- ---------------------------------------------------------------------------
-- 6) Práva jezdce (čl. 15, 17 a 20 GDPR): stažení a smazání vlastních dat podle náhodného
--    ID zařízení, které má jen jezdec. Volá je stránka Zásad ochrany osobních údajů.
--    Stažení má limit 50 MB za den celkem. Smazání limit nemá: smazat jde jen to, co je uložené.
-- ---------------------------------------------------------------------------
create or replace function public.get_my_data(p_device uuid)
returns setof public.submissions
language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare bajty bigint;
begin
  -- Objem odpovědi: data jako text JSON, jak odejdou ze serveru, a zhruba 200 B na ostatní sloupce.
  select coalesce(sum(octet_length(s.data::text) + 200), 0) into bajty from public.submissions s where s.device_id = p_device;
  if bajty > 0 then
    perform public.zapocitej('stazeni_bajty', date_trunc('day', now()), bajty,
                             public.limit_hodnota('stazeni_mb_den', 50) * 1024 * 1024);
  end if;
  return query select * from public.submissions where device_id = p_device order by created_at;
end $$;

create or replace function public.delete_my_data(p_device uuid)
returns integer
language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare n integer;
begin
  delete from public.submissions where device_id = p_device;
  get diagnostics n = row_count;
  return n;
end $$;

-- Pomocné funkce nesmí nikdo volat přímo, funkce pro práva jezdce jen aplikace (role anon).
revoke all on function public.limit_hodnota(text, bigint) from public, anon, authenticated;
revoke all on function public.zapocitej(text, timestamptz, bigint, bigint) from public, anon, authenticated;
revoke all on function public.submission_json_ok(jsonb, int) from public, anon, authenticated;
revoke all on function public.limit_submissions() from public, anon, authenticated;
revoke all on function public.get_my_data(uuid) from public, anon, authenticated;
revoke all on function public.delete_my_data(uuid) from public, anon, authenticated;
grant execute on function public.get_my_data(uuid) to anon;
grant execute on function public.delete_my_data(uuid) to anon;

-- ---------------------------------------------------------------------------
-- Kontrola na úplný konec: po spuštění celého souboru se dole ukáže „Ochrana je zapnutá“.
-- Když se ukáže jen „Success. No rows returned“, nespustil se celý soubor.
-- Podrobnou kontrolu dělá databaze/dotazy/kontrola.sql.
-- ---------------------------------------------------------------------------
select case when
    (select relrowsecurity from pg_class where oid = 'public.submissions'::regclass)
    and exists (select 1 from pg_trigger where tgname = 'limit_submissions'
                and tgrelid = 'public.submissions'::regclass and tgenabled = 'O')
    and (select count(*) from public.limity) >= 5
    and has_any_column_privilege('anon', 'public.submissions', 'INSERT')
    and not has_any_column_privilege('anon', 'public.submissions', 'SELECT')
    and not has_table_privilege('anon', 'public.limity', 'SELECT')
    and not has_function_privilege('anon', 'public.zapocitej(text,timestamptz,bigint,bigint)', 'EXECUTE')
  then 'Ochrana je zapnutá' else 'Chyba: něco chybí, napiš Claudovi' end as vysledek;
