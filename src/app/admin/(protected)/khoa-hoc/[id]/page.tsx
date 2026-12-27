import type { Metadata } from "next";
import { CoursePageClient } from "./CoursePageClient";

export const metadata: Metadata = { title: "Quản lý khóa học", robots: { index: false, follow: false } };

export default function AdminCoursePage() {
  return <CoursePageClient />;
}
