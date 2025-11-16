# LibAdmin (Admin Profile)

Trang quản trị thư viện được tách thành các module riêng, mỗi module kế thừa giao diện từ `Frontend/user-profile/css/style.css` để đồng bộ trải nghiệm với cổng người dùng.

## Cấu trúc

- `index.html` – bảng điều khiển tổng quan, hiển thị thống kê nhanh và liên kết tới các trang chức năng.
- `books.html` – quản lý danh mục sách: thêm mới, lọc, tồn kho, thể loại, bảng danh mục.
- `readers.html` – quản lý độc giả/học sinh: biểu mẫu hồ sơ, bộ lọc, bảng hồ sơ.
- `borrow.html` – quản lý mượn & trả: tạo phiếu, xử lý trả, tính phạt, lịch sử mượn trả.
- `accounts.html` – quản lý tài khoản & phân quyền: tạo tài khoản, đổi mật khẩu, phân quyền, khóa/xóa.
- `reports.html` – báo cáo & thống kê: số liệu tổng quan, top sách, cảnh báo hết hàng/hết hạn.
- `css/style.css` – lớp phủ dành cho admin, tận dụng biến màu/typography từ user-profile.

## Sử dụng

1. Mở bất kỳ file `.html` nào trong trình duyệt (nhấp đôi trong VS Code Explorer hoặc mở bằng một server tĩnh).
2. Sidebar luôn cố định giúp chuyển trang nhanh; trạng thái trang hiện tại được đánh dấu bằng lớp `is-active`.
3. Các liên kết nhanh trong `index.html` trỏ tới đúng anchor (`#inventory`, `#roles`, `#history`, ... ) trên từng trang chuyên trách.

> Gợi ý: Nếu cần thêm JS hoặc kết nối API, tạo file `js/` riêng và include sau hai thẻ CSS để giữ cấu trúc rõ ràng.
