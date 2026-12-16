# My Mazda

Trang [My Mazda](https://trungluong1509.github.io/my-mazda/) chạy trực tiếp trên GitHub Pages, không cần tài khoản, Node.js hay máy chủ riêng.

## PQI Report
- Mở BCKT, kiểm tra bốn trang, dùng Muse.ai bằng cách sao chép yêu cầu và dán kết quả JSON nếu cần. Chỉ gửi nội dung bạn được phép chia sẻ. Dịch vụ bên ngoài có thể giới hạn truy cập từ trình duyệt.
- Bấm Sao chép script và tải ZIP. Trình duyệt không tự chạy tệp Windows. Giải nén bộ điền rồi dùng DIEN_PQI.bat với Edge IE mode nếu được phép. Có thể dùng script thủ công. Tự kiểm tra nội dung trước khi gửi.
- Báo cáo tổng hợp lưu các phiên bản, trạng thái đã tải lên và xuất Excel theo ngày bán hoặc ngày sửa chữa. Chọn hồ sơ để chuyển tên lỗi, dòng xe và số PQI sang Theo dõi MC.
- Theo dõi MC hỗ trợ nhập phản hồi, kéo thẻ, tìm kiếm, lọc và tải PDF.

## PDI/PDS Tracker
Nhập Excel hoặc CSV, theo dõi xe, thông tin bàn giao, vấn đề, tệp đính kèm, báo cáo Excel và PDF. Dữ liệu của bản này độc lập với trang PDI/PDS dùng chung trước đây.

## Lưu dữ liệu
Mỗi hồ sơ trình duyệt có dữ liệu riêng. Tránh chế độ riêng tư. Trang chính → Sao lưu dữ liệu → Tải bản sao cho từng công cụ. Khôi phục thay thế dữ liệu của công cụ đã chọn. Chỉ chọn tệp đáng tin cậy. Không tải báo cáo nội bộ, VIN, khóa API, tệp ZIP điền PQI hoặc bản sao lưu lên GitHub.

## Triển khai
Đặt các tệp ở thư mục gốc nhánh main, bật Pages từ main / (root). Các thư viện, phông chữ và giấy phép đi kèm. Mở qua HTTPS để dùng các API trình duyệt.

Danh mục nghiệp vụ và bộ điền IE được nạp từ bản sao lưu riêng qua mục Sao lưu dữ liệu. Trang chưa có cấu hình hỗ trợ nhập mã thủ công và xuất JSON.

## Theo dõi chung
Mọi người xem bảng chung không cần đăng nhập. Chọn mục, chọn Xem trước để công bố và kiểm tra toàn bộ các dòng. Người có quyền ghi GitHub có thể sao chép danh sách, thay toàn bộ nội dung JSON trên GitHub rồi Commit changes. Chỉ công bố thông tin được phép chia sẻ. Các bản cập nhật hiển thị sau khi Pages triển khai. Tệp public-mc.json, public-pqi.json và public-pdi.json là ba danh sách độc lập. Không dùng tệp sao lưu cho bước này.
