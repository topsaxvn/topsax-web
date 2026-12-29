"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usersApi, USERS_PER_PAGE, type UserRow } from "@/lib/admin-api/users";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDong } from "@/lib/payment";

function day(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("vi-VN") : "chưa";
}

export function UsersPageClient() {
  const [text, setText] = useState("");
  const [view, setView] = useState({ query: "", page: 0 });
  const [data, setData] = useState<{ users: UserRow[]; total: number } | null>(null);
  const [error, setError] = useState("");

  // gõ xong một nhịp mới tìm; đổi từ khóa thì về trang đầu
  useEffect(() => {
    const t = setTimeout(() => setView((v) => (v.query === text.trim() ? v : { query: text.trim(), page: 0 })), 300);
    return () => clearTimeout(t);
  }, [text]);

  useEffect(() => {
    let stale = false;
    usersApi.list(view.query, view.page).then(
      (d) => {
        if (stale) return;
        setData(d);
        setError("");
      },
      (e: Error) => !stale && setError(e.message),
    );
    return () => {
      stale = true;
    };
  }, [view]);

  const pages = data ? Math.ceil(data.total / USERS_PER_PAGE) : 0;

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink">Người dùng{data && ` · ${data.total}`}</h1>
      <p className="mt-1 text-sm text-muted">Mọi tài khoản đã đăng nhập. Bấm vào một người để cộng credit, mở khóa học hoặc bài luyện.</p>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tìm theo tên hoặc email"
        aria-label="Tìm người dùng"
        className="mt-5 w-full max-w-md rounded-lg border border-border bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-brass"
      />

      {error && (
        <p role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {!data ? (
        !error && <Skeleton className="mt-6 h-64 w-full rounded-2xl" />
      ) : data.users.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Không tìm thấy ai.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-paper p-4 md:p-5">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted">
              <tr>
                <th className="pb-2 pr-3 font-medium">Người dùng</th>
                <th className="pb-2 pr-3 text-right font-medium">Credit</th>
                <th className="pb-2 pr-3 text-right font-medium">Khóa học</th>
                <th className="pb-2 pr-3 text-right font-medium">Bài luyện</th>
                <th className="pb-2 pr-3 text-right font-medium">Đã chuyển khoản</th>
                <th className="pb-2 pr-3 font-medium">Đăng ký</th>
                <th className="pb-2 font-medium">Đăng nhập gần nhất</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.users.map((u) => (
                <tr key={u.user_id}>
                  <td className="py-2.5 pr-3">
                    <Link href={`/admin/nguoi-dung/${u.user_id}`} className="font-medium text-ink hover:text-brass-deep hover:underline">
                      {u.full_name || u.email}
                    </Link>
                    {u.is_admin && <span className="ml-2 rounded-full bg-brass-soft/50 px-2 py-0.5 text-xs text-ink">Admin</span>}
                    {u.full_name && <span className="block text-xs text-muted">{u.email}</span>}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-medium text-ink">{u.balance}</td>
                  <td className="py-2.5 pr-3 text-right text-ink-soft">{u.courses}</td>
                  <td className="py-2.5 pr-3 text-right text-ink-soft">{u.songs}</td>
                  <td className="py-2.5 pr-3 text-right text-ink-soft">{formatDong(u.paid)}</td>
                  <td className="py-2.5 pr-3 text-ink-soft">{day(u.created_at)}</td>
                  <td className="py-2.5 text-ink-soft">{day(u.last_sign_in_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center gap-4 text-sm">
          <button
            type="button"
            disabled={view.page === 0}
            onClick={() => setView({ ...view, page: view.page - 1 })}
            className="rounded-full border border-border px-4 py-1.5 text-ink hover:border-brass disabled:opacity-40"
          >
            Trước
          </button>
          <span className="text-muted">
            Trang {view.page + 1}/{pages}
          </span>
          <button
            type="button"
            disabled={view.page + 1 >= pages}
            onClick={() => setView({ ...view, page: view.page + 1 })}
            className="rounded-full border border-border px-4 py-1.5 text-ink hover:border-brass disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      )}
    </div>
  );
}
