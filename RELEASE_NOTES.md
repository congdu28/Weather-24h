## Weather 24h v1.0.65

### Sửa lỗi Lịch Vạn Niên & Âm Lịch
- **Hiển thị đúng Tháng 11 Âm lịch:** Sửa tên tháng 11 từ `Tháng Một` thành `Tháng 11` trên cả ứng dụng Android và Web, đồng thời hiển thị rõ định dạng `Tháng X (Đủ/Thiếu)` và nhãn `(Nhuận)` khi là tháng nhuận trên thẻ chi tiết, lịch tháng và widget.
- **Chuẩn hóa thuật toán Can Chi & Ngũ hành (`LunarAlmanac`):**
  - Sửa lỗi hàm `isCanClash` (Thiên Can xung khắc) và bổ sung đầy đủ 6 cặp Địa Chi Lục Phá (`Dần–Hợi`, `Tỵ–Thân`), đồng thời xử lý đúng trường hợp giao thoa Lục Hợp + Lục Phá (*Hợp trung hữu phá*).
  - Sửa công thức tính sao *Thiên Hỷ* theo mùa.
  - Sửa hàm `getTodayLunar()` luôn lấy ngày hiện tại thay vì dùng `Calendar` cũ.

### Cải thiện UI/UX & Tối ưu hiệu năng
- **Tối ưu hiệu năng cuộn và ghi nhớ:** Cache các thuộc tính tính toán nặng (`goodActivities`, `badActivities`, `bestHours`) bằng `lazy`, chuyển danh sách *Tìm ngày tốt* và *Sự kiện sắp tới* sang `LazyColumn` có `key`, và ghi nhớ (`remember`) tính toán lịch âm trên thẻ thời tiết hiện tại và dự báo 7 ngày.
- **Làm mới thông minh & tương tác mượt mà hơn:**
  - Đồng bộ tự động năm sinh khi thay đổi `SharedPreferences` và cập nhật chính xác `LocalDate.now()` / `LocalTime.now()` kèm huy hiệu **Hiện tại** ở khung giờ Hoàng đạo đang diễn ra.
  - Sửa hiển thị `Mưa -1%` khi không có dữ liệu xác suất mưa hợp lệ.
  - Cải tiến **Chuyển đổi ngày Âm–Dương** (tự đồng bộ ngày khi đổi chiều, gợi ý tháng nhuận, khóa checkbox nhuận khi năm âm không có tháng nhuận, tách riêng thông báo lỗi Âm/Dương).
  - Gắn cờ mở thẳng màn hình Lịch Vạn Niên khi bấm thông báo ngày lễ Âm lịch.
- **Bổ sung Unit Test:** Thêm các bài kiểm tra tự động cho hiển thị tháng 11, Thiên Can xung, Lục Phá và Thiên Hỷ.
