### ⚡ Những cải tiến hiệu năng nổi bật trong bản cập nhật v1.0.64

#### 🚀 1. Khắc phục triệt để giật lag khi cuộn (đặc biệt trên máy cấu hình thấp)
* **Radar Click-to-Load Facade**: Thay thế WebView WebGL chạy ngầm trực tiếp trong danh sách cuộn bằng thẻ đại diện Radar siêu nhẹ, loại bỏ hoàn toàn hiện tượng khựng khung hình (150–400ms) và rò rỉ bộ nhớ WebView khi cuộn qua khu vực Radar. Người dùng vẫn có thể mở Radar tương tác toàn màn hình hoặc xem nhanh trực tiếp chỉ với 1 chạm, kèm cơ chế tự động giải phóng RAM khi đóng.
* **Động cơ khí quyển Zero-GC & Tạm dừng thông minh khi cuộn**: Tối ưu lại toàn bộ `WeatherAtmosphereEffect` và `AmbientGlowOverlay`:
  * Tự động đóng băng nền động ngay khi đang vuốt cuộn để dành trọn 100% GPU cho thao tác cuộn, và nối tiếp mượt mà ngay khi dừng tay; đồng thời tự tạm dừng khi ẩn ứng dụng.
  * Tiền kết xuất mây thể tích vào texture bitmap nhỏ (vẽ bằng GPU textured quad thay vì 33 RadialGradient/khung hình), tái sử dụng Path/Brush bằng `drawWithCache`, giảm mạnh overdraw và cấp phát bộ nhớ rác (GC).
  * Tự động nhận diện thiết bị RAM thấp (≤ 4GB / Android Go / ≤ 4 nhân CPU) ở chế độ Cân bằng để giữ tốc độ cuộn mượt mà và máy mát hơn.

#### 🧩 2. Tối ưu Jetpack Compose & Loại bỏ Recomposition thừa
* **Cách ly cây trạng thái (`WeatherScreen`)**: Tách riêng lớp nền khí quyển, thanh tiêu đề, Pull-to-Refresh và hơn 20 luồng cài đặt trong các hộp thoại (chỉ collect khi mở dialog), dùng `collectAsStateWithLifecycle()`.
* **Đánh dấu `@Immutable` & Cache dữ liệu thông minh**:
  * Chuẩn hóa ổn định Compose (`@Immutable`) cho toàn bộ model thời tiết và âm lịch giúp bỏ qua (skip) recompose các thẻ không đổi.
  * Tối ưu `DailyForecast.condition` từ 7 vòng lặp xuống 1 vòng lặp duy nhất kèm bộ đệm an toàn Gson, và bổ sung bộ đệm O(1) cho tính toán Âm lịch & Lịch Vạn Niên (`VietnameseLunarCalendar`, `LunarAlmanac`).
* **Tối ưu từng thẻ giao diện**: Loại bỏ các `IntrinsicSize` gây double-measure ở lưới chỉ số & đời sống, cache toàn bộ đường cong Bezier biểu đồ 24h bằng `drawWithCache`, tối ưu skeleton loading không gây recompose 60fps.

#### 🧹 3. Tinh gọn tài nguyên & Dọn dẹp mã thừa
* Dùng chung duy nhất 1 ConnectionPool/Dispatcher `OkHttpClient` và 1 thực thể `Gson` (`SharedClients`) cho toàn app và 5 Widget.
* Loại bỏ việc đọc/giải mã JSON cache lặp 3 lần trên luồng chính khi mở app, chống phình to SharedPreferences và dọn dẹp các hàm/thư viện thừa (`fragment-ktx`).
