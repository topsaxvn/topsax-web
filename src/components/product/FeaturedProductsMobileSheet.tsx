"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ProductSummary } from "@/data-access/products";
import { getProductHref } from "@/lib/product-url";
import { priceLabel } from "@/lib/utils/format";

// Popup sản phẩm nổi bật dưới đáy màn hình cho trang Cảm âm trên mobile -
// thay cho thanh liên hệ (đã ẩn riêng ở MobileContactBar), cho phép thu nhỏ
// lại thành một thanh gọn khi người dùng muốn đọc cảm âm không bị che.
//
// footer: một thanh luôn nằm dưới cùng, dưới popup (trang khóa học: nút
// "Đăng nhập bằng Google để học" / "Học tiếp" nổi để bấm lúc nào cũng được).
// above: thứ nổi ngay phía trên popup, sát mép phải (trang khóa học: bong bóng
// "Góp ý"); đi theo popup khi thu nhỏ / mở rộng nên không bao giờ bị che.
export function FeaturedProductsMobileSheet({
  products,
  title = "Sản phẩm nổi bật",
  id = "cam-am-featured-sheet",
  footer,
  above,
}: {
  products: ProductSummary[];
  title?: string;
  id?: string;
  footer?: ReactNode;
  above?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(true);

  if (products.length === 0 && !footer && !above) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
      {above && <div className="absolute bottom-full right-4 mb-3">{above}</div>}
      {products.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-controls={id}
            className="flex w-full items-center justify-between border-t border-border bg-paper px-4 py-3 text-xs font-semibold uppercase tracking-wide text-brass-deep"
          >
            {title}
            <span
              aria-hidden
              className={`transition-transform ${expanded ? "" : "rotate-180"}`}
            >
              ▾
            </span>
          </button>

          {expanded && (
            <div
              id={id}
              className="border-t border-border bg-paper px-4 pb-4 pt-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]"
            >
              <div className="flex gap-3 overflow-x-auto pb-1">
                {products.map((product) => (
                  <Link
                    key={product.id}
                    href={getProductHref(product)}
                    className="w-28 shrink-0"
                  >
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-paper-soft">
                      {product.thumbnailUrl ? (
                        <Image
                          src={product.thumbnailUrl}
                          alt={product.name}
                          fill
                          sizes="112px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] text-muted">
                          Chưa có ảnh
                        </div>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs font-medium text-ink">
                      {product.name}
                    </p>
                    <p className="text-xs font-semibold text-ink">
                      {priceLabel(product.price, product.currency)}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {footer}
    </div>
  );
}
