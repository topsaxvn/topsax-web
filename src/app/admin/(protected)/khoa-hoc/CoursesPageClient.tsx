"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/Skeleton";
import { courseApi, type CourseAdmin } from "@/lib/admin-api/course";
import { formatCoursePrice } from "@/lib/course";
import { cn } from "@/lib/utils/cn";

export function CoursesPageClient() {
  const [courses, setCourses] = useState<CourseAdmin[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    courseApi.listCourses().then(setCourses, (e: Error) => setError(e.message));
  }, []);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-ink">Khóa học</h1>
        <Link href="/admin/khoa-hoc/new" className="rounded-full bg-brass px-4 py-2 text-sm font-semibold text-ink hover:bg-brass-soft">
          + Thêm khóa học
        </Link>
      </div>

      {error ? (
        <p className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Không đọc được danh sách khóa học: {error}
        </p>
      ) : !courses ? (
        <Skeleton className="mt-6 h-20 w-full rounded-2xl" />
      ) : courses.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-paper px-4 py-10 text-center text-sm text-muted">
          Chưa có khóa học nào.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-paper">
          {courses.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/khoa-hoc/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-paper-soft">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium text-ink">{c.title}</p>
                  <p className="break-all text-xs text-muted">/khoa-hoc/{c.slug}</p>
                </div>
                <span className="text-sm text-ink-soft">
                  {c.total_days} ngày · {formatCoursePrice(c.price)}
                  {c.price > 0 && c.credits > 0 && ` hoặc ${c.credits} credit`}
                </span>
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                    c.status === "published" ? "border-green-300 bg-green-50 text-green-800" : "border-border text-muted",
                  )}
                >
                  {c.status === "published" ? "Đang mở" : "Nháp"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
