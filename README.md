# WP Auto Sync Pipeline

Ứng dụng tự động hoá việc thu thập, xử lý và đăng tải bài viết từ một website WordPress (nguồn) sang một website WordPress khác (đích) với kiến trúc Clean Architecture trên nền tảng **NestJS**.

## 🌟 Các Tính Năng Nổi Bật

- **Cào Nội Dung Tự Động:** Lấy toàn bộ nội dung bài viết, tiêu đề, ảnh đại diện, danh mục (categories), và thẻ (tags) từ trang WordPress nguồn.
- **Xử Lý Ảnh Chuyên Sâu (Sharp):** Tự động tải tất cả các ảnh trong bài viết, thay đổi kích thước (max 1000px), nén sang định dạng `WebP` để tối ưu tốc độ tải trang, sau đó tự động thay thế link ảnh gốc bằng link ảnh mới trên server đích. Vượt rào lỗi 403 Forbidden bằng cách mô phỏng trình duyệt thật.
- **Tự Động Làm Sạch Rác (Cheerio):** 
  - Gỡ bỏ toàn bộ liên kết (links) trỏ về website nguồn hoặc link tương đối, nhưng vẫn giữ nguyên đoạn text (rất hữu ích để phá Table of Contents trỏ link ra ngoài).
  - Tự động phát hiện và xoá bỏ tận gốc các đoạn thông tin liên hệ rác (số điện thoại, email, địa chỉ) của website nguồn.
- **Tối Ưu Chuẩn SEO (Rank Math):** 
  - Đẩy trực tiếp các thiết lập SEO lên plugin Rank Math của WordPress đích.
  - Tự động tách các Thẻ (Tags) và Danh mục (Categories) để làm danh sách "Từ Khoá Chính" (Focus Keywords) cho Rank Math SEO.
- **Hàng Đợi Xử Lý (Queue):** Các task đồng bộ được đưa vào hàng đợi xử lý tuần tự (mỗi task cách nhau 5 giây) để tránh việc bị block IP hoặc dính Rate Limit của API.
- **Đồng Bộ Hoá Danh Mục & Thẻ:** Tự động tạo mới Danh mục hoặc Thẻ trên website đích nếu chúng chưa tồn tại.

---

## 🚀 Hướng Dẫn Cài Đặt

### 1. Yêu Cầu Hệ Thống
- Đã cài đặt **Node.js** (Khuyên dùng v18.x trở lên).
- Đã cài đặt **npm**.

### 2. Cài Đặt Thư Viện
Mở Terminal tại thư mục gốc của dự án và chạy lệnh:
```bash
npm install
```

### 3. Cấu Hình Biến Môi Trường (.env)
Tạo hoặc mở file `.env` ở thư mục gốc của dự án và cấu hình các thông số sau:

```env
# Trang WordPress nguồn (Nơi cào bài)
SOURCE_URL=https://maycongnghiepquangminh.com

# Trang WordPress đích (Nơi đăng bài)
WP_URL=https://phugiagiocha.vn

# Tài khoản Application Passwords của WP đích
# (Lấy trong User > Profile > Application Passwords của WordPress đích)
WP_USERNAME=dev
WP_APP_PASSWORD=xxxx xxxx xxxx xxxx xxxx xxxx

# (Tuỳ chọn) Nếu dùng tính năng AI sau này
OPENAI_API_KEY=sk-xxx
```

---

## 💻 Hướng Dẫn Sử Dụng

### Khởi Động Server
Để chạy server và áp dụng tính năng tự động reload khi sửa code, bạn dùng lệnh:
```bash
npm run start:dev
```
Nếu thành công, server sẽ báo: `Application is running on: http://localhost:3000`

### Các API Endpoints Chính

Hệ thống có cung cấp sẵn giao diện Swagger để bạn test API. Bạn có thể truy cập qua trình duyệt:
👉 **http://localhost:3000/api**

**1. Đồng bộ 1 bài viết bất kỳ bằng ID**
- **Endpoint:** `POST /sync/post/{id}`
- **Cách dùng:** Gửi ID của bài viết trên trang nguồn. App sẽ đưa bài này vào Queue và trả về thông báo.
- **Ví dụ:** Cào bài có ID `944`.

**2. Xem trạng thái tiến trình đẩy (Queue)**
- **Endpoint:** `GET /sync/queue`
- **Tác dụng:** Xem xem hệ thống đang xử lý bài nào, còn bao nhiêu bài chưa xử lý và lịch sử các bài đã thành công/thất bại.

---

## 🛠 Tuỳ Chỉnh Nâng Cao (Dành Cho Dev)

Nếu bạn muốn thay đổi logic lọc rác của `Cheerio`, bạn có thể vào file:
`src/core/application/use-cases/process-sync-post.use-case.ts`
Tại đây có chứa mảng quét các cụm từ rác (ví dụ: `facebook:máycôngnghiệp`, `địachỉ:58/11`, v.v.). Bạn có thể thêm/bớt tuỳ ý theo yêu cầu của dự án.

## ⚠️ Lưu Ý
- Trong lúc hệ thống đang đồng bộ bài viết (Terminal liên tục nhảy log), **KHÔNG ĐƯỢC TẮT TERMINAL**. Việc tắt Terminal sẽ xoá sạch hàng đợi và huỷ bỏ các tiến trình đang chạy dở dang.
- File ảnh tải về đều được nén bằng thư viện `Sharp`. Hãy chắc chắn máy tính của bạn cho phép biên dịch native module (thường NodeJS cài trên Windows/Mac/Linux hiện đại đều đã support sẵn).
