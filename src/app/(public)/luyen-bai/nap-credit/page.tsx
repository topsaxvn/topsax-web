import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { getWallet } from "@/data-access/practice";
import { COURSE_LOGIN_PATH } from "@/lib/course";
import { formatDong } from "@/lib/payment";
import { CREDIT_KIND_LABEL, PRACTICE_PATH, TOP_UP_PATH, topUpFrom } from "@/lib/practice";
import { siteConfig } from "@/lib/site-config";
import { topUp } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nạp credit",
  robots: { index: false, follow: false },
};

function when(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
}

export default async function TopUpPage({
  searchParams,
}: {
  searchParams: Promise<{ bai?: string; khoa?: string; loi?: string }>;
}) {
  const q = await searchParams;
  const from = topUpFrom(q);
  const query = from?.query ?? "";
  const wallet = await getWallet();
  if (!wallet) redirect(`${COURSE_LOGIN_PATH}?next=${encodeURIComponent(TOP_UP_PATH + query)}`);

  return (
    <Container className="py-10 lg:py-14">
      <div className="mx-auto max-w-3xl">
        {from ? (
          <a href={from.href} className="text-sm text-muted hover:text-ink">
            ← {from.label}
          </a>
        ) : (
          <Link href={PRACTICE_PATH} className="text-sm text-muted hover:text-ink">
            ← Các bài luyện
          </Link>
        )}
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">Nạp credit</h1>
        <p className="mt-2 text-muted">
          Bạn đang có <strong className="text-ink">{wallet.balance} credit</strong> trong tài khoản {wallet.email}. Dùng credit để mở
          khóa bài luyện và khóa học, mở rồi thì học mãi.
        </p>

        {q.loi && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            Chưa tạo được đơn nạp. Hãy thử lại, hoặc nhắn Zalo {siteConfig.phone}.
          </p>
        )}

        {wallet.pending.length > 0 && (
          <ul className="mt-6 space-y-2">
            {wallet.pending.map((o) => (
              <li key={o.id}>
                <Link
                  href={`${TOP_UP_PATH}/${o.code}${query}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brass bg-brass-soft/30 px-4 py-3 text-sm text-ink hover:bg-brass-soft/50"
                >
                  <span>
                    Đơn {o.code} đang chờ chuyển khoản: {o.credits} credit, {formatDong(o.amount)}
                  </span>
                  <span className="font-semibold">Xem mã QR</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {wallet.packs.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-muted">
            Chưa mở nạp tự động. Nhắn{" "}
            <a href={siteConfig.zaloUrl} className="font-medium text-brass-deep underline">
              Zalo {siteConfig.phone}
            </a>{" "}
            để được nạp.
          </p>
        ) : (
          <form action={topUp} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {from && <input type="hidden" name={from.param} value={from.slug} />}
            {wallet.packs.map((p) => (
              <button
                key={p.id}
                type="submit"
                name="pack"
                value={p.id}
                className="rounded-2xl border border-border bg-paper p-5 text-left hover:border-brass hover:shadow-md"
              >
                <span className="block text-2xl font-bold text-ink">{p.credits} credit</span>
                <span className="mt-1 block text-lg font-semibold text-brass-deep">{formatDong(p.price)}</span>
                <span className="mt-1 block text-sm text-muted">{formatDong(Math.round(p.price / p.credits))} mỗi credit</span>
              </button>
            ))}
          </form>
        )}

        {wallet.ledger.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-semibold text-ink">Lịch sử credit</h2>
            <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
              {wallet.ledger.map((l) => (
                <li key={l.id} className="flex items-baseline gap-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="text-ink">
                      {CREDIT_KIND_LABEL[l.kind]}
                      {l.note && `: ${l.note}`}
                    </span>
                    <span className="block text-xs text-muted">{when(l.created_at)}</span>
                  </span>
                  <span className={l.delta > 0 ? "font-semibold text-green-700" : "font-semibold text-ink"}>
                    {l.delta > 0 ? "+" : "−"}
                    {Math.abs(l.delta)}
                  </span>
                  <span className="w-16 text-right text-muted">còn {l.balance_after}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Container>
  );
}
