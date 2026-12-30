import type { Metadata } from "next";
import { SALES_OPEN } from "@/lib/sales";
import { PracticePageClient } from "./PracticePageClient";

export const metadata: Metadata = { title: "Luyện bài & credit", robots: { index: false, follow: false } };

export default function AdminPracticePage() {
  return (
    <>
      {!SALES_OPEN && (
        <p className="mb-6 rounded-xl border border-brass/40 bg-brass-soft/30 px-4 py-2.5 text-sm text-ink">
          Web đang tạm dừng bán: khách không thấy trang luyện bài, trang nạp credit và các nút mua. Bài đã đăng thì không có lối vào từ web, nhưng ai có link trực tiếp vẫn tập được.
        </p>
      )}
      <PracticePageClient />
    </>
  );
}
