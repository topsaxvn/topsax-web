import type { Metadata } from "next";
import { CoursesPageClient } from "./CoursesPageClient";

export const metadata: Metadata = { title: "Khóa học", robots: { index: false, follow: false } };

export default function AdminCoursesPage() {
  return <CoursesPageClient />;
}
