# Thương Khung Bảng

Một thung lũng 3D lấy cảm hứng từ Núi Mắt Thần và hồ Nặm Trá ở Cao Bằng. Bạn có thể bay xuyên qua lòng núi, dừng ở một điểm trên bản đồ rồi đề chữ vào khoảng không.

[Mở thẳng cảnh đêm Tinh Hà](http://127.0.0.1:8787/?canh=tinh-ha) · [Video bay qua năm cảnh giới](screenshots/du-ngoan.mp4) · [Thông số mỹ thuật](ART.md) · [Kiểm thử và giới hạn](TESTING.md)

![Đêm trên hồ Nặm Trá](screenshots/art/night.jpg)

## Chạy tại máy

Cần Node.js phù hợp với Vite 7 (20.19+ hoặc 22.12+), npm, Rust stable có Cargo và bộ công cụ liên kết cho hệ điều hành. Trình duyệt cần WebGL 2. Dự án đã được chạy trên Windows với Node 24.

```sh
npm ci
npm run build
npm start
```

Mở [bản phát hành](http://127.0.0.1:8787/). Lệnh build kiểm tra TypeScript, đóng gói Vite vào `dist` rồi biên dịch Rust. Chạy máy chủ từ thư mục dự án để Axum tìm thấy `dist`. Dùng Ctrl+C để dừng. Máy chủ chỉ nghe trên 127.0.0.1.

Khi sửa mã, chạy `npm run dev` và mở [bản phát triển](http://127.0.0.1:5173/). F2 mở bảng chỉnh màu, chu kỳ, mây, tán xạ, sắc tố, quầng sáng, cỡ bút và chất lượng. Bảng này cũng cho phép tạm dừng, chuyển cảnh giới, xem tốc độ khung hình và chụp ảnh.

Trong bản phát hành, máy chủ đọc biến môi trường `PORT` (mặc định 8787) và `REALM_SECONDS` (10 đến 3600 giây, mặc định 120). Xem [trạng thái](http://127.0.0.1:8787/api/health) và [chu kỳ](http://127.0.0.1:8787/api/realms). Mốc màu trên API dùng thang chuẩn 120 giây. Chỉ bản phát hành đọc chu kỳ từ Rust.

## Bay và viết

Trên máy tính, bấm một trong năm hình thoi dưới khung cảnh để xem ngay bảng màu đó. Hình thoi thứ hai mở Tinh Hà. Màu giữ trong 12 giây, trong lúc mây, sao và mặt hồ tiếp tục chuyển động. Sau đó chu kỳ tự chạy tiếp. Trên màn hình nhỏ, có thể dùng [đường dẫn Tinh Hà](http://127.0.0.1:8787/?canh=tinh-ha).

| Thao tác | Kết quả |
| --- | --- |
| Du ngoạn | Nhân vật đạp không du hành 49 giây từ bè qua Thiên Nhãn, vòng qua đỉnh rồi trở về hồ |
| Kéo chuột, vuốt hoặc phím mũi tên | Xoay góc nhìn quanh nhân vật |
| Cuộn chuột hoặc chụm, tách hai ngón | Chỉnh khoảng cách máy quay xa hoặc gần nhân vật |
| W S, A D, Space / Q E (Shift tăng tốc) | Nhân vật đạp không tiến lùi, sang trái phải, hạ thấp hoặc thăng không |
| Về bè hoặc Home | Đưa nhân vật trở về bè trúc |
| Đề bút hoặc B | Dừng chân giữa hư không để viết bằng chuột, ngón tay hoặc bút cảm ứng |
| Khám phá hoặc B | Tiếp tục đạp không đi lại, giữ bút tích lơ lửng tại nơi đã viết |
| Bút pháp | Đổi cỡ, độ đẫm và màu mực, giảm chuyển động hay tắt ánh sáng khi lưu |
| Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z | Hoàn tác, làm lại |
| Lưu danh | Lưu trước khi cử hành nghi lễ. Có thể bỏ qua bằng Esc |
| Thiên thư | Mở lại, phát lại, xuất ảnh phong cảnh, PNG mực trong suốt, nhập và xuất JSON |

Khi có nét đang viết dở, **Đề bút** đưa bạn về chỗ cũ. Muốn viết ở vị trí mới, lưu danh hoặc thanh tẩy trước khi bay tiếp. Âm thanh mặc định tắt. Nút loa khởi động âm thanh tổng hợp bằng Web Audio.

## Dữ liệu

Bút tích và bản nháp nằm trong IndexedDB của trình duyệt, trong kho `thuong-khung/inscriptions`. Máy chủ không nhận nét viết. Đổi trình duyệt, tên máy hoặc cổng sẽ mở kho khác. Hãy xuất JSON trước khi xóa dữ liệu trang hoặc chuyển giữa cổng 5173 và 8787. Tệp JSON giữ mẫu bút, tỷ lệ gốc, hạt ngẫu nhiên, màu mực, góc nhìn, cảnh giới và thời điểm. Cảnh giới tiếp tục trôi khi mở bút tích. Bản nháp có chữ sẽ tự mở khi tải lại. PNG dùng cạnh dài tối đa 3840 pixel, phụ thuộc giới hạn GPU.

## Mã nguồn

- `src/world.ts`, `src/shadow.ts`, `src/glsl/` dựng cảnh, bản đồ độ sâu, phản chiếu và hậu kỳ.
- `src/land/`, `src/raft/`, `src/effects.ts` dựng địa hình, thực vật, bè, nhân vật, hạc và hiệu ứng.
- `src/flight.ts` quản lý camera, kiểm tra va chạm và đường bay. `src/realms.ts` chứa bảng màu và nhịp chuyển.
- `src/brush/` lấy mẫu, mô phỏng bó lông, dựng hình và xuất mực. `src/engine.ts` phối hợp đầu vào, cảnh, nghi lễ và thời gian.
- `src/App.tsx`, `src/storage.ts`, `src/audio.ts` phụ trách giao diện, lưu trữ và âm thanh.
- `server/main.rs` phục vụ tệp và cấu hình. `tests/` chứa kiểm thử tự động. Xem [cách chạy và bằng chứng](TESTING.md).

Ảnh gốc trong `artexample/` và `mat-than.png` được giữ riêng khỏi bản phát hành. Các phông Lora, Philosopher và Charm được nạp cục bộ từ Fontsource. Giấy phép nằm trong các gói tương ứng của `node_modules/@fontsource/`.
