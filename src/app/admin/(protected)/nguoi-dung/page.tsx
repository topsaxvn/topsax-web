import type { Metadata } from "next";
import { UsersPageClient } from "./UsersPageClient";

export const metadata: Metadata = { title: "Người dùng", robots: { index: false, follow: false } };

export default function AdminUsersPage() {
  return <UsersPageClient />;
}
