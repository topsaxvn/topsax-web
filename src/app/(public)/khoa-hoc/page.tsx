import type { Metadata } from "next";
import Link from "next/link";
import { CourseCatalog } from "@/components/course/CourseCatalog";
import { SignOutButton } from "@/components/course/SignOutButton";
import { Container } from "@/components/ui/Container";
import { getCourseList } from "@/data-access/course";
import { countPublishedPracticeSongs } from "@/data-access/practice";
import { COURSE_LOGIN_PATH } from "@/lib/course";
import { PRACTICE_PATH } from "@/lib/practice";
import { SALES_OPEN } from "@/lib/sales";
import { absoluteUrl } from "@/lib/seo";

// Khóa đã ghi danh và tiến độ đổi theo người xem: luôn render mới.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Khóa học",
  description: "Các khóa học saxophone online của TOPSAX.",
  alternates: { canonical: absoluteUrl("/khoa-hoc") },
};

export default async function CourseListPage() {
  const [{ courses, user }, songCount] = await Promise.all([getCourseList(), SALES_OPEN ? countPublishedPracticeSongs() : 0]);

  return (
    <Container className="py-10 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Khóa học saxophone</h1>
          <p className="mt-3 text-muted">Chọn khóa hợp với bạn, học trên điện thoại hoặc máy tính. Tiến độ được lưu vào tài khoản.</p>
        </div>
        <div className="text-sm text-muted">
          {user ? (
            <SignOutButton email={user.email} />
          ) : (
            <Link href={COURSE_LOGIN_PATH} className="font-medium text-brass-deep underline">
              Đăng nhập để xem khóa của bạn
            </Link>
          )}
        </div>
      </div>

      <CourseCatalog courses={courses} />

      {songCount > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-ink">Học theo bài hát</h2>
          <Link
            href={PRACTICE_PATH}
            className="group mt-4 flex max-w-4xl flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-paper p-5 shadow-sm hover:border-brass hover:shadow-md lg:p-6"
          >
            <div className="min-w-0 flex-1 basis-72">
              <h3 className="text-xl font-semibold text-ink group-hover:text-brass-deep">Luyện {songCount} bài hát với bản nhạc và nhạc đệm</h3>
              <p className="mt-1 text-sm text-muted">
                Đổi tone, đổi tốc độ, chọn đoạn để tập, bật tắt kèn mẫu. Tập thử miễn phí, mở khóa từng bài bằng credit.
              </p>
            </div>
            <span className="text-sm font-semibold text-brass-deep">Chọn bài</span>
          </Link>
        </section>
      )}
    </Container>
  );
}
