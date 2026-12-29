"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { courseApi, type CourseAdmin } from "@/lib/admin-api/course";
import { practiceApi, type PracticeSongAdmin } from "@/lib/admin-api/practice";
import { usersApi, type UserDetail } from "@/lib/admin-api/users";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDong } from "@/lib/payment";
import { CREDIT_KIND_LABEL } from "@/lib/practice";
import { cn } from "@/lib/utils/cn";

const CARD = "mt-6 rounded-2xl border border-border bg-paper p-4 md:p-5";
const INPUT = "rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-brass";
const DARK = "rounded-full bg-ink px-4 py-2 text-sm text-paper hover:bg-ink-soft disabled:opacity-60";
const ORDER_STATUS: Record<UserDetail["orders"][number]["status"], string> = {
  pending: "Chờ tiền",
  paid: "Đã nhận tiền",
  cancelled: "Đã hủy",
};

function when(iso: string | null) {
  return iso ? new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "chưa";
}

type Act = (fn: () => Promise<string>) => Promise<void>;

export function UserPageClient({ id }: { id: string }) {
  const [user, setUser] = useState<UserDetail | null | undefined>(undefined);
  const [courses, setCourses] = useState<CourseAdmin[]>([]);
  const [songs, setSongs] = useState<PracticeSongAdmin[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const reload = useCallback(() => usersApi.get(id).then(setUser), [id]);
  useEffect(() => {
    const fail = (e: Error) => setMessage({ ok: false, text: e.message });
    reload().catch(fail);
    courseApi.listCourses().then(setCourses, fail);
    practiceApi.listSongs().then(setSongs, fail);
  }, [reload]);

  const act: Act = async (fn) => {
    setMessage(null);
    try {
      const text = await fn();
      await reload();
      setMessage({ ok: true, text });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "Chưa làm được, hãy thử lại." });
    }
  };

  return (
    <div>
      <Link href="/admin/nguoi-dung" className="text-sm text-brass-deep hover:underline">
        ← Tất cả người dùng
      </Link>
      {user && (
        <>
          <h1 className="mt-1 text-xl font-semibold text-ink">
            {user.full_name || user.email}
            {user.is_admin && <span className="ml-2 rounded-full bg-brass-soft/50 px-2 py-0.5 text-xs font-normal">Admin</span>}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {user.email} · đăng ký {when(user.created_at)} · đăng nhập gần nhất {when(user.last_sign_in_at)}
          </p>
        </>
      )}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={cn(
            "mt-4 rounded-2xl border px-4 py-3 text-sm",
            message.ok ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-700",
          )}
        >
          {message.text}
        </p>
      )}

      {user === undefined && !message && <Skeleton className="mt-6 h-64 w-full rounded-2xl" />}
      {user === null && <p className="mt-6 text-sm text-muted">Không có người dùng này.</p>}
      {user && (
        <>
          <Credits user={user} act={act} />
          <div className="grid gap-x-6 xl:grid-cols-2">
            <Access
              title="Khóa học"
              empty="Chưa có khóa học nào."
              choose="Chọn khóa học để mở"
              options={courses.filter((c) => !user.courses.some((x) => x.id === c.id)).map((c) => ({ id: c.id, title: c.title }))}
              onOpen={(course, title) =>
                act(async () => {
                  await courseApi.grant(course, user.email, "Admin mở");
                  return `Đã mở khóa học “${title}”.`;
                })
              }
            >
              {user.courses.map((c) => (
                <Row
                  key={c.id}
                  title={c.title}
                  sub={[`đã học ${c.days_done}/${c.total_days} ngày`, `mở ${when(c.created_at)}`, c.note].filter(Boolean).join(" · ")}
                  confirm={`Gỡ khóa học “${c.title}” của ${user.email}? Credit hoặc tiền đã trả không tự hoàn lại.`}
                  onRemove={() =>
                    act(async () => {
                      await courseApi.revoke(c.id, user.user_id);
                      return `Đã gỡ khóa học “${c.title}”.`;
                    })
                  }
                />
              ))}
            </Access>
            <Access
              title="Bài luyện"
              empty="Chưa mở khóa bài nào."
              choose="Chọn bài để tặng"
              options={songs.filter((s) => !user.songs.some((x) => x.id === s.id)).map((s) => ({ id: s.id, title: s.title }))}
              onOpen={(song, title) =>
                act(async () => {
                  await usersApi.setSong(user.user_id, song, true);
                  return `Đã mở bài “${title}”.`;
                })
              }
            >
              {user.songs.map((s) => (
                <Row
                  key={s.id}
                  title={s.title}
                  sub={`${s.credits > 0 ? `${s.credits} credit` : "không mất credit"} · mở ${when(s.created_at)}`}
                  confirm={`Gỡ bài “${s.title}” của ${user.email}? Credit đã trả không tự hoàn lại.`}
                  onRemove={() =>
                    act(async () => {
                      await usersApi.setSong(user.user_id, s.id, false);
                      return `Đã gỡ bài “${s.title}”.`;
                    })
                  }
                />
              ))}
            </Access>
          </div>
          <Orders user={user} />
        </>
      )}
    </div>
  );
}

function Credits({ user, act }: { user: UserDetail; act: Act }) {
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    await act(async () => {
      const balance = await usersApi.addCredits(user.email, Number(f.get("delta")), String(f.get("note")).trim());
      form.reset();
      return `Số dư mới: ${balance} credit.`;
    });
  };
  return (
    <section className={CARD}>
      <h2 className="font-semibold text-ink">Credit: {user.balance}</h2>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Cộng (số âm để trừ)
          <input name="delta" type="number" step={1} required className={cn(INPUT, "w-36")} />
        </label>
        <label className="flex min-w-48 max-w-md flex-1 flex-col gap-1 text-xs text-muted">
          Ghi chú (học viên thấy)
          <input name="note" maxLength={100} className={INPUT} />
        </label>
        <button type="submit" className={DARK}>
          Cập nhật
        </button>
      </form>
      {user.ledger.length > 0 && (
        <ul className="mt-4 max-h-72 divide-y divide-border overflow-y-auto border-t border-border text-sm">
          {user.ledger.map((l) => (
            <li key={l.id} className="flex items-baseline gap-4 py-2">
              <span className="min-w-0 flex-1 text-ink">
                {CREDIT_KIND_LABEL[l.kind]}
                {l.note && `: ${l.note}`}
                <span className="ml-2 text-xs text-muted">{when(l.created_at)}</span>
              </span>
              <span className={cn("font-semibold", l.delta > 0 ? "text-green-700" : "text-ink")}>
                {l.delta > 0 ? "+" : "−"}
                {Math.abs(l.delta)}
              </span>
              <span className="w-16 text-right text-muted">còn {l.balance_after}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Access({
  title,
  empty,
  choose,
  options,
  onOpen,
  children,
}: {
  title: string;
  empty: string;
  choose: string;
  options: { id: string; title: string }[];
  onOpen: (id: string, title: string) => Promise<void>;
  children: ReactNode[];
}) {
  const [picked, setPicked] = useState("");
  const option = options.find((o) => o.id === picked);
  return (
    <section className={CARD}>
      <h2 className="font-semibold text-ink">
        {title}: {children.length}
      </h2>
      {options.length > 0 && (
        <div className="mt-3 flex gap-3">
          <select value={option ? picked : ""} onChange={(e) => setPicked(e.target.value)} aria-label={choose} className={cn(INPUT, "min-w-0 flex-1")}>
            <option value="">{choose}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
          <button type="button" disabled={!option} onClick={() => option && onOpen(option.id, option.title)} className={DARK}>
            Mở
          </button>
        </div>
      )}
      {children.length ? (
        <ul className="mt-3 divide-y divide-border text-sm">{children}</ul>
      ) : (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      )}
    </section>
  );
}

function Row({ title, sub, confirm, onRemove }: { title: string; sub: string; confirm: string; onRemove: () => Promise<void> }) {
  return (
    <li className="flex items-center gap-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="text-ink">{title}</span>
        <span className="block text-xs text-muted">{sub}</span>
      </span>
      <ConfirmButton confirmMessage={confirm} onConfirm={onRemove} className="text-xs text-red-600 hover:underline">
        Gỡ
      </ConfirmButton>
    </li>
  );
}

function Orders({ user }: { user: UserDetail }) {
  return (
    <section className={CARD}>
      <h2 className="font-semibold text-ink">Đơn chuyển khoản: {user.orders.length}</h2>
      {user.orders.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Chưa có đơn nào.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {user.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2.5">
              <span className="font-mono text-xs text-ink">{o.code}</span>
              <span className="min-w-0 flex-1 text-ink">{o.item}</span>
              <span className="text-ink-soft">{formatDong(o.amount)}</span>
              <span className={o.status === "paid" ? "text-green-700" : "text-muted"}>{ORDER_STATUS[o.status]}</span>
              <span className="text-xs text-muted">{when(o.paid_at ?? o.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
