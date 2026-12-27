import type { CourseCard as CourseCardData } from "@/data-access/course";
import { cn } from "@/lib/utils/cn";
import { CourseCard } from "./CourseCard";

function CourseSection({ title, courses }: { title: string; courses: CourseCardData[] }) {
  if (!courses.length) return null;
  const single = courses.length === 1;
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <ul className={cn("mt-4 grid gap-6", single ? "max-w-4xl" : "sm:grid-cols-2 lg:grid-cols-3")}>
        {courses.map((c) => (
          <li key={c.course.id}>
            <CourseCard data={c} wide={single} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Danh sách khóa học: khóa đang học lên trước, rồi các khóa còn lại. */
export function CourseCatalog({ courses }: { courses: CourseCardData[] }) {
  const mine = courses.filter((c) => c.enrolled);
  const others = courses.filter((c) => !c.enrolled);

  if (!courses.length) {
    return (
      <p className="mt-10 rounded-2xl border border-dashed border-border px-4 py-12 text-center text-muted">
        Chưa có khóa học nào mở. Hãy quay lại sau nhé.
      </p>
    );
  }
  return (
    <>
      <CourseSection title="Khóa học của bạn" courses={mine} />
      <CourseSection title={mine.length ? "Các khóa học khác" : "Tất cả khóa học"} courses={others} />
    </>
  );
}
