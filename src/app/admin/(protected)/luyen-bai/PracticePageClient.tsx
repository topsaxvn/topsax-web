"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  practiceApi,
  type CreditOrderAdmin,
  type CreditPackAdmin,
  type PracticeSongAdmin,
} from "@/lib/admin-api/practice";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDong } from "@/lib/payment";
import { creditLabel, practiceEditorHref, practicePlayerHref } from "@/lib/practice";
import { cn } from "@/lib/utils/cn";

const CARD = "mt-6 rounded-2xl border border-border bg-paper p-4 md:p-5";
const PILL = "rounded-full border px-2.5 py-0.5 text-xs font-medium";
const INPUT = "rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-brass";
const DARK = "rounded-full bg-ink px-4 py-2 text-sm text-paper hover:bg-ink-soft disabled:opacity-60";
const GREEN = "border-green-300 bg-green-50 text-green-800";

const STATUS: Record<CreditOrderAdmin["status"], [string, string]> = {
  pending: ["Chờ tiền", "border-brass bg-brass-soft/40 text-ink"],
  paid: ["Đã cộng credit", GREEN],
  cancelled: ["Đã hủy", "border-border text-muted"],
};

function when(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
}

interface Data {
  songs: PracticeSongAdmin[];
  packs: CreditPackAdmin[];
  orders: CreditOrderAdmin[];
}

export function PracticePageClient() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(
    () =>
      Promise.all([practiceApi.listSongs(), practiceApi.listPacks(), practiceApi.listOrders()]).then(
        ([songs, packs, orders]) => {
          setData({ songs, packs, orders });
          setError("");
        },
        (e: Error) => setError(e.message),
      ),
    [],
  );
  useEffect(() => {
    reload();
    // đơn nạp mới tự hiện khi trang đang mở
    const t = setInterval(reload, 20000);
    return () => clearInterval(t);
  }, [reload]);

  /** Làm một việc rồi tải lại; lỗi hiện ở đầu trang. */
  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa làm được, hãy thử lại.");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-ink">Luyện bài & credit</h1>
        {/* Trang soạn bài là web tĩnh ngoài Next.js nên dùng thẻ a */}
        <a href={practiceEditorHref(null)} className="rounded-full bg-brass px-4 py-2 text-sm font-semibold text-ink hover:bg-brass-soft">
          + Thêm bài luyện
        </a>
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {!data ? (
        !error && <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      ) : (
        <>
          <Songs songs={data.songs} act={act} />
          <Orders orders={data.orders} act={act} />
          <Packs packs={data.packs} act={act} />
          <p className="mt-6 text-sm text-muted">
            Cộng, trừ credit hoặc xem số dư của học viên ở trang{" "}
            <Link href="/admin/nguoi-dung" className="font-medium text-brass-deep underline">
              Người dùng
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}

type Act = (fn: () => Promise<void>) => Promise<void>;

function Songs({ songs, act }: { songs: PracticeSongAdmin[]; act: Act }) {
  return (
    <section className={CARD}>
      <h2 className="font-semibold text-ink">Bài luyện</h2>
      {songs.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Chưa có bài nào. Bấm “Thêm bài luyện” để tải bản nhạc và nhạc đệm lên.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {songs.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
              <div className="min-w-0 flex-1 basis-56">
                <a href={practiceEditorHref(s.id)} className="font-medium text-ink hover:text-brass-deep">
                  {s.title}
                </a>
                <p className="text-xs text-muted">
                  {[
                    s.artist,
                    `${s.bars} ô nhịp`,
                    s.credits > 0 && `tập thử ${Math.min(s.free_bars, s.bars)} ô`,
                    s.has_audio ? "nhạc đệm MP3" : "nhạc đệm MIDI",
                    s.cam_am_id && "gắn cảm âm",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <span className="text-ink-soft">
                {creditLabel(s.credits)} · {s.sold} người đã mở
              </span>
              <span className={cn(PILL, s.status === "published" ? GREEN : "border-border text-muted")}>
                {s.status === "published" ? "Đang đăng" : "Nháp"}
              </span>
              <span className="space-x-3 text-xs">
                <a href={practicePlayerHref(s.slug)} className="text-ink-soft hover:underline">
                  Mở
                </a>
                <button
                  type="button"
                  className="text-ink-soft hover:underline"
                  onClick={() => act(() => practiceApi.setStatus(s.id, s.status === "published" ? "draft" : "published"))}
                >
                  {s.status === "published" ? "Gỡ đăng" : "Đăng"}
                </button>
                {s.sold === 0 && (
                  <ConfirmButton
                    confirmMessage={`Xóa bài luyện “${s.title}” cùng nhạc đệm?`}
                    onConfirm={() => act(() => practiceApi.removeSong(s.id))}
                    className="text-red-600 hover:underline"
                  >
                    Xóa
                  </ConfirmButton>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Orders({ orders, act }: { orders: CreditOrderAdmin[]; act: Act }) {
  const pending = orders.filter((o) => o.status === "pending").length;
  return (
    <section className={CARD}>
      <h2 className="font-semibold text-ink">Đơn nạp credit{pending > 0 && ` · ${pending} đơn chờ tiền`}</h2>
      <p className="text-sm text-muted">
        Tiền về thì credit tự cộng, dùng chung điện thoại báo có với khóa học. Các tin báo có xem ở mục Thanh toán của một khóa học.
      </p>
      {orders.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Chưa có đơn nào.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">Mã</th>
                <th className="py-2 pr-3 font-medium">Học viên</th>
                <th className="py-2 pr-3 font-medium">Gói</th>
                <th className="py-2 pr-3 font-medium">Trạng thái</th>
                <th className="py-2 pr-3 font-medium">Tạo lúc</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2 pr-3 font-mono text-xs text-ink" title={o.transfer_note}>
                    {o.code}
                  </td>
                  <td className="py-2 pr-3">
                    <span className="text-ink">{o.buyer_name}</span>
                    <span className="block text-xs text-muted">{o.email}</span>
                  </td>
                  <td className="py-2 pr-3 text-ink-soft">
                    {o.credits} credit · {formatDong(o.amount)}
                  </td>
                  <td className="py-2 pr-3">
                    <span className={cn(PILL, STATUS[o.status][1])}>{STATUS[o.status][0]}</span>
                    {o.status === "paid" && (
                      <span className="block text-xs text-muted">
                        {o.paid_by === "admin" ? "xác nhận tay" : "tự động"}
                        {o.paid_at ? ` · ${when(o.paid_at)}` : ""}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-ink-soft">{when(o.created_at)}</td>
                  <td className="space-x-3 whitespace-nowrap py-2 text-right text-xs">
                    {o.status === "pending" && (
                      <>
                        <ConfirmButton
                          confirmMessage={`Đã nhận ${formatDong(o.amount)} cho đơn ${o.code}? ${o.email} sẽ được cộng ${o.credits} credit.`}
                          onConfirm={() => act(() => practiceApi.confirmOrder(o.id))}
                          className="text-green-700 hover:underline"
                        >
                          Xác nhận đã nhận tiền
                        </ConfirmButton>
                        <ConfirmButton
                          confirmMessage={`Hủy đơn ${o.code}?`}
                          onConfirm={() => act(() => practiceApi.cancelOrder(o.id))}
                          className="text-red-600 hover:underline"
                        >
                          Hủy
                        </ConfirmButton>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Packs({ packs, act }: { packs: CreditPackAdmin[]; act: Act }) {
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    await act(async () => {
      await practiceApi.addPack(Number(f.get("credits")), Number(f.get("price")));
      form.reset();
    });
  };
  return (
    <section className={CARD}>
      <h2 className="font-semibold text-ink">Gói credit</h2>
      <p className="text-sm text-muted">Các gói học viên chọn khi nạp. Muốn đổi giá: ẩn gói cũ, thêm gói mới.</p>
      {packs.length > 0 && (
        <ul className="mt-2 divide-y divide-border text-sm">
          {packs.map((p) => (
            <li key={p.id} className="flex items-center gap-4 py-2.5">
              <span className={cn("flex-1", p.is_active ? "text-ink" : "text-muted line-through")}>
                {p.credits} credit · {formatDong(p.price)}
              </span>
              <button type="button" className="text-xs text-ink-soft hover:underline" onClick={() => act(() => practiceApi.setPackActive(p.id, !p.is_active))}>
                {p.is_active ? "Ẩn" : "Bán lại"}
              </button>
              <ConfirmButton
                confirmMessage={`Xóa gói ${p.credits} credit?`}
                onConfirm={() => act(() => practiceApi.removePack(p.id))}
                className="text-xs text-red-600 hover:underline"
              >
                Xóa
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Số credit
          <input name="credits" type="number" min={1} step={1} required className={cn(INPUT, "w-28")} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Giá (đồng)
          <input name="price" type="number" min={1000} step={1000} required className={cn(INPUT, "w-36")} />
        </label>
        <button type="submit" className={DARK}>
          Thêm gói
        </button>
      </form>
    </section>
  );
}
