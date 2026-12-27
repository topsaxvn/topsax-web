"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { courseApi } from "@/lib/admin-api/course";
import { RESERVED_COURSE_SLUGS } from "@/lib/course";
import { slugify } from "@/lib/utils/slugify";

const INPUT =
  "mt-1.5 w-full rounded-lg border border-border bg-paper px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brass";
const LABEL = "text-sm font-medium text-ink";

export function NewCoursePageClient() {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => data.get(name)?.toString().trim() ?? "";
    const title = text("title");
    const cleanSlug = slugify(slug);
    if (!title || !cleanSlug) return setError("Hãy nhập tên và đường dẫn khóa học.");
    if (RESERVED_COURSE_SLUGS.includes(cleanSlug)) return setError(`Đường dẫn "${cleanSlug}" đã dùng cho trang khác. Hãy đổi đường dẫn.`);

    setPending(true);
    setError("");
    try {
      const id = await courseApi.createCourse({
        title,
        slug: cleanSlug,
        subtitle: text("subtitle"),
        description: text("description"),
        price: Number(text("price") || 0),
        total_days: Number(text("total_days")),
      });
      router.push(`/admin/khoa-hoc/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }

  return (
    <div>
      <Link href="/admin/khoa-hoc" className="text-sm text-brass-deep hover:underline">
        ← Tất cả khóa học
      </Link>
      <h1 className="mt-1 text-xl font-semibold text-ink">Thêm khóa học</h1>
      <p className="mt-1 text-sm text-muted">Khóa mới được lưu ở dạng nháp. Tạo xong bạn tải bài học lên ở trang tiếp theo.</p>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-4 rounded-2xl border border-border bg-paper p-4 md:grid-cols-2 md:p-5">
        <label className={LABEL}>
          Tên khóa học
          <input
            name="title"
            required
            onChange={(e) => {
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          Đường dẫn: /khoa-hoc/…
          <input
            name="slug"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            onBlur={() => setSlug(slugify(slug))}
            className={INPUT}
          />
        </label>
        <label className={`${LABEL} md:col-span-2`}>
          Dòng phụ
          <input name="subtitle" className={INPUT} />
        </label>
        <label className={`${LABEL} md:col-span-2`}>
          Giới thiệu
          <textarea name="description" rows={4} className={INPUT} />
        </label>
        <label className={LABEL}>
          Giá (VNĐ; 0 = miễn phí)
          <input name="price" type="number" min={0} step={1000} defaultValue={0} className={INPUT} />
        </label>
        <label className={LABEL}>
          Số ngày
          <input name="total_days" type="number" min={1} max={365} defaultValue={30} required className={INPUT} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600 md:col-span-2">
            {error}
          </p>
        )}
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink-soft disabled:opacity-60"
          >
            {pending ? "Đang tạo…" : "Tạo khóa học"}
          </button>
        </div>
      </form>
    </div>
  );
}
