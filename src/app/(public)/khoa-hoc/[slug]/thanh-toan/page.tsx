import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { BankTransfer, TransferHelp } from "@/components/course/BankTransfer";
import { PaymentWatch } from "@/components/course/PaymentWatch";
import { getCourseView, getMyLatestOrder } from "@/data-access/course";
import { COURSE_LOGIN_PATH, coursePlayerHref } from "@/lib/course";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thanh toán khóa học",
  robots: { index: false, follow: false },
};

const BTN =
  "inline-flex w-full items-center justify-center gap-2 rounded-full bg-brass px-6 py-3 text-sm font-semibold text-ink hover:bg-brass-soft";

export default async function PaymentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const here = `/khoa-hoc/${encodeURIComponent(slug)}`;
  const view = await getCourseView(slug);
  if (!view) notFound();
  if (!view.user) redirect(`${COURSE_LOGIN_PATH}?next=${encodeURIComponent(`${here}/thanh-toan`)}`);

  const { course } = view;
  const hasAccess = view.isAdmin || view.enrolled;
  const order = hasAccess ? null : await getMyLatestOrder(course.id);
  if (!hasAccess && !order) redirect(here);

  if (hasAccess || order?.status === "paid") {
    return (
      <Container className="flex justify-center py-12">
        <div className="w-full max-w-md rounded-2xl border border-green-200 bg-paper p-6 text-center shadow-sm sm:p-8">
          <p className="text-4xl" aria-hidden>
            🎷
          </p>
          <h1 className="mt-3 text-xl font-semibold text-ink">Khóa học đã mở!</h1>
          <p className="mt-2 text-sm text-muted">
            {course.title} đã có trong tài khoản {view.user.email}. Chúc bạn học vui.
          </p>
          <a href={coursePlayerHref(course.slug)} className={`${BTN} mt-6`}>
            Vào học ngay
          </a>
          <Link href={here} className="mt-3 inline-block text-sm text-muted hover:text-ink">
            Về trang khóa học
          </Link>
        </div>
      </Container>
    );
  }

  const o = order!;
  const help = <TransferHelp code={o.code} notYet="chưa mở" />;

  return (
    <Container className="py-10 lg:py-14">
      <BankTransfer order={o} title={course.title} email={view.user.email} help={help}>
        <PaymentWatch orderId={o.id} help={help} />
      </BankTransfer>
    </Container>
  );
}
