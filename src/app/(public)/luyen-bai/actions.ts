"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { COURSE_LOGIN_PATH } from "@/lib/course";
import { TOP_UP_PATH, topUpFrom } from "@/lib/practice";
import { SALES_OPEN } from "@/lib/sales";

/** Nút chọn gói credit: tạo đơn (hoặc lấy lại đơn đang chờ cùng gói) rồi sang trang chuyển khoản. */
export async function topUp(formData: FormData): Promise<void> {
  if (!SALES_OPEN) redirect("/khoa-hoc");
  const pack = String(formData.get("pack") ?? "");
  const from = topUpFrom({ bai: formData.get("bai"), khoa: formData.get("khoa") });
  const query = from?.query ?? "";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`${COURSE_LOGIN_PATH}?next=${encodeURIComponent(TOP_UP_PATH + query)}`);

  const { data: order, error } = await supabase.rpc("create_credit_order", { p_pack: pack });
  if (error) {
    console.error("[credit] failed to create order", error);
    redirect(`${TOP_UP_PATH}?loi=1${from ? `&${from.param}=${from.slug}` : ""}`);
  }
  redirect(`${TOP_UP_PATH}/${order.code}${query}`);
}
