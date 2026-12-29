"use client";

import { useMemo, useState } from "react";
import { normalizeText } from "@/lib/music";
import { creditLabel, practicePlayerHref } from "@/lib/practice";

export interface PracticeItem {
  slug: string;
  title: string;
  artist: string;
  credits: number;
  freeBars: number;
  bars: number;
  draft: boolean;
  owned: boolean;
}

function offer(s: PracticeItem): string {
  if (s.owned || s.credits === 0) return "Tập cả bài";
  return s.freeBars > 0 ? `Tập thử ${s.freeBars} ô nhịp` : `${s.bars} ô nhịp`;
}

function SongList({ title, songs }: { title: string; songs: PracticeItem[] }) {
  if (!songs.length) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <ul className="mt-4 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {songs.map((s) => (
          <li key={s.slug} className="border-t border-border">
            {/* Màn hình tập là web tĩnh ngoài Next.js nên dùng thẻ a, không dùng Link */}
            <a href={practicePlayerHref(s.slug)} className="group flex items-center gap-4 py-4">
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-semibold text-ink group-hover:text-brass-deep">{s.title}</h3>
                <p className="truncate text-sm text-muted">
                  {[s.artist, offer(s)].filter(Boolean).join(" · ")}
                  {s.draft && " · Bản nháp"}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-brass-deep">
                {s.owned ? "Đã mở khóa" : creditLabel(s.credits)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Danh sách bài luyện: bài đã mở khóa lên trước; ô tìm gõ không dấu cũng được. */
export function PracticeCatalog({ songs }: { songs: PracticeItem[] }) {
  const [query, setQuery] = useState("");
  const found = useMemo(() => {
    const q = normalizeText(query.trim());
    return q ? songs.filter((s) => normalizeText(`${s.title} ${s.artist}`).includes(q)) : songs;
  }, [songs, query]);

  if (!songs.length) {
    return (
      <p className="mt-10 rounded-2xl border border-dashed border-border px-4 py-12 text-center text-muted">
        Chưa có bài luyện nào. Hãy quay lại sau nhé.
      </p>
    );
  }
  const mine = found.filter((s) => s.owned);
  return (
    <>
      {songs.length > 6 && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm tên bài, ca sĩ"
          aria-label="Tìm bài luyện"
          className="mt-8 w-full max-w-md rounded-full border border-border bg-paper px-5 py-2.5 text-ink outline-none focus:border-brass"
        />
      )}
      {!found.length && <p className="mt-8 text-muted">Không có bài nào khớp “{query}”.</p>}
      <SongList title="Bài của bạn" songs={mine} />
      <SongList title={mine.length ? "Các bài khác" : "Tất cả bài"} songs={found.filter((s) => !s.owned)} />
    </>
  );
}
