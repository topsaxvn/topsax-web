import { createClient } from "@/lib/supabase/server";
import { getBalance } from "@/data-access/practice";
import { compareItems } from "@/lib/course";
import type { CourseItemKind, Database } from "@/types/database";

type CourseRow = Database["public"]["Tables"]["courses"]["Row"];
type LessonRow = Database["public"]["Tables"]["course_lessons"]["Row"];

export interface CourseItemView {
  id: string;
  kind: CourseItemKind;
  title: string;
  /** Kết quả tốt nhất của người đang xem; chưa tập: null. */
  stars: number | null;
}

export interface CourseLessonView extends Pick<LessonRow, "id" | "day" | "title" | "is_free"> {
  items: CourseItemView[];
  /** Ngày đã xong (mọi bài luyện nốt, bài hát đều có kết quả): số sao thấp nhất. Chưa xong: null. */
  stars: number | null;
  /**
   * Người đang xem vào học ngày này được chưa: có quyền (đã đăng ký / khóa
   * miễn phí / ngày học thử) VÀ đã học xong ngày trước (học lần lượt, như
   * màn hình học - sax-tap/src/content.ts reachableDays). Admin: mọi ngày.
   */
  open: boolean;
}

export type CourseOrderRow = Database["public"]["Tables"]["course_orders"]["Row"];

export interface CourseView {
  course: CourseRow;
  lessons: CourseLessonView[];
  user: { id: string; email: string } | null;
  isAdmin: boolean;
  enrolled: boolean;
  /** Số credit người đang xem có. */
  balance: number;
  /** Đơn đang chờ chuyển khoản của người đang xem (nếu có). */
  pendingOrder: CourseOrderRow | null;
}

export interface CourseCard {
  course: CourseRow;
  /** Số ngày đã đăng. */
  lessonCount: number;
  /** Số ngày học thử (chỉ có ý nghĩa với khóa có phí). */
  freeCount: number;
  /** Người đang xem đã ghi danh. Admin xem được mọi khóa nhưng không tính là ghi danh. */
  enrolled: boolean;
  /** Số ngày đã học xong; chưa ghi danh: 0. */
  doneCount: number;
}

/** Các khóa học người đang xem thấy được: đang bán, hoặc nháp mà người này có quyền (RLS lọc). */
export async function getCourseList(): Promise<{ courses: CourseCard[]; user: { email: string } | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const viewer = user ? { email: user.email ?? "" } : null;
  const { data: courses, error } = await supabase.from("courses").select("*").order("created_at");
  if (error?.code === "PGRST205") return { courses: [], user: viewer };
  if (error) throw error;
  if (!courses.length) return { courses: [], user: viewer };

  const ids = courses.map((c) => c.id);
  const [lessonsRes, enrollRes] = await Promise.all([
    supabase.from("course_lessons").select("id,course_id,is_free").in("course_id", ids).eq("is_published", true),
    user
      ? supabase.from("course_enrollments").select("course_id").eq("user_id", user.id).in("course_id", ids)
      : Promise.resolve({ data: [] as { course_id: string }[], error: null }),
  ]);
  const lessons = lessonsRes.data ?? [];
  const enrolled = new Set((enrollRes.data ?? []).map((e) => e.course_id));
  const done = user
    ? await getDoneLessons(
        supabase,
        user.id,
        lessons.filter((l) => enrolled.has(l.course_id)).map((l) => l.id),
      )
    : new Set<string>();

  return {
    courses: courses.map((course) => {
      const mine = lessons.filter((l) => l.course_id === course.id);
      return {
        course,
        lessonCount: mine.length,
        freeCount: mine.filter((l) => l.is_free).length,
        enrolled: enrolled.has(course.id),
        doneCount: mine.filter((l) => done.has(l.id)).length,
      };
    }),
    user: viewer,
  };
}

/** Các ngày đã xong: mọi bài luyện nốt, bài hát đều có kết quả (cùng quy tắc với getCourseView). */
async function getDoneLessons(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  lessonIds: string[],
): Promise<Set<string>> {
  if (!lessonIds.length) return new Set();
  const [itemsRes, progressRes] = await Promise.all([
    supabase.from("course_items").select("id,lesson_id").in("lesson_id", lessonIds).neq("kind", "bonus"),
    supabase.from("course_item_progress").select("item_id").eq("user_id", userId),
  ]);
  const practiced = new Set((progressRes.data ?? []).map((p) => p.item_id));
  const required = itemsRes.data ?? [];
  const unfinished = new Set(required.filter((i) => !practiced.has(i.id)).map((i) => i.lesson_id));
  return new Set(required.map((i) => i.lesson_id).filter((id) => !unfinished.has(id)));
}

/** Đơn mới nhất (đang chờ hoặc đã trả) của người đang xem cho một khóa học. */
export async function getMyLatestOrder(courseId: string): Promise<CourseOrderRow | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("course_orders")
    .select("*")
    .eq("course_id", courseId)
    .eq("user_id", user.id)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

/** Tên và mô tả khóa học cho thẻ <title> / <meta>. */
export async function getCourseMeta(slug: string): Promise<Pick<CourseRow, "title" | "subtitle" | "description"> | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("title,subtitle,description").eq("slug", slug).maybeSingle();
  return data;
}

// Trang khóa học phụ thuộc người đang xem (đã mua chưa, tiến độ), nên đọc
// bằng client có cookie và không cache. RLS quyết định ai thấy gì: khóa học
// còn "draft" thì chỉ admin và học viên đã được mở khóa mới thấy.
export async function getCourseView(slug: string): Promise<CourseView | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: course, error } = await supabase.from("courses").select("*").eq("slug", slug).maybeSingle();
  // PGRST205: bảng chưa có (file SQL khóa học chưa chạy trên project này)
  if (error?.code === "PGRST205") return null;
  if (error) throw error;
  if (!course) return null;

  const [lessonsRes, adminRes, enrollRes, orderRes, balance] = await Promise.all([
    supabase
      .from("course_lessons")
      .select("id,day,title,is_free")
      .eq("course_id", course.id)
      .eq("is_published", true)
      .order("day"),
    user ? supabase.rpc("is_admin") : Promise.resolve({ data: false, error: null }),
    user
      ? supabase.from("course_enrollments").select("course_id").eq("course_id", course.id).eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    user
      ? supabase
          .from("course_orders")
          .select("*")
          .eq("course_id", course.id)
          .eq("user_id", user.id)
          .eq("status", "pending")
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    user ? getBalance(supabase, user.id) : 0,
  ]);
  if (lessonsRes.error) throw lessonsRes.error;
  const lessons = lessonsRes.data;

  const itemsRes = lessons.length
    ? await supabase
        .from("course_items")
        .select("id,lesson_id,kind,title,position")
        .in(
          "lesson_id",
          lessons.map((l) => l.id),
        )
    : { data: [], error: null };
  // (file SQL "mỗi ngày nhiều bài" chưa chạy: vẫn hiện được danh sách ngày)
  const items = itemsRes.error ? [] : itemsRes.data;

  const stars = new Map<string, number>();
  if (user && items.length) {
    const { data: progress } = await supabase
      .from("course_item_progress")
      .select("item_id,stars")
      // (admin đọc được tiến độ của mọi người: chỉ lấy của chính mình)
      .eq("user_id", user.id)
      .in(
        "item_id",
        items.map((i) => i.id),
      );
    for (const p of progress ?? []) stars.set(p.item_id, p.stars);
  }

  const isAdmin = Boolean(adminRes.data);
  const enrolled = Boolean(enrollRes.data);
  // giá 0đ + đã đăng nhập: học được cả khóa (20261113000000_free_course.sql)
  const freeForMe = Boolean(user) && course.status === "published" && course.price <= 0;
  const views: CourseLessonView[] = lessons.map((l) => {
    const mine = items.filter((i) => i.lesson_id === l.id).sort(compareItems);
    const required = mine.filter((i) => i.kind !== "bonus");
    const done = required.length > 0 && required.every((i) => stars.has(i.id));
    return {
      ...l,
      items: mine.map((i) => ({ id: i.id, kind: i.kind, title: i.title, stars: stars.get(i.id) ?? null })),
      stars: done ? Math.min(...required.map((i) => stars.get(i.id)!)) : null,
      open: false,
    };
  });
  // học lần lượt: ngày đầu luôn mở, ngày sau mở khi ngày trước xong
  let reachable = true;
  for (const v of views) {
    const allowed = isAdmin || enrolled || freeForMe || (Boolean(user) && v.is_free);
    v.open = Boolean(user) && allowed && (isAdmin || reachable);
    reachable = reachable && allowed && v.stars !== null;
  }

  return {
    course,
    lessons: views,
    user: user ? { id: user.id, email: user.email ?? "" } : null,
    isAdmin,
    enrolled,
    balance,
    // (bảng đơn hàng chưa có khi file SQL thanh toán chưa chạy: coi như không có đơn)
    pendingOrder: orderRes.error ? null : orderRes.data,
  };
}
