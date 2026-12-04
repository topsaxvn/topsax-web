"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { sendCourseFeedback, type CourseFeedbackState } from "@/app/(public)/khoa-hoc/actions";
import { cn } from "@/lib/utils/cn";

const INPUT =
  "mt-1.5 w-full rounded-lg border border-border bg-paper px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brass";

const initialState: CourseFeedbackState = { status: "idle", message: "" };

/**
 * Bong bóng "Góp ý" nổi trên trang khóa học: bấm vào mở hộp thoại cho học viên
 * viết góp ý về nội dung (chung cả khóa hoặc một ngày cụ thể). Góp ý lưu vào
 * bảng course_feedback, admin xem ở /admin/khoa-hoc.
 *
 * Bong bóng chỉ là cái nút; vị trí do chỗ dùng quyết định (className): máy
 * tính nổi ở góc phải dưới, điện thoại nằm ngay trên popup sản phẩm.
 */
export function CourseFeedbackBubble({
  courseId,
  days,
  defaultDay,
  userEmail,
  className,
}: {
  courseId: string;
  days: { day: number; name: string }[];
  /** ngày học viên đang học: chọn sẵn trong hộp thoại */
  defaultDay?: number;
  userEmail: string | null;
  className?: string;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(sendCourseFeedback.bind(null, courseId), initialState);

  // gửi xong thì xóa nội dung đã viết (thông báo cảm ơn vẫn hiện trong hộp thoại)
  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);

  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-haspopup="dialog"
        className={cn(
          "inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-lg shadow-ink/20 transition-colors hover:bg-ink-soft",
          className,
        )}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          <path d="M8.5 11h7M8.5 14h4" />
        </svg>
        Góp ý
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-title`}
        // bấm ra ngoài hộp thoại (vào nền mờ) thì đóng
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-paper p-0 text-ink shadow-xl backdrop:bg-ink/40"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={`${id}-title`} className="text-lg font-semibold text-ink">
                Góp ý về khóa học
              </h2>
              <p className="mt-1 text-sm text-muted">
                Bài nào khó quá, giảng chỗ nào chưa rõ, nhạc hay thế bấm sai… cứ viết thẳng, TOPSAX đọc hết.
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Đóng"
              className="-mr-2 -mt-1 shrink-0 rounded-full p-2 text-muted hover:bg-paper-soft hover:text-ink"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <form ref={formRef} action={formAction} className="mt-4 space-y-4">
            {days.length > 0 && (
              <div>
                <label htmlFor={`${id}-day`} className="text-sm font-medium text-ink">
                  Góp ý cho
                </label>
                <select id={`${id}-day`} name="day" defaultValue={defaultDay ?? ""} className={INPUT}>
                  <option value="">Cả khóa học</option>
                  {days.map((d) => (
                    <option key={d.day} value={d.day}>
                      Ngày {d.day}
                      {d.name ? `: ${d.name}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor={`${id}-message`} className="text-sm font-medium text-ink">
                Nội dung góp ý
              </label>
              <textarea
                id={`${id}-message`}
                name="message"
                rows={5}
                required
                minLength={5}
                maxLength={2000}
                className={INPUT}
              />
            </div>

            {userEmail ? (
              <p className="text-sm text-muted">Gửi từ tài khoản {userEmail}.</p>
            ) : (
              <div>
                <label htmlFor={`${id}-contact`} className="text-sm font-medium text-ink">
                  Email hoặc số điện thoại <span className="font-normal text-muted">(không bắt buộc)</span>
                </label>
                <input id={`${id}-contact`} name="contact" maxLength={200} className={INPUT} />
                <p className="mt-1 text-xs text-muted">Để lại nếu bạn muốn TOPSAX trả lời.</p>
              </div>
            )}

            {state.status !== "idle" && (
              <p aria-live="polite" className={state.status === "success" ? "text-sm text-green-700" : "text-sm text-red-600"}>
                {state.message}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={close} className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft hover:text-ink">
                {state.status === "success" ? "Đóng" : "Để sau"}
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center justify-center rounded-full bg-brass px-5 py-2.5 text-sm font-semibold text-ink hover:bg-brass-soft disabled:opacity-60"
              >
                {pending ? "Đang gửi…" : "Gửi góp ý"}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}
