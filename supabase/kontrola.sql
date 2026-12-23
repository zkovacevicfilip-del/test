-- Kontrola ochrany výzkumné databáze aplikace (projekt aero-pozice). Jen čte, nic nemění.
-- Spouští ji správce v Supabase, projekt aero-pozice: https://supabase.com/dashboard/project/mtkxpqvrlvwicnnraevw/sql/new
-- (SQL Editor -> New query) -> vlož celý soubor -> Run.
-- Každý řádek je jeden bod ochrany: ok = true znamená v pořádku, detail říká proč.
-- Vypíše jen nastavení a souhrnná čísla, nikdy data jezdců.
-- Pravidla, která kontroluje, nastavuje supabase/schema.sql. Test: tests/bezpecnost.js.

with
tab as (select to_regclass('public.submissions') as t),
objekty as (
  select c.oid, quote_ident(c.relname) as nazev, c.relkind, c.relrowsecurity as rls,
         has_any_column_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE')
           or has_table_privilege('anon', c.oid, 'DELETE,TRUNCATE')
           or has_any_column_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE')
           or has_table_privilege('authenticated', c.oid, 'DELETE,TRUNCATE') as pristupna
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
),
anon_funkce as (
  select p.proname as nazev
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and (has_function_privilege('anon', p.oid, 'EXECUTE')
    or has_function_privilege('authenticated', p.oid, 'EXECUTE') and p.proname not in ('get_my_data', 'delete_my_data'))
),
definer as (
  select p.proname as nazev
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
),
sloupce as (
  select string_agg(a.attname, ', ' order by a.attnum) as zapis
  from pg_attribute a, tab
  where a.attrelid = tab.t and a.attnum > 0 and not a.attisdropped and has_column_privilege('anon', tab.t, a.attnum, 'INSERT')
),
pravidla as (
  select string_agg(polname || ' (' || case polcmd when 'a' then 'vkládání' when 'r' then 'čtení' when 'w' then 'změna'
           when 'd' then 'mazání' else 'vše' end || ')', ', ') as seznam,
         bool_and(polcmd = 'a') as jen_vkladani
  from pg_policy, tab where polrelid = tab.t
),
limit_fn as (
  select coalesce(string_agg(prosrc, ' '), '') as kod
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'limit_submissions'
),
tvar_fn as (
  select coalesce(string_agg(prosrc, ' '), '') as kod
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'submission_json_ok'
),
limity as (
  select case when to_regclass('public.limity') is null then null else (xpath('/table/row/t/text()',
    query_to_xml('select string_agg(nazev || '' '' || hodnota, '', '' order by nazev) as t from public.limity where nazev not like ''ucty%''', false, false, '')))[1]::text end as t
),
pocet as (
  select
    case when to_regclass('auth.users') is null then null else
      (xpath('/table/row/n/text()', query_to_xml('select count(*) as n from auth.users', false, false, '')))[1]::text::bigint end as ucty,
    case when to_regclass('storage.buckets') is null then null else
      (xpath('/table/row/n/text()', query_to_xml('select count(*) as n from storage.buckets', false, false, '')))[1]::text::bigint end as buckety,
    case when to_regclass('storage.buckets') is null then null else
      (xpath('/table/row/n/text()', query_to_xml('select count(*) as n from storage.buckets where public', false, false, '')))[1]::text::bigint end as verejne_buckety
),
body(poradi, bod, ok, detail) as (
  select 0, 'Běží nejnovější pravidla (supabase/schema.sql z 23. 12. 2026)',
    (select kod like '%scale(%' from tvar_fn),
    case when (select kod like '%scale(%' from tvar_fn) then 'ano' else 'NE: spusť znovu celý soubor supabase/schema.sql' end
  union all
  select 1, 'Tabulka submissions má zapnutá pravidla přístupu (RLS)',
    coalesce((select relrowsecurity from pg_class, tab where oid = tab.t), false),
    case when (select t from tab) is null then 'tabulka chybí' else 'RLS ' ||
      case when (select relrowsecurity from pg_class, tab where oid = tab.t) then 'zapnuté' else 'vypnuté' end end
  union all
  select 2, 'Aplikace (role anon) smí do submissions jen vkládat',
    coalesce((select has_any_column_privilege('anon', t, 'INSERT') and not has_any_column_privilege('anon', t, 'SELECT,UPDATE')
      and not has_table_privilege('anon', t, 'DELETE,TRUNCATE') from tab), false),
    coalesce((select concat_ws(', ',
      case when has_any_column_privilege('anon', t, 'INSERT') then 'vkládat ano' else 'vkládat ne' end,
      case when has_any_column_privilege('anon', t, 'SELECT') then 'číst ANO' end,
      case when has_any_column_privilege('anon', t, 'UPDATE') then 'měnit ANO' end,
      case when has_table_privilege('anon', t, 'DELETE,TRUNCATE') then 'mazat ANO' end) from tab), 'tabulka chybí')
  union all
  select 3, 'Aplikace nesmí zapsat čas ani číslo řádku (jen device_id, kind, schema_ver, data)',
    coalesce((select zapis from sloupce) = 'device_id, kind, schema_ver, data', false),
    'smí zapsat: ' || coalesce((select zapis from sloupce), 'nic')
  union all
  select 4, 'Pravidla přístupu dovolují jen vkládání',
    coalesce((select jen_vkladani from pravidla), false),
    coalesce((select seznam from pravidla), 'žádné pravidlo')
  union all
  select 5, 'Přihlášení (role authenticated) do submissions nesmí nic',
    coalesce((select not (has_any_column_privilege('authenticated', t, 'SELECT,INSERT,UPDATE')
      or has_table_privilege('authenticated', t, 'DELETE,TRUNCATE')) from tab), false),
    coalesce((select case when has_any_column_privilege('authenticated', t, 'SELECT,INSERT,UPDATE')
      or has_table_privilege('authenticated', t, 'DELETE,TRUNCATE') then 'má nějaké právo' else 'žádná práva' end from tab), 'tabulka chybí')
  union all
  select 6, 'Všechny tabulky ve schématu public mají zapnuté RLS',
    not exists (select 1 from objekty where relkind in ('r', 'p') and not rls),
    coalesce('bez RLS: ' || (select string_agg(nazev, ', ' order by nazev) from objekty where relkind in ('r', 'p') and not rls), 'všechny mají RLS')
  union all
  select 7, 'Jiné tabulky a pohledy v public nejsou přístupné z internetu',
    not exists (select 1 from objekty o, tab where o.pristupna and o.oid is distinct from tab.t),
    coalesce('přístupné: ' || (select string_agg(o.nazev, ', ' order by o.nazev) from objekty o, tab where o.pristupna and o.oid is distinct from tab.t), 'žádné')
  union all
  select 8, 'Z internetu jde spustit jen get_my_data a delete_my_data',
    not exists (select 1 from anon_funkce where nazev not in ('get_my_data', 'delete_my_data')),
    'smí: ' || coalesce((select string_agg(distinct nazev, ', ') from anon_funkce), 'nic')
  union all
  select 9, 'Funkce s právy vlastníka mají pevnou cestu (search_path)',
    not exists (select 1 from definer),
    coalesce('bez search_path: ' || (select string_agg(nazev, ', ') from definer), 'všechny mají')
  union all
  select 10, 'Limit zápisů (trigger limit_submissions) je zapnutý',
    exists (select 1 from pg_trigger, tab where tgrelid = tab.t and tgname = 'limit_submissions' and tgenabled = 'O'),
    case when exists (select 1 from pg_trigger, tab where tgrelid = tab.t and tgname = 'limit_submissions' and tgenabled = 'O') then 'zapnutý' else 'chybí nebo je vypnutý' end
  union all
  select 11, 'Limity 50 za den ze zařízení, 600 za hodinu, 5000 za den, 300 MB, stažení 50 MB za den, jen čísla a souhlas',
    coalesce((select t from limity) = 'stazeni_mb_den 50, tabulka_mb 300, zapisy_den 5000, zapisy_hodina 600, zapisy_zarizeni_den 50', false)
      and (select kod like '%submission_json_ok%' and kod like '%consent%' from limit_fn),
    coalesce((select t from limity), 'tabulka limity chybí') || (select concat_ws('', case when kod not like '%submission_json_ok%' then ', jen čísla CHYBÍ' end,
      case when kod not like '%consent%' then ', souhlas CHYBÍ' end) from limit_fn)
  union all
  select 12, 'Tabulka submissions je pod stropem 300 MB',
    coalesce((select pg_total_relation_size(t) from tab) <= 300 * 1024 * 1024, false),
    coalesce(round((select pg_total_relation_size(t) from tab) / 1048576.0, 2) || ' MB z 300 MB', 'tabulka chybí')
  union all
  select 13, 'Úložiště souborů (Storage) nemá veřejný bucket',
    coalesce((select verejne_buckety from pocet) = 0, true),
    coalesce((select buckety from pocet) || ' bucketů, z toho ' || (select verejne_buckety from pocet) || ' veřejných', 'Storage v databázi není')
  union all
  select 14, 'V Supabase Auth nejsou účty (aplikace účty nemá)',
    coalesce((select ucty from pocet) = 0, true),
    coalesce((select ucty from pocet) || ' účtů', 'Auth v databázi není')
  union all
  select 15, 'Realtime nevysílá změny tabulky submissions',
    not exists (select 1 from pg_publication_tables where schemaname = 'public' and tablename = 'submissions'),
    coalesce('vysílá v: ' || (select string_agg(pubname, ', ') from pg_publication_tables where schemaname = 'public' and tablename = 'submissions'), 'nevysílá')
)
select poradi, bod, ok, detail from body order by poradi;
