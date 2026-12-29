import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/course/SignOutButton";
import { PracticeCatalog } from "@/components/practice/PracticeCatalog";
import { Container } from "@/components/ui/Container";
import { getPracticeSongs } from "@/data-access/practice";
import { COURSE_LOGIN_PATH } from "@/lib/course";
import { PRACTICE_PATH, TOP_UP_PATH, creditLabel } from "@/lib/practice";
import { absoluteUrl } from "@/lib/seo";

// Bài đã mở khóa và số credit đổi theo người xem: luôn render mới.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Luyện saxophone theo bài hát",
  description:
    "Tập saxophone theo từng bài hát trên TOPSAX: bản nhạc chạy theo nhạc đệm, đổi tone, đổi tốc độ, chọn đoạn để tập, bật tắt kèn mẫu.",
  alternates: { canonical: absoluteUrl(PRACTICE_PATH) },
};

export default async function PracticeListPage() {
  const { songs, user, balance } = await getPracticeSongs();

  return (
    <Container className="py-10 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Luyện theo bài hát</h1>
          <p className="mt-3 text-muted">
            Bản nhạc chạy theo nhạc đệm. Đổi tone, chỉnh nhanh chậm, chọn đoạn khó để tập lại, bật tắt kèn mẫu.
          </p>
        </div>
        <div className="text-sm text-muted">
          {user ? (
            <div className="flex flex-col gap-2 sm:items-end">
              <p>
                Bạn có <strong className="text-ink">{balance > 0 ? creditLabel(balance) : "0 credit"}</strong> ·{" "}
                <Link href={TOP_UP_PATH} className="font-medium text-brass-deep underline">
                  Nạp thêm
                </Link>
              </p>
              <SignOutButton email={user.email} />
            </div>
          ) : (
            <Link href={`${COURSE_LOGIN_PATH}?next=${PRACTICE_PATH}`} className="font-medium text-brass-deep underline">
              Đăng nhập để xem bài đã mở khóa
            </Link>
          )}
        </div>
      </div>

      <PracticeCatalog
        songs={songs.map(({ song, owned }) => ({
          slug: song.slug,
          title: song.title,
          artist: song.artist,
          credits: song.credits,
          freeBars: Math.min(song.free_bars, song.bars),
          bars: song.bars,
          draft: song.status === "draft",
          owned,
        }))}
      />
    </Container>
  );
}
