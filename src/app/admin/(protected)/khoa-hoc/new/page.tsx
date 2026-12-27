import type { Metadata } from "next";
import { NewCoursePageClient } from "./NewCoursePageClient";

export const metadata: Metadata = { title: "Thêm khóa học", robots: { index: false, follow: false } };

export default function NewCoursePage() {
  return <NewCoursePageClient />;
}
