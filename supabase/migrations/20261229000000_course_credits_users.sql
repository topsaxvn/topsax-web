-- TOPSAX: mua khóa học bằng credit, và trang quản lý người dùng của admin
--
-- Chạy MỘT LẦN trong Supabase SQL Editor, SAU 20261228000000_practice_songs.sql.
-- Cả file nằm trong một transaction.
--
-- Khóa học có thêm giá bằng credit, đi cùng giá tiền: học viên chuyển khoản như
-- cũ, hoặc trả bằng credit. credits = 0: không bán bằng credit. Khóa có giá tiền
-- 0đ vẫn là khóa miễn phí (20261113000000_free_course.sql), không cần credit.

begin;

alter table public.courses
  add column credits integer not null default 0 check (credits between 0 and 1000000);

-- course = mở khóa học bằng credit
alter table public.credit_ledger drop constraint credit_ledger_kind_check;
alter table public.credit_ledger
  add constraint credit_ledger_kind_check check (kind in ('topup', 'song', 'course', 'admin'));

-- p_credits là giá người mua đang nhìn thấy: giá đã đổi thì từ chối.
-- Trả về số credit còn lại. Bấm hai lần cũng chỉ trừ một lần.
create or replace function public.buy_course_with_credits(p_course uuid, p_credits integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_course public.courses;
  v_balance integer;
begin
  if v_uid is null then
    raise exception 'Cần đăng nhập để mua khóa học.' using errcode = '42501';
  end if;
  select * into v_course from public.courses where id = p_course and status = 'published';
  if not found then
    raise exception 'Khóa học chưa mở bán.' using errcode = 'P0002';
  end if;
  if v_course.price <= 0 or v_course.credits <= 0 then
    raise exception 'Khóa học này không bán bằng credit.' using errcode = 'P0001';
  end if;

  insert into public.course_enrollments (course_id, user_id, note)
  values (p_course, v_uid, 'Mua bằng ' || v_course.credits || ' credit')
  on conflict (course_id, user_id) do nothing;
  if not found then
    return coalesce((select balance from public.credit_wallets where user_id = v_uid), 0);
  end if;

  if v_course.credits <> p_credits then
    raise exception 'Giá khóa học vừa đổi thành % credit. Hãy tải lại trang.', v_course.credits using errcode = 'P0001';
  end if;
  -- (không đủ credit: lỗi, và dòng course_enrollments vừa ghi cũng bị hủy theo)
  v_balance := public.move_credits(v_uid, -v_course.credits, 'course', v_course.title);
  -- đơn chuyển khoản đang chờ của khóa này không cần nữa
  update public.course_orders set status = 'cancelled'
   where course_id = p_course and user_id = v_uid and status = 'pending';
  return v_balance;
end;
$$;

revoke all on function public.buy_course_with_credits(uuid, integer) from public, anon;
grant execute on function public.buy_course_with_credits(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Admin: người dùng
-- ---------------------------------------------------------------------------
-- (thay cho danh sách chỉ gồm người đã có ví credit)
drop function public.admin_credit_users();

create or replace function public.admin_list_users(p_query text default '', p_limit integer default 50, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  full_name text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  is_admin boolean,
  balance integer,
  courses integer,
  songs integer,
  -- tổng tiền đã chuyển khoản (mua khóa học và nạp credit)
  paid numeric,
  -- tổng số người khớp ô tìm, để chia trang
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- "Nguyễn Văn" và "nguyen van" tìm ra như nhau; email giữ nguyên các dấu . @ _
  v_text text := lower(trim(coalesce(p_query, '')));
  v_name text := public.vn_ascii_upper(p_query);
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới xem được.' using errcode = '42501';
  end if;
  return query
  with found as (
    select u.id, u.email::text as email, u.created_at, u.last_sign_in_at,
           coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), ''), '') as full_name
      from auth.users u
  )
  select f.id, f.email, f.full_name, f.created_at, f.last_sign_in_at,
         exists (select 1 from public.admin_users a where a.user_id = f.id),
         coalesce((select w.balance from public.credit_wallets w where w.user_id = f.id), 0),
         (select count(*)::integer from public.course_enrollments e where e.user_id = f.id),
         (select count(*)::integer from public.practice_purchases p where p.user_id = f.id),
         coalesce((select sum(o.amount) from public.course_orders o where o.user_id = f.id and o.status = 'paid'), 0)
           + coalesce((select sum(o.amount) from public.credit_orders o where o.user_id = f.id and o.status = 'paid'), 0),
         count(*) over ()
    from found f
   where v_text = ''
      or position(v_text in lower(coalesce(f.email, ''))) > 0
      or (v_name <> '' and position(v_name in public.vn_ascii_upper(f.full_name)) > 0)
   order by f.created_at desc, f.id
   limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

-- Mọi thứ của một người, cho trang chi tiết; không có người này thì trả về null
create or replace function public.admin_user_detail(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới xem được.' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'user_id', u.id,
      'email', coalesce(u.email, ''),
      'full_name', coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), ''), ''),
      'created_at', u.created_at,
      'last_sign_in_at', u.last_sign_in_at,
      'is_admin', exists (select 1 from public.admin_users a where a.user_id = u.id),
      'balance', coalesce((select w.balance from public.credit_wallets w where w.user_id = u.id), 0),
      'courses', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', c.id, 'title', c.title, 'note', e.note, 'created_at', e.created_at, 'total_days', c.total_days,
                 -- ngày đã xong: mọi bài bắt buộc trong ngày đều có tiến độ (như admin_course_students)
                 'days_done', (
                   select count(*) from public.course_lessons l
                    where l.course_id = c.id
                      and exists (select 1 from public.course_items i where i.lesson_id = l.id and i.kind <> 'bonus')
                      and not exists (
                        select 1 from public.course_items i
                         where i.lesson_id = l.id and i.kind <> 'bonus'
                           and not exists (select 1 from public.course_item_progress p where p.item_id = i.id and p.user_id = u.id)
                      ))
               ) order by e.created_at desc)
          from public.course_enrollments e
          join public.courses c on c.id = e.course_id
         where e.user_id = u.id), '[]'::jsonb),
      'songs', coalesce((
        select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'artist', s.artist, 'credits', p.credits, 'created_at', p.created_at)
                 order by p.created_at desc)
          from public.practice_purchases p
          join public.practice_songs s on s.id = p.song_id
         where p.user_id = u.id), '[]'::jsonb),
      'ledger', coalesce((
        select jsonb_agg(to_jsonb(x) order by x.id desc)
          from (select l.id, l.delta, l.balance_after, l.kind, l.note, l.created_at
                  from public.credit_ledger l where l.user_id = u.id order by l.id desc limit 100) x), '[]'::jsonb),
      'orders', coalesce((
        select jsonb_agg(to_jsonb(x) order by x.created_at desc)
          from (
            select o.id, o.code, c.title as item, o.amount, o.status, o.paid_by, o.created_at, o.paid_at
              from public.course_orders o join public.courses c on c.id = o.course_id where o.user_id = u.id
            union all
            select o.id, o.code, o.credits || ' credit', o.amount, o.status, o.paid_by, o.created_at, o.paid_at
              from public.credit_orders o where o.user_id = u.id
             order by created_at desc limit 100
          ) x), '[]'::jsonb)
    )
      from auth.users u
     where u.id = p_user
  );
end;
$$;

-- Tặng / gỡ một bài luyện. Không đụng tới credit: cần trả lại thì cộng riêng.
create or replace function public.admin_set_practice_song(p_user uuid, p_song uuid, p_open boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới mở khóa được.' using errcode = '42501';
  end if;
  if p_open then
    insert into public.practice_purchases (user_id, song_id, credits)
    values (p_user, p_song, 0)
    on conflict (user_id, song_id) do nothing;
  else
    delete from public.practice_purchases where user_id = p_user and song_id = p_song;
  end if;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_list_users(text, integer, integer)', 'admin_user_detail(uuid)', 'admin_set_practice_song(uuid, uuid, boolean)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

commit;
