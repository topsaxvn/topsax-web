"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { COURSE_LOGIN_PATH } from "@/lib/course";

/** Lỗi khi tạo đơn -> mã ngắn trên URL (không đưa nguyên văn thông báo lên URL). */
function errorKey(message: string): string {
  if (/đã có khóa học/i.test(message)) return "da-co";
  if (/chưa có giá/i.test(message)) return "chua-gia";
  if (/chưa mở bán/i.test(message)) return "chua-ban";
  return "loi";
}

/** Nút "Mua khóa học": tạo đơn (hoặc lấy lại đơn đang chờ) rồi sang trang thanh toán. */
export async function buyCourse(slug: string): Promise<void> {
  const back = `/khoa-hoc/${encodeURIComponent(slug)}`;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`${COURSE_LOGIN_PATH}?next=${encodeURIComponent(back)}`);

  const { data: course } = await supabase.from("courses").select("id").eq("slug", slug).maybeSingle();
  if (!course) redirect("/khoa-hoc");

  const { error } = await supabase.rpc("create_course_order", { p_course: course.id });
  if (error) redirect(`${back}?loi=${errorKey(error.message)}`);
  redirect(`${back}/thanh-toan`);
}

export type CourseFeedbackState = { status: "idle" | "success" | "error"; message: string };

/**
 * Bong bóng "Góp ý" trên trang khóa học (src/components/course/CourseFeedbackBubble.tsx).
 * Đã đăng nhập: ghi kèm tài khoản và email; chưa đăng nhập: liên hệ do khách tự nhập (không bắt buộc).
 */
export async function sendCourseFeedback(
  courseId: string,
  _prev: CourseFeedbackState,
  formData: FormData,
): Promise<CourseFeedbackState> {
  const message = String(formData.get("message") ?? "").trim();
  if (message.length < 5) return { status: "error", message: "Bạn viết thêm vài chữ nữa nhé (ít nhất 5 ký tự)." };
  if (message.length > 2000) return { status: "error", message: "Góp ý dài quá 2000 ký tự, bạn rút gọn giúp nhé." };
  const dayRaw = Number(formData.get("day"));
  const day = Number.isInteger(dayRaw) && dayRaw >= 1 && dayRaw <= 365 ? dayRaw : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const contact = (user?.email ?? String(formData.get("contact") ?? "")).trim().slice(0, 200);

  const { error } = await supabase.from("course_feedback").insert({
    course_id: courseId,
    user_id: user?.id ?? null,
    contact,
    day,
    message,
  });
  if (error) {
    console.error("[course-feedback] failed to save", error);
    return { status: "error", message: "Chưa gửi được góp ý. Bạn thử lại sau hoặc nhắn Zalo cho TOPSAX nhé." };
  }
  return { status: "success", message: "Cảm ơn bạn! TOPSAX đã nhận được góp ý và sẽ dùng để làm khóa học tốt hơn." };
}
