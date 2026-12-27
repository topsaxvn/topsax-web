"use client";

import { useCallback, useEffect, useState } from "react";
import { courseApi, type CourseAdmin, type FeedbackAdmin } from "@/lib/admin-api/course";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils/cn";

const CARD = "rounded-2xl border border-border bg-paper p-4 md:p-5";
const PILL = "rounded-full border px-2.5 py-0.5 text-xs font-medium";

function when(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
}

/** Góp ý học viên gửi từ bong bóng "Góp ý" trên trang khóa học. */
export function FeedbackSection({ course }: { course: CourseAdmin }) {
  const [items, setItems] = useState<FeedbackAdmin[] | null>(null);
  const [error, setError] = useState("");
  const [onlyNew, setOnlyNew] = useState(false);

  const reload = useCallback(
    () =>
      courseApi.listFeedback(course.id).then(setItems, (e: Error) =>
        setError(
          /course_feedback|schema cache/.test(e.message)
            ? "Chưa chạy file SQL supabase/migrations/20261116000000_course_feedback.sql (góp ý của học viên)."
            : e.message,
        ),
      ),
    [course.id],
  );
  useEffect(() => {
    reload();
  }, [reload]);

  const unread = items?.filter((f) => !f.is_read).length ?? 0;
  const shown = onlyNew ? items?.filter((f) => !f.is_read) : items;

  async function toggleRead(f: FeedbackAdmin) {
    await courseApi.setFeedbackRead(f.id, !f.is_read);
    setItems((list) => list?.map((x) => (x.id === f.id ? { ...x, is_read: !f.is_read } : x)) ?? null);
  }

  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-ink">
            Góp ý của học viên
            {unread > 0 && <span className={cn(PILL, "ml-2 border-brass bg-brass-soft/40 text-ink")}>{unread} mới</span>}
          </h2>
          <p className="text-sm text-muted">Học viên gửi từ bong bóng “Góp ý” ở góc trang khóa học.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <button
            type="button"
            onClick={() => setOnlyNew(!onlyNew)}
            className={cn("rounded-full border px-3 py-1.5", onlyNew ? "border-ink bg-ink text-paper" : "border-border text-ink-soft hover:text-ink")}
          >
            Chỉ góp ý mới
          </button>
          {unread > 0 && (
            <button
              type="button"
              onClick={async () => {
                await courseApi.markAllFeedbackRead(course.id);
                await reload();
              }}
              className="rounded-full border border-border px-3 py-1.5 text-ink-soft hover:text-ink"
            >
              Đánh dấu đã xem hết
            </button>
          )}
          <button type="button" onClick={reload} className="rounded-full border border-border px-3 py-1.5 text-ink-soft hover:text-ink">
            Làm mới
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : !shown ? (
        <Skeleton className="mt-4 h-20 w-full rounded-xl" />
      ) : shown.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{onlyNew ? "Không có góp ý mới." : "Chưa có góp ý nào."}</p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {shown.map((f) => (
            <li key={f.id} className={cn("py-3", !f.is_read && "-mx-2 rounded-lg bg-brass-soft/15 px-2")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <p className="min-w-0 text-ink-soft">
                  <span className="font-semibold text-brass-deep">{f.day ? `Ngày ${f.day}` : "Cả khóa"}</span>
                  <span className="text-muted"> · {when(f.created_at)}</span>
                  {f.contact ? (
                    <span className="text-muted"> · {f.contact}</span>
                  ) : (
                    <span className="text-muted"> · khách không để liên hệ</span>
                  )}
                </p>
                <div className="flex shrink-0 gap-3 text-xs">
                  <button type="button" onClick={() => toggleRead(f)} className="text-ink-soft hover:underline">
                    {f.is_read ? "Đánh dấu chưa xem" : "Đã xem"}
                  </button>
                  <ConfirmButton
                    confirmMessage="Xóa góp ý này?"
                    onConfirm={async () => {
                      await courseApi.removeFeedback(f.id);
                      setItems((list) => list?.filter((x) => x.id !== f.id) ?? null);
                    }}
                    className="text-red-600 hover:underline"
                  >
                    Xóa
                  </ConfirmButton>
                </div>
              </div>
              <p className="mt-1 whitespace-pre-line text-sm text-ink">{f.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
