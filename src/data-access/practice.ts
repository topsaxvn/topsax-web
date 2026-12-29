import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

type Tables = Database["public"]["Tables"];
export type PracticeSongRow = Tables["practice_songs"]["Row"];
export type CreditOrderRow = Tables["credit_orders"]["Row"];
export type CreditPackRow = Tables["credit_packs"]["Row"];
export type CreditLedgerRow = Tables["credit_ledger"]["Row"];

export interface PracticeCard {
  song: PracticeSongRow;
  /** Người đang xem đã mở khóa bài này. */
  owned: boolean;
}

/** Các bài đang đăng, và những bài người đang xem đã mở khóa (RLS lọc). */
export async function getPracticeSongs(): Promise<{
  songs: PracticeCard[];
  user: { email: string } | null;
  balance: number;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const viewer = user ? { email: user.email ?? "" } : null;
  const { data: songs, error } = await supabase.from("practice_songs").select("*").order("title");
  // (chưa chạy file SQL của tính năng này)
  if (error?.code === "PGRST205") return { songs: [], user: viewer, balance: 0 };
  if (error) throw error;

  const [purchases, balance] = user
    ? await Promise.all([
        supabase.from("practice_purchases").select("song_id").eq("user_id", user.id),
        getBalance(supabase, user.id),
      ])
    : [{ data: [] as { song_id: string }[] }, 0];
  const owned = new Set((purchases.data ?? []).map((p) => p.song_id));
  return { songs: songs.map((song) => ({ song, owned: owned.has(song.id) })), user: viewer, balance };
}

export async function getBalance(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<number> {
  const { data } = await supabase.from("credit_wallets").select("balance").eq("user_id", userId).maybeSingle();
  return data?.balance ?? 0;
}

/** Có bài luyện nào đang đăng không (để hiện lối vào ở trang khóa học). */
export async function countPublishedPracticeSongs(): Promise<number> {
  const { count, error } = await createPublicClient()
    .from("practice_songs")
    .select("id", { count: "exact", head: true })
    .eq("status", "published");
  return error ? 0 : (count ?? 0);
}

/**
 * Bài luyện gắn với một bài cảm âm. Lỗi (kể cả khi chưa có bảng) thì coi như
 * không có: trang cảm âm vẫn phải hiện.
 */
export async function getPracticeForSong(camAmId: string): Promise<PracticeSongRow | null> {
  const { data } = await createPublicClient()
    .from("practice_songs")
    .select("*")
    .eq("cam_am_id", camAmId)
    .eq("status", "published")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  return data;
}

export async function getWallet(): Promise<{
  email: string;
  balance: number;
  packs: CreditPackRow[];
  ledger: CreditLedgerRow[];
  pending: CreditOrderRow[];
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const [balance, packs, ledger, pending] = await Promise.all([
    getBalance(supabase, user.id),
    supabase.from("credit_packs").select("*").eq("is_active", true).order("price"),
    supabase.from("credit_ledger").select("*").eq("user_id", user.id).order("id", { ascending: false }).limit(30),
    supabase
      .from("credit_orders")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
  ]);
  return {
    email: user.email ?? "",
    balance,
    packs: packs.data ?? [],
    ledger: ledger.data ?? [],
    pending: pending.data ?? [],
  };
}

/** Đơn nạp của chính người đang xem. */
export async function getMyCreditOrder(code: string): Promise<{ order: CreditOrderRow | null; balance: number; email: string } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: order }, balance] = await Promise.all([
    supabase.from("credit_orders").select("*").eq("code", code).eq("user_id", user.id).maybeSingle(),
    getBalance(supabase, user.id),
  ]);
  return { order, balance, email: user.email ?? "" };
}
