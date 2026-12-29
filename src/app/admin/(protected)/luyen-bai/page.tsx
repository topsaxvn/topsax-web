import type { Metadata } from "next";
import { PracticePageClient } from "./PracticePageClient";

export const metadata: Metadata = { title: "Luyện bài & credit", robots: { index: false, follow: false } };

export default function AdminPracticePage() {
  return <PracticePageClient />;
}
