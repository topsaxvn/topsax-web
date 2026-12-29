-- TOPSAX: luyện theo từng bài hát, mở khóa bằng credit
--
-- Chạy MỘT LẦN trong Supabase SQL Editor, SAU các file 202611xx trước.
-- Cả file nằm trong một transaction: lỗi giữa chừng thì không có gì thay đổi.
--
-- Cách hoạt động:
--   - Mỗi bài có giá riêng tính bằng credit và số ô nhịp đầu tập thử miễn phí.
--     Giá 0 credit: ai cũng tập được cả bài.
--   - Màn hình tập gọi open_practice_song(). Người chưa mở khóa CHỈ nhận được
--     phần tập thử (bản nhạc và nhạc đệm đã cắt sẵn), không nhận phần còn lại.
--   - Học viên nạp credit bằng chuyển khoản QR như mua khóa học: cùng loại mã
--     TS......, cùng điện thoại báo có, cùng địa chỉ /api/thanh-toan/bao-co.
--     Hàm record_bank_payment() được thay bằng bản nhận cả hai loại đơn; phần
--     xử lý đơn khóa học giữ nguyên.
--   - Số dư chỉ thay đổi trong các hàm ở file này, mỗi lần đều ghi một dòng
--     vào credit_ledger.

begin;

-- ---------------------------------------------------------------------------
-- Bài luyện
-- ---------------------------------------------------------------------------
create table public.practice_songs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (title <> ''),
  artist text not null default '',
  -- bài cảm âm tương ứng (songs.id; bảng đó thuộc dự án virtual-piano nên không đặt khóa ngoại)
  cam_am_id text,
  credits integer not null default 0 check (credits between 0 and 100000),
  free_bars integer not null default 8 check (free_bars >= 0),
  bars integer not null default 0 check (bars >= 0),
  has_audio boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index practice_songs_cam_am_id_idx on public.practice_songs (cam_am_id) where cam_am_id is not null;

-- Nội dung: chỉ admin đọc thẳng được; học viên nhận qua open_practice_song()
create table public.practice_song_content (
  song_id uuid primary key references public.practice_songs (id) on delete cascade,
  score jsonb not null,
  -- [[tick, giây], ...]: vị trí của bản nhạc trong bản thu; null khi nhạc đệm là MIDI trong bản nhạc
  anchors jsonb,
  audio_path text,
  -- phần tập thử, cắt sẵn lúc lưu
  free_score jsonb,
  free_anchors jsonb,
  free_audio_path text,
  updated_at timestamptz not null default now()
);

create table public.practice_purchases (
  user_id uuid not null references auth.users (id) on delete cascade,
  song_id uuid not null references public.practice_songs (id) on delete restrict,
  credits integer not null check (credits >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create index practice_purchases_song_id_idx on public.practice_purchases (song_id);

-- ---------------------------------------------------------------------------
-- Credit
-- ---------------------------------------------------------------------------
create table public.credit_wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null check (delta <> 0),
  balance_after integer not null check (balance_after >= 0),
  -- topup = nạp tiền, song = mở khóa bài, admin = admin cộng / trừ
  kind text not null check (kind in ('topup', 'song', 'admin')),
  note text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);

create index credit_ledger_user_id_idx on public.credit_ledger (user_id, id desc);

create table public.credit_packs (
  id uuid primary key default gen_random_uuid(),
  credits integer not null check (credits > 0),
  price numeric(12, 0) not null check (price > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.credit_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^TS[A-HJKMNP-Z2-9]{6}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  buyer_name text not null default '',
  credits integer not null check (credits > 0),
  amount numeric(12, 0) not null check (amount > 0),
  transfer_note text not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  paid_at timestamptz,
  paid_by text not null default '',
  created_at timestamptz not null default now()
);

create index credit_orders_user_id_idx on public.credit_orders (user_id, created_at desc);
create unique index credit_orders_one_pending_idx on public.credit_orders (user_id, credits, amount) where status = 'pending';

alter table public.bank_payments
  add column credit_order_id uuid references public.credit_orders (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Quyền
-- ---------------------------------------------------------------------------
alter table public.practice_songs enable row level security;
alter table public.practice_song_content enable row level security;
alter table public.practice_purchases enable row level security;
alter table public.credit_wallets enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.credit_packs enable row level security;
alter table public.credit_orders enable row level security;

-- Tập được cả bài: admin, người đã mở khóa (kể cả khi bài đã gỡ), hoặc bài 0 credit đang đăng
create or replace function public.can_play_practice_song(p_song uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or exists (select 1 from public.practice_purchases where song_id = p_song and user_id = auth.uid())
    or exists (select 1 from public.practice_songs where id = p_song and status = 'published' and credits = 0);
$$;

revoke all on function public.can_play_practice_song(uuid) from public;
grant execute on function public.can_play_practice_song(uuid) to anon, authenticated;

create policy "read published practice songs"
  on public.practice_songs for select
  to anon, authenticated
  using (status = 'published' or public.can_play_practice_song(id));

create policy "admin manage practice songs"
  on public.practice_songs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "admin manage practice content"
  on public.practice_song_content for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Các bảng tiền: người dùng chỉ ĐỌC của mình, không ai ghi thẳng (kể cả admin)
create policy "read own purchases"
  on public.practice_purchases for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "read own wallet"
  on public.credit_wallets for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "read own ledger"
  on public.credit_ledger for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "read own credit orders"
  on public.credit_orders for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "read active packs"
  on public.credit_packs for select
  to anon, authenticated
  using (is_active or public.is_admin());

create policy "admin manage packs"
  on public.credit_packs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Kho nhạc đệm (Storage): <id bài>/full-*.mp3 và <id bài>/free-*.mp3
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('luyen-bai', 'luyen-bai', false, 31457280, array['audio/mpeg'])
on conflict (id) do nothing;

-- Đường dẫn có đang là phần tập thử của một bài đang đăng, hoặc cả bài của người có quyền
create or replace function public.can_read_practice_audio(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or exists (
      select 1
        from public.practice_song_content c
        join public.practice_songs s on s.id = c.song_id
       where (c.free_audio_path = p_path and s.status = 'published')
          or (c.audio_path = p_path and public.can_play_practice_song(s.id))
    );
$$;

revoke all on function public.can_read_practice_audio(text) from public;
grant execute on function public.can_read_practice_audio(text) to anon, authenticated;

create policy "read practice audio"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'luyen-bai' and public.can_read_practice_audio(name));

create policy "admin add practice audio"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'luyen-bai' and public.is_admin());

create policy "admin remove practice audio"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'luyen-bai' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Mở bài
-- ---------------------------------------------------------------------------
create or replace function public.open_practice_song(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_song public.practice_songs;
  v_content public.practice_song_content;
  v_access boolean;
  v_cam_am text;
begin
  select * into v_song from public.practice_songs where slug = p_slug;
  if not found then
    return null;
  end if;
  v_access := public.can_play_practice_song(v_song.id);
  if v_song.status <> 'published' and not v_access then
    return null;
  end if;

  select * into v_content from public.practice_song_content where song_id = v_song.id;
  if v_song.cam_am_id is not null then
    select s.slug into v_cam_am from public.songs s where s.id::text = v_song.cam_am_id and s.published;
  end if;

  return jsonb_build_object(
    'id', v_song.id,
    'slug', v_song.slug,
    'title', v_song.title,
    'artist', v_song.artist,
    'credits', v_song.credits,
    'free_bars', v_song.free_bars,
    'bars', v_song.bars,
    'cam_am_slug', v_cam_am,
    'access', v_access,
    'signed_in', auth.uid() is not null,
    'balance', coalesce((select balance from public.credit_wallets where user_id = auth.uid()), 0),
    'score', case when v_access then v_content.score else v_content.free_score end,
    'anchors', case when v_access then v_content.anchors else v_content.free_anchors end,
    'audio_path', case when v_access then v_content.audio_path else v_content.free_audio_path end
  );
end;
$$;

revoke all on function public.open_practice_song(text) from public;
grant execute on function public.open_practice_song(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Cộng / trừ credit: hàm nội bộ, không ai gọi được qua API
-- ---------------------------------------------------------------------------
create or replace function public.move_credits(p_user uuid, p_delta integer, p_kind text, p_note text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
begin
  insert into public.credit_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  -- khóa ví: hai lệnh cùng lúc phải lần lượt
  select balance into v_balance from public.credit_wallets where user_id = p_user for update;
  v_balance := v_balance + p_delta;
  if v_balance < 0 then
    raise exception 'Không đủ credit.' using errcode = 'P0001';
  end if;
  update public.credit_wallets set balance = v_balance, updated_at = now() where user_id = p_user;
  insert into public.credit_ledger (user_id, delta, balance_after, kind, note, created_by)
  values (p_user, p_delta, v_balance, p_kind, p_note, auth.uid());
  return v_balance;
end;
$$;

revoke all on function public.move_credits(uuid, integer, text, text) from public, anon, authenticated;

-- Mở khóa một bài. p_credits là giá người mua đang nhìn thấy: giá đã đổi thì từ chối.
-- Trả về số credit còn lại. Bấm hai lần cũng chỉ trừ một lần.
create or replace function public.buy_practice_song(p_song uuid, p_credits integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_song public.practice_songs;
begin
  if v_uid is null then
    raise exception 'Cần đăng nhập để mở khóa bài.' using errcode = '42501';
  end if;
  select * into v_song from public.practice_songs where id = p_song and status = 'published';
  if not found then
    raise exception 'Bài này đã ngừng đăng.' using errcode = 'P0002';
  end if;

  insert into public.practice_purchases (user_id, song_id, credits)
  values (v_uid, p_song, v_song.credits)
  on conflict (user_id, song_id) do nothing;
  if not found then
    return coalesce((select balance from public.credit_wallets where user_id = v_uid), 0);
  end if;

  if v_song.credits <> p_credits then
    raise exception 'Giá bài vừa đổi thành % credit. Hãy tải lại trang.', v_song.credits using errcode = 'P0001';
  end if;
  if v_song.credits = 0 then
    return coalesce((select balance from public.credit_wallets where user_id = v_uid), 0);
  end if;
  -- (không đủ credit: lỗi, và dòng practice_purchases vừa ghi cũng bị hủy theo)
  return public.move_credits(v_uid, -v_song.credits, 'song', v_song.title);
end;
$$;

revoke all on function public.buy_practice_song(uuid, integer) from public;
grant execute on function public.buy_practice_song(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Nạp credit
-- ---------------------------------------------------------------------------
create or replace function public.create_credit_order(p_pack uuid)
returns public.credit_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_pack public.credit_packs;
  v_order public.credit_orders;
  v_name text;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if v_uid is null then
    raise exception 'Cần đăng nhập để nạp credit.' using errcode = '42501';
  end if;
  select * into v_pack from public.credit_packs where id = p_pack and is_active;
  if not found then
    raise exception 'Gói credit này không còn bán.' using errcode = 'P0002';
  end if;

  select * into v_order from public.credit_orders
   where user_id = v_uid and status = 'pending' and credits = v_pack.credits and amount = v_pack.price;
  if found then
    return v_order;
  end if;

  select coalesce(
           nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
           nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
           split_part(u.email, '@', 1)
         )
    into v_name
    from auth.users u where u.id = v_uid;

  loop
    v_code := 'TS';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.credit_orders where code = v_code)
          and not exists (select 1 from public.course_orders where code = v_code);
  end loop;

  insert into public.credit_orders (code, user_id, buyer_name, credits, amount, transfer_note)
  values (
    v_code, v_uid, coalesce(v_name, ''), v_pack.credits, v_pack.price,
    trim(left(concat_ws(' ', v_code, 'CREDIT', public.vn_ascii_upper(v_name)), 25))
  )
  returning * into v_order;
  return v_order;
end;
$$;

revoke all on function public.create_credit_order(uuid) from public;
grant execute on function public.create_credit_order(uuid) to authenticated;

-- Đánh dấu đơn đã trả và cộng credit, đúng một lần. Hàm nội bộ.
create or replace function public.settle_credit_order(p_order uuid, p_by text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.credit_orders;
begin
  update public.credit_orders
     set status = 'paid', paid_at = now(), paid_by = p_by
   where id = p_order and status <> 'paid'
  returning * into v_order;
  if not found then
    return false;
  end if;
  perform public.move_credits(v_order.user_id, v_order.credits, 'topup', 'Chuyển khoản ' || v_order.code);
  return true;
end;
$$;

revoke all on function public.settle_credit_order(uuid, text) from public, anon, authenticated;

-- Tin báo có từ điện thoại: như 20261112000000_course_orders.sql, thêm đơn nạp credit
create or replace function public.record_bank_payment(p_secret text, p_raw text, p_amount numeric, p_codes text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.course_orders;
  v_credit public.credit_orders;
  v_result text;
begin
  if not exists (
    select 1 from public.app_secrets
     where name = 'bank_webhook'
       and hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
  ) then
    raise exception 'Sai khóa bí mật.' using errcode = '42501';
  end if;

  if coalesce(array_length(p_codes, 1), 0) = 0 then
    v_result := 'no_code';
  else
    -- đơn đang chờ trước, rồi đến đơn mới nhất
    select * into v_order from public.course_orders
     where code = any (p_codes)
     order by (status = 'pending') desc, created_at desc
     limit 1
     for update;

    if found then
      if v_order.status = 'paid' then
        v_result := 'already_paid';
      elsif p_amount is null then
        v_result := 'no_amount';
      elsif p_amount < v_order.amount then
        v_result := 'amount_low';
      else
        v_result := 'matched';
        update public.course_orders
           set status = 'paid', paid_at = now(), paid_by = 'bank'
         where id = v_order.id;
        insert into public.course_enrollments (course_id, user_id, note)
        values (v_order.course_id, v_order.user_id, 'Chuyển khoản ' || v_order.code)
        on conflict (course_id, user_id) do nothing;
      end if;
    else
      select * into v_credit from public.credit_orders
       where code = any (p_codes)
       order by (status = 'pending') desc, created_at desc
       limit 1
       for update;

      if not found then
        v_result := 'no_order';
      elsif v_credit.status = 'paid' then
        v_result := 'already_paid';
      elsif p_amount is null then
        v_result := 'no_amount';
      elsif p_amount < v_credit.amount then
        v_result := 'amount_low';
      else
        v_result := 'matched';
        perform public.settle_credit_order(v_credit.id, 'bank');
      end if;
    end if;
  end if;

  insert into public.bank_payments (raw, amount, codes, order_id, credit_order_id, result)
  values (left(coalesce(p_raw, ''), 2000), p_amount, coalesce(p_codes, '{}'), v_order.id, v_credit.id, v_result);

  return jsonb_build_object('result', v_result, 'order', coalesce(v_order.code, v_credit.code));
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
create or replace function public.admin_credit_orders()
returns table (
  id uuid, code text, email text, buyer_name text, credits integer, amount numeric,
  transfer_note text, status text, paid_by text, created_at timestamptz, paid_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới xem được.' using errcode = '42501';
  end if;
  return query
  select o.id, o.code, u.email::text, o.buyer_name, o.credits, o.amount, o.transfer_note, o.status, o.paid_by, o.created_at, o.paid_at
    from public.credit_orders o
    join auth.users u on u.id = o.user_id
   order by (o.status = 'pending') desc, o.created_at desc
   limit 200;
end;
$$;

create or replace function public.admin_confirm_credit_order(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới xác nhận được.' using errcode = '42501';
  end if;
  perform public.settle_credit_order(p_order, 'admin');
end;
$$;

create or replace function public.admin_cancel_credit_order(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới hủy được.' using errcode = '42501';
  end if;
  update public.credit_orders set status = 'cancelled' where id = p_order and status = 'pending';
end;
$$;

-- Cộng (số dương) hoặc trừ (số âm) credit cho một học viên theo email; trả về số dư mới
create or replace function public.admin_add_credits(p_email text, p_delta integer, p_note text default '')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới cộng credit được.' using errcode = '42501';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'Chưa có tài khoản nào với email %. Học viên cần đăng nhập một lần trước.', trim(p_email)
      using errcode = 'P0002';
  end if;
  return public.move_credits(v_user, p_delta, 'admin', coalesce(p_note, ''));
end;
$$;

create or replace function public.admin_credit_users()
returns table (user_id uuid, email text, balance integer, songs integer, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Chỉ admin mới xem được.' using errcode = '42501';
  end if;
  return query
  select w.user_id, u.email::text, w.balance,
         (select count(*)::integer from public.practice_purchases p where p.user_id = w.user_id),
         w.updated_at
    from public.credit_wallets w
    join auth.users u on u.id = w.user_id
   order by w.updated_at desc
   limit 200;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_credit_orders()', 'admin_confirm_credit_order(uuid)', 'admin_cancel_credit_order(uuid)',
    'admin_add_credits(text, integer, text)', 'admin_credit_users()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

commit;
