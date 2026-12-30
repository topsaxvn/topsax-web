/**
 * Công tắc mua bán trên web: khóa học có phí, credit, bài luyện.
 *
 * false: ẩn mọi nút mua và nạp, chuyển hướng các trang thanh toán (next.config.ts),
 * server action từ chối tạo đơn. Khóa học 0đ vẫn học bình thường; người đã có khóa
 * học vẫn vào học được; trang admin và báo có ngân hàng vẫn chạy.
 *
 * Mở bán lại: đổi thành true rồi deploy.
 */
export const SALES_OPEN: boolean = false;
