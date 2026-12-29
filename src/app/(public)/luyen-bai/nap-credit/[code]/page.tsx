import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BankTransfer, TransferHelp } from "@/components/course/BankTransfer";
import { PaymentWatch } from "@/components/course/PaymentWatch";
import { Container } from "@/components/ui/Container";
import { getMyCreditOrder } from "@/data-access/practice";
import { COURSE_LOGIN_PATH } from "@/lib/course";
import { PRACTICE_PATH, TOP_UP_PATH, topUpFrom } from "@/lib/practice";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thanh toán credit",
  robots: { index: false, follow: false },
};

const BTN =
  "mt-6 inline-flex w-full items-center justify-center rounded-full bg-brass px-6 py-3 text-sm font-semibold text-ink hover:bg-brass-soft";

export default async function CreditPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ bai?: string; khoa?: string }>;
}) {
  const { code } = await params;
  const from = topUpFrom(await searchParams);
  const query = from?.query ?? "";
  const mine = await getMyCreditOrder(code);
  if (!mine) {
    redirect(`${COURSE_LOGIN_PATH}?next=${encodeURIComponent(`${TOP_UP_PATH}/${encodeURIComponent(code)}${query}`)}`);
  }
  const { order } = mine;
  if (!order || order.status === "cancelled") redirect(TOP_UP_PATH + query);

  if (order.status === "paid") {
    return (
      <Container className="flex justify-center py-12">
        <div className="w-full max-w-md rounded-2xl border border-green-200 bg-paper p-6 text-center shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold text-ink">Đã nạp {order.credits} credit</h1>
          <p className="mt-2 text-sm text-muted">
            Tài khoản {mine.email} hiện có {mine.balance} credit.
          </p>
          {from ? (
            <a href={from.href} className={BTN}>
              {from.label}
            </a>
          ) : (
            <Link href={PRACTICE_PATH} className={BTN}>
              Chọn bài để tập
            </Link>
          )}
        </div>
      </Container>
    );
  }

  const help = <TransferHelp code={order.code} notYet="chưa thấy credit" />;
  return (
    <Container className="py-10 lg:py-14">
      <BankTransfer order={order} title={`Nạp ${order.credits} credit`} email={mine.email} help={help}>
        <PaymentWatch orderId={order.id} help={help} table="credit_orders" opens="credit được cộng" />
      </BankTransfer>
    </Container>
  );
}
