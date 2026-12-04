-- TOPSAX: góp ý của học viên về nội dung khóa học
--
-- Chạy trong Supabase SQL Editor, sau các file 2026111x trước. Chạy lại nhiều
-- lần cũng không sao.
--
-- Bong bóng "Góp ý" nổi ở góc trang /khoa-hoc/<khóa> -> server action
-- sendCourseFeedback (src/app/(public)/khoa-hoc/actions.ts) ghi vào bảng này.
-- Ai cũng gửi được (học viên đăng nhập bằng Google hoặc khách chưa đăng nhập),
-- chỉ admin đọc / đánh dấu đã xem / xóa ở trang /admin/khoa-hoc.

begin;

create table if not exists public.course_feedback (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  -- tài khoản gửi (đã đăng nhập); khách chưa đăng nhập: null
  user_id uuid references auth.users (id) on delete set null default auth.uid(),
  -- email tài khoản, hoặc email / số điện thoại khách tự nhập để được trả lời
  contact text not null default '' check (char_length(contact) <= 200),
  -- góp ý cho ngày nào; null = góp ý chung cho cả khóa
  day integer check (day is null or day between 1 and 365),
  message text not null check (char_length(message) between 5 and 2000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists course_feedback_course_idx on public.course_feedback (course_id, created_at desc);

alter table public.course_feedback enable row level security;

-- Gửi: chỉ được ghi tên chính mình (hoặc để trống khi chưa đăng nhập), và luôn
-- là góp ý mới (chưa đọc).
drop policy if exists "anyone send course feedback" on public.course_feedback;
create policy "anyone send course feedback"
  on public.course_feedback for insert
  to anon, authenticated
  with check (
    (user_id is null or user_id = auth.uid())
    and is_read = false
  );

drop policy if exists "admin manage course feedback" on public.course_feedback;
create policy "admin manage course feedback"
  on public.course_feedback for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant insert on public.course_feedback to anon, authenticated;
grant select, update, delete on public.course_feedback to authenticated;

commit;
