import Link from "next/link";
import type { CourseCard as CourseCardData } from "@/data-access/course";
import { formatCoursePrice } from "@/lib/course";
import { creditLabel } from "@/lib/practice";
import { SALES_OPEN } from "@/lib/sales";
import { cn } from "@/lib/utils/cn";

// Bìa khóa học: chưa có ảnh bìa trong CSDL nên vẽ khuông nhạc. Mỗi khóa một nét
// nhạc riêng (tính từ slug) để nhiều khóa cạnh nhau không giống hệt nhau.
function CourseCover({ slug, days, wide }: { slug: string; days: number; wide?: boolean }) {
  let hash = 7;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const notes = Array.from({ length: 6 }, (_, i) => ({ x: 135 + i * 33, y: 88 - ((hash >>> (i * 4)) % 8) * 6 }));

  return (
    <div className={cn("relative aspect-[16/9] shrink-0 overflow-hidden bg-ink", wide && "md:aspect-auto md:w-2/5")}>
      <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <g className="stroke-paper/20" strokeWidth="1">
          {[40, 52, 64, 76, 88].map((y) => (
            <line key={y} x1="0" x2="320" y1={y} y2={y} />
          ))}
        </g>
        <g className="fill-brass stroke-brass">
          {notes.map((n) => (
            <g key={n.x}>
              <ellipse cx={n.x} cy={n.y} rx="6.5" ry="4.8" transform={`rotate(-20 ${n.x} ${n.y})`} stroke="none" />
              {n.y < 64 ? (
                <line x1={n.x - 6} x2={n.x - 6} y1={n.y + 1} y2={n.y + 32} strokeWidth="1.8" />
              ) : (
                <line x1={n.x + 6} x2={n.x + 6} y1={n.y - 1} y2={n.y - 32} strokeWidth="1.8" />
              )}
            </g>
          ))}
        </g>
      </svg>
      <p className="absolute bottom-3 left-5 flex items-baseline gap-2 text-paper">
        <span className="text-5xl font-bold tracking-tight">{days}</span>
        <span className="text-base font-medium">ngày</span>
      </p>
    </div>
  );
}

/** Thẻ một khóa học ở trang danh sách. `wide`: thẻ nằm ngang, dùng khi cả mục chỉ có một khóa. */
export function CourseCard({ data, wide }: { data: CourseCardData; wide?: boolean }) {
  const { course, lessonCount, freeCount, enrolled, doneCount } = data;
  const finished = enrolled && lessonCount > 0 && doneCount >= lessonCount;
  const paid = course.price > 0;

  return (
    <Link
      href={`/khoa-hoc/${course.slug}`}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-paper shadow-sm transition hover:border-brass hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-deep",
        wide && "md:min-h-64 md:flex-row",
      )}
    >
      <CourseCover slug={course.slug} days={course.total_days} wide={wide} />

      <div className="flex min-w-0 flex-1 flex-col p-5 lg:p-6">
        {course.status === "draft" && (
          <span className="mb-2 self-start rounded-full bg-brass-soft/50 px-2.5 py-0.5 text-xs font-medium text-ink">Bản nháp</span>
        )}
        <h3 className="text-xl font-semibold text-ink group-hover:text-brass-deep">{course.title}</h3>
        {course.subtitle && <p className="mt-1 text-sm text-ink-soft">{course.subtitle}</p>}
        {course.description && <p className="mt-3 line-clamp-3 text-sm text-muted">{course.description}</p>}

        <div className="mt-auto pt-5">
          {enrolled ? (
            <>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-muted">
                  Đã xong {doneCount}/{lessonCount} ngày
                </span>
                <span className="font-semibold text-brass-deep">{finished ? "Xem lại" : doneCount ? "Học tiếp" : "Bắt đầu học"}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-soft" aria-hidden>
                <div className="h-full rounded-full bg-brass" style={{ width: `${lessonCount ? (100 * doneCount) / lessonCount : 0}%` }} />
              </div>
            </>
          ) : (
            <div className="flex items-end justify-between gap-3 border-t border-border pt-4">
              <div>
                <p className="text-lg font-bold text-ink">{paid && !SALES_OPEN ? "Tạm chưa mở bán" : formatCoursePrice(course.price)}</p>
                {paid && SALES_OPEN && course.credits > 0 && <p className="text-sm text-brass-deep">hoặc {creditLabel(course.credits)}</p>}
                {paid && freeCount > 0 && <p className="text-xs text-muted">Học thử {freeCount} ngày</p>}
              </div>
              <span className="text-sm font-semibold text-brass-deep">Xem khóa học</span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
