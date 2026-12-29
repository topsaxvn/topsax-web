import { createClient } from "@/lib/supabase/client";
import type { CourseStatus, Database } from "@/types/database";

const supabase = createClient();

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];

export type PracticeSongAdmin = Tables["practice_songs"]["Row"] & { sold: number };
export type CreditPackAdmin = Tables["credit_packs"]["Row"];
export type CreditOrderAdmin = Functions["admin_credit_orders"]["Returns"][number];

const AUDIO_BUCKET = "luyen-bai";

function check<T extends { error: { code?: string; message: string } | null }>(res: T): T {
  if (res.error) {
    throw new Error(
      res.error.code === "PGRST205" || res.error.code === "PGRST202"
        ? "Chưa chạy file SQL supabase/migrations/20261228000000_practice_songs.sql."
        : res.error.message,
    );
  }
  return res;
}

// Quyền do Supabase kiểm: RLS và is_admin() trong từng hàm.
export const practiceApi = {
  async listSongs(): Promise<PracticeSongAdmin[]> {
    const songs = check(await supabase.from("practice_songs").select("*").order("created_at", { ascending: false })).data ?? [];
    const sold = new Map<string, number>();
    for (const p of check(await supabase.from("practice_purchases").select("song_id")).data ?? [])
      sold.set(p.song_id, (sold.get(p.song_id) ?? 0) + 1);
    return songs.map((s) => ({ ...s, sold: sold.get(s.id) ?? 0 }));
  },

  async setStatus(id: string, status: CourseStatus): Promise<void> {
    check(await supabase.from("practice_songs").update({ status }).eq("id", id));
  },

  /** Xóa bài cùng nhạc đệm. Bài đã có người mở khóa thì máy chủ không cho xóa. */
  async removeSong(id: string): Promise<void> {
    const content = check(
      await supabase.from("practice_song_content").select("audio_path,free_audio_path").eq("song_id", id).maybeSingle(),
    ).data;
    const res = await supabase.from("practice_songs").delete().eq("id", id);
    if (res.error?.code === "23503") throw new Error("Bài này đã có người mở khóa nên không xóa được. Hãy gỡ đăng thay vì xóa.");
    check(res);
    const files = [content?.audio_path, content?.free_audio_path].filter((p): p is string => !!p);
    if (files.length) await supabase.storage.from(AUDIO_BUCKET).remove(files);
  },

  async listPacks(): Promise<CreditPackAdmin[]> {
    return check(await supabase.from("credit_packs").select("*").order("price")).data ?? [];
  },

  async addPack(credits: number, price: number): Promise<void> {
    check(await supabase.from("credit_packs").insert({ credits, price }));
  },

  async setPackActive(id: string, is_active: boolean): Promise<void> {
    check(await supabase.from("credit_packs").update({ is_active }).eq("id", id));
  },

  async removePack(id: string): Promise<void> {
    check(await supabase.from("credit_packs").delete().eq("id", id));
  },

  async listOrders(): Promise<CreditOrderAdmin[]> {
    return check(await supabase.rpc("admin_credit_orders")).data ?? [];
  },

  async confirmOrder(id: string): Promise<void> {
    check(await supabase.rpc("admin_confirm_credit_order", { p_order: id }));
  },

  async cancelOrder(id: string): Promise<void> {
    check(await supabase.rpc("admin_cancel_credit_order", { p_order: id }));
  },
};
