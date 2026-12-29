// Luyện theo từng bài hát, mở khóa bằng credit; và những thứ dùng chung về credit
// (credit còn mua được khóa học: buy_course_with_credits).
//
// Màn hình tập là app "luyen-bai" (thư mục ky am/luyen-bai), build thành web
// tĩnh đặt ở public/luyen-bai/tap. Nó gọi thẳng Supabase, dùng chung phiên đăng
// nhập (cookie) với trang này. Bảng và quyền:
// supabase/migrations/20261228000000_practice_songs.sql.

import type { CreditEntryKind } from "@/types/database";

export const PRACTICE_PATH = "/luyen-bai";
export const TOP_UP_PATH = "/luyen-bai/nap-credit";

export function practicePlayerHref(slug: string): string {
  return `${PRACTICE_PATH}/tap?${new URLSearchParams({ bai: slug })}`;
}

/** Trang soạn bài của admin (cùng app với màn hình tập). */
export function practiceEditorHref(id: string | null): string {
  return `${PRACTICE_PATH}/tap?${new URLSearchParams({ soan: id ?? "moi" })}`;
}

export function creditLabel(credits: number): string {
  return credits > 0 ? `${new Intl.NumberFormat("vi-VN").format(credits)} credit` : "Miễn phí";
}

export const CREDIT_KIND_LABEL: Record<CreditEntryKind, string> = {
  topup: "Nạp credit",
  song: "Mở khóa bài",
  course: "Mua khóa học",
  admin: "TOPSAX điều chỉnh",
};

/** Nơi quay lại sau khi nạp credit: bài đang tập (?bai=) hoặc khóa học đang xem (?khoa=). */
export interface TopUpFrom {
  param: "bai" | "khoa";
  slug: string;
  href: string;
  label: string;
  /** Tham số kèm theo các trang nạp để nhớ nơi quay lại. */
  query: string;
}

export function topUpFrom(q: { bai?: unknown; khoa?: unknown }): TopUpFrom | null {
  for (const param of ["bai", "khoa"] as const) {
    const slug = q[param];
    if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
    return {
      param,
      slug,
      query: `?${param}=${slug}`,
      ...(param === "bai"
        ? { href: practicePlayerHref(slug), label: "Về bài đang tập" }
        : { href: `/khoa-hoc/${slug}`, label: "Về khóa học" }),
    };
  }
  return null;
}
