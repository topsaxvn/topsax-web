import type { PracticeSongRow } from "@/data-access/practice";
import { creditLabel, practicePlayerHref } from "@/lib/practice";

/** Lối vào màn hình tập đặt trong trang cảm âm. */
export function PracticeLink({ song }: { song: PracticeSongRow }) {
  const free = Math.min(song.free_bars, song.bars);
  return (
    <a
      href={practicePlayerHref(song.slug)}
      className="mt-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-2xl bg-ink px-5 py-4 text-paper hover:bg-ink-soft"
    >
      <span className="min-w-0">
        <span className="block font-semibold">Tập bài này với bản nhạc và nhạc đệm</span>
        <span className="block text-sm text-paper/70">
          {song.credits === 0
            ? "Đổi tone, đổi tốc độ, chọn đoạn. Miễn phí cả bài."
            : `Đổi tone, đổi tốc độ, chọn đoạn. ${free ? `Tập thử ${free} ô nhịp, cả bài` : "Cả bài"} ${creditLabel(song.credits)}.`}
        </span>
      </span>
      <span className="rounded-full bg-brass px-5 py-2 text-sm font-semibold text-ink">
        {song.credits === 0 || free ? "Vào tập" : "Xem bài"}
      </span>
    </a>
  );
}
