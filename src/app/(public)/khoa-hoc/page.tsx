import type { Metadata } from "next";
import Link from "next/link";
import { CourseCatalog } from "@/components/course/CourseCatalog";
import { SignOutButton } from "@/components/course/SignOutButton";
import { Container } from "@/components/ui/Container";
import { getCourseList } from "@/data-access/course";
import { COURSE_LOGIN_PATH } from "@/lib/course";
import { absoluteUrl } from "@/lib/seo";

// Khóa đã ghi danh và tiến độ đổi theo người xem: luôn render mới.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Khóa học",
  description: "Các khóa học saxophone online của TOPSAX.",
  alternates: { canonical: absoluteUrl("/khoa-hoc") },
};

export default async function CourseListPage() {
  const { courses, user } = await getCourseList();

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
    </Container>
  );
}
