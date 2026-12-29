import type { ReactNode } from "react";
import QRCode from "qrcode";
import { CopyButton } from "@/components/course/PaymentWatch";
import { siteConfig } from "@/lib/site-config";
import { bankAccountFromEnv, formatDong, vietQrPayload } from "@/lib/payment";

interface TransferOrder {
  code: string;
  amount: number;
  transfer_note: string;
}

/** "Đã chuyển mà chưa mở? Nhắn Zalo ... kèm mã đơn" */
export function TransferHelp({ code, notYet }: { code: string; notYet: string }) {
  return (
    <>
      Đã chuyển mà {notYet}? Nhắn{" "}
      <a href={siteConfig.zaloUrl} className="font-medium text-brass-deep underline">
        Zalo {siteConfig.phone}
      </a>{" "}
      kèm mã đơn <strong>{code}</strong>.
    </>
  );
}

/** Mã QR và thông tin chuyển khoản của một đơn (mua khóa học, nạp credit). */
export async function BankTransfer({
  order,
  title,
  email,
  help,
  children,
}: {
  order: TransferOrder;
  title: string;
  email: string;
  help: ReactNode;
  /** Phần theo dõi tiền về, dưới bảng thông tin. */
  children: ReactNode;
}) {
  const account = bankAccountFromEnv();
  if (!account) {
    return (
      <p className="mx-auto max-w-md rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Trang thanh toán chưa được cấu hình tài khoản nhận tiền. {help}
      </p>
    );
  }

  // QR tạo ngay trên máy chủ từ chuỗi VietQR, không gọi dịch vụ ngoài
  const qr = await QRCode.toString(vietQrPayload(account, order.amount, order.transfer_note), {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#1a1410", light: "#ffffff" },
  });

  const rows: [string, string, boolean][] = [
    ["Ngân hàng", account.bankName, false],
    ["Số tài khoản", account.accountNo, true],
    ["Chủ tài khoản", account.accountName, false],
    ["Số tiền", formatDong(order.amount), false],
    ["Nội dung", order.transfer_note, true],
  ];

  return (
    <div className="mx-auto grid max-w-3xl gap-8 md:grid-cols-[300px_minmax(0,1fr)]">
      <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
        <div className="aspect-square w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="mt-2 text-center text-xs text-muted">Mở app ngân hàng → Quét mã QR</p>
      </div>

      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brass-deep">Thanh toán</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">{title}</h1>
        <p className="mt-1 text-sm text-muted">
          Đơn {order.code} · {email}
        </p>

        <dl className="mt-5 divide-y divide-border rounded-2xl border border-border bg-paper text-sm">
          {rows.map(([k, v, copy]) => (
            <div key={k} className="flex items-center gap-3 px-4 py-2.5">
              <dt className="w-28 shrink-0 text-muted">{k}</dt>
              <dd className="min-w-0 flex-1 break-words font-medium text-ink">{v}</dd>
              {copy && <CopyButton value={v} label={k.toLowerCase()} />}
            </div>
          ))}
        </dl>

        <p className="mt-3 text-sm text-ink-soft">
          Quét mã thì số tiền và nội dung đã điền sẵn. Nếu chuyển tay, hãy <strong>giữ nguyên nội dung</strong> — hệ thống
          nhận ra bạn nhờ mã <strong>{order.code}</strong> ở đầu.
        </p>

        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
