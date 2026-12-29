import { createClient } from "@/lib/supabase/client";
import type { CourseOrderStatus, CreditEntryKind, Database } from "@/types/database";

const supabase = createClient();

export type UserRow = Database["public"]["Functions"]["admin_list_users"]["Returns"][number];

/** Kết quả của admin_user_detail (supabase/migrations/20261229000000_course_credits_users.sql). */
export interface UserDetail {
  user_id: string;
  email: string;
  full_name: string;
  created_at: string;
  last_sign_in_at: string | null;
  is_admin: boolean;
  balance: number;
  courses: { id: string; title: string; note: string; created_at: string; total_days: number; days_done: number }[];
  songs: { id: string; title: string; artist: string; credits: number; created_at: string }[];
  ledger: { id: number; delta: number; balance_after: number; kind: CreditEntryKind; note: string; created_at: string }[];
  orders: {
    id: string;
    code: string;
    item: string;
    amount: number;
    status: CourseOrderStatus;
    paid_by: string;
    created_at: string;
    paid_at: string | null;
  }[];
}

function check<T extends { error: { code?: string; message: string } | null }>(res: T): T {
  if (res.error) {
    throw new Error(
      res.error.code === "PGRST202"
        ? "Chưa chạy file SQL supabase/migrations/20261229000000_course_credits_users.sql."
        : res.error.message,
    );
  }
  return res;
}

export const USERS_PER_PAGE = 50;

// Quyền do is_admin() trong từng hàm kiểm.
export const usersApi = {
  async list(query: string, page: number): Promise<{ users: UserRow[]; total: number }> {
    const users =
      check(
        await supabase.rpc("admin_list_users", { p_query: query, p_limit: USERS_PER_PAGE, p_offset: page * USERS_PER_PAGE }),
      ).data ?? [];
    return { users, total: users[0]?.total ?? 0 };
  },

  async get(id: string): Promise<UserDetail | null> {
    const res = await supabase.rpc("admin_user_detail", { p_user: id });
    // 22P02: id trên URL không phải uuid -> coi như không có người này
    if (res.error?.code === "22P02") return null;
    return check(res).data as unknown as UserDetail | null;
  },

  /** Số dư mới. Số âm để trừ. */
  async addCredits(email: string, delta: number, note: string): Promise<number> {
    return check(await supabase.rpc("admin_add_credits", { p_email: email, p_delta: delta, p_note: note })).data ?? 0;
  },

  async setSong(userId: string, songId: string, open: boolean): Promise<void> {
    check(await supabase.rpc("admin_set_practice_song", { p_user: userId, p_song: songId, p_open: open }));
  },
};
