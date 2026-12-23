-- Hides the original file names of photos and videos from visitors. A file name can contain a child's name.
-- WAIT before running this: the website version that asks for single columns (pull request 13) must have been
-- live for at least 10 minutes. Older copies of the page ask for every column, are refused and show no photos.
-- To go back: grant select on public.media_assets to anon;
-- Safe to run more than once. Everything happens together: if any part fails, nothing is changed.
begin;

-- 1. Display names that are only a copy of the file name
-- Migration 004 filled them in that way, and visitors can read display names. They now show the category, as new
-- uploads do. Names typed by an administrator stay, and the file name itself stays in the filename column.
-- The activity log records every photo as usual; the extra line says why.
with renamed as (
  update public.media_assets set display_name = category
  where display_name = filename
  returning id
)
insert into public.admin_activity_logs(action, table_name, summary, created_at)
select 'update', 'media_assets',
  format('Database update 011: %s display names that were copies of file names now show the category.', count(*)),
  clock_timestamp()
from renamed
having count(*) > 0;

-- 2. What visitors may read: the columns the website shows, and the two it filters and sorts by
revoke all on public.media_assets from anon;
grant select (display_name, caption, alt_text, category, media_type, public_url, is_published, created_at)
  on public.media_assets to anon;

commit;
