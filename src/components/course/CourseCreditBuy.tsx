"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

const MAIN = "inline-flex w-full items-center justify-center rounded-full bg-brass px-6 py-3 text-sm font-semibold text-ink hover:bg-brass-soft disabled:opacity-60";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={MAIN}>
      {pending ? "Đang mở…" : "Đồng ý"}
    </button>
  );
}

/** Trả học phí bằng credit; hỏi lại một lần trước khi trừ. */
export function CourseCreditBuy({ credits, balance, action }: { credits: number; balance: number; action: () => Promise<void> }) {
  const [ask, setAsk] = useState(false);
  if (!ask) {
    return (
      <button type="button" onClick={() => setAsk(true)} className={`${MAIN} mt-3`}>
        Mua bằng {credits} credit
      </button>
    );
  }
  return (
    <form action={action} className="mt-3 rounded-xl bg-paper-soft p-4">
      <p className="mb-3 text-sm text-ink">
        Dùng {credits} trong {balance} credit của bạn cho khóa học này?
      </p>
      <Submit />
      <button type="button" onClick={() => setAsk(false)} className="mt-2 w-full py-1.5 text-sm text-muted hover:text-ink">
        Để sau
      </button>
    </form>
  );
}
