# Kết quả kiểm thử Thương Khung Bảng

## Chạy lại

Cài phụ thuộc theo [README](README.md), sau đó chạy `npx playwright install chromium` nếu máy chưa có Chromium của Playwright.

1. Giữ `npm run dev` chạy ở cổng 5173. Trong cửa sổ thứ hai chạy `npm test`. Ba bài kiểm tra lần lượt đo mô phỏng bút, kiểm tra bản đồ rồi kiểm tra trải nghiệm trong trình duyệt. Ảnh mới ghi vào `screenshots/`. Dữ liệu tải xuống khi kiểm tra ở `.qa/`.
2. Chạy `npm run build` và `npm start`. Trong cửa sổ khác chạy `node tests/production.mjs` để thử trang do Rust phục vụ tại cổng 8787.
3. Tùy chọn chạy `node tests/film.mjs` với máy chủ phát triển và FFmpeg có libx264. [Video](screenshots/du-ngoan.mp4) ghi 589 khung WebGL ở 1280×720, 24 hình/giây, không có giao diện hay âm thanh. Thời gian bay 49 giây và thời gian chuyển sắc 120 giây cùng được rút xuống khoảng 24,5 giây. Đây là bản trình diễn dựng từng khung.

## Kết quả trên máy phát triển

Windows, Chromium qua Playwright, ANGLE Direct3D 11, NVIDIA GeForce RTX 3050 Laptop 6 GB. [Số liệu gốc](screenshots/performance.json) dùng requestAnimationFrame trên khung 1280×720, tỷ lệ điểm ảnh 1. Đo sau giai đoạn khởi động.

| Phép đo | Kết quả |
| --- | --- |
| Máy quay bên bè, chất lượng Cao, 120 khoảng khung hình | 60,0 FPS |
| Máy quay bên bè, chất lượng Thấp, 120 khoảng khung hình | 60,0 FPS |
| Duyệt toàn đường bay với 490 khoảng, chất lượng Cao | 60,0 FPS, phân vị 95 của thời gian giữa các khung là 17,2 ms |
| Dựng dải mực gia tăng trên CPU, 1.501 mẫu | Phân vị 90 là 3,02 ms, cao nhất 22,14 ms |

Phép đo khi bay đặt thời điểm đường bay tăng 0,1 giây sau mỗi khung, quét đủ năm bảng màu. Số liệu đo nhịp trình duyệt trong một lần chạy ngắn. Chi phí CPU của dải mực chưa bao gồm thời gian từ thiết bị nhập đến màn hình. Chưa có phép đo bộ nhớ dài hạn hay FPS trên điện thoại thật.

## Các kiểm tra đã qua

- `npm run build` hoàn tất TypeScript, Vite và Rust release. Vite cảnh báo gói JavaScript chính khoảng 862 kB sau thu nhỏ, 251 kB khi gzip. Không có lỗi JavaScript hoặc shader trong hai lượt kiểm thử trình duyệt cuối.
- `tests/map.mjs` dùng raycast trên 245 đoạn liên tiếp của đường bay ở từng mức Thấp và Cao. Không đoạn nào giao với mặt đá. Kiểm tra kéo xoay, cuộn, W, trở về bè, khóa camera, viết, tiếp tục bay, đổi kích thước và khôi phục vị trí cùng hướng nhìn khi mở lại bản nháp.
- `tests/brush.mjs` kiểm tra 78 trường hợp gồm chấm ngắn, nhấc bút, giữ rồi thả và đường dài. Đã đối chiếu hình học dựng trực tiếp với dựng lại, mẫu bút gộp, độ nghiêng và áp lực mô phỏng, tọa độ giao tia, đổi tỷ lệ, từ chối dữ liệu hỏng, hoàn tác và làm lại.
- `tests/browser.mjs` chạy chín mẫu chữ bằng đường con trỏ lập trình sẵn. So sánh dữ liệu nét khi đi qua năm cảnh giới và hai vòng thời gian. Đã thử chạm, xóa, hoàn tác, làm lại, công tắc âm thanh, bản nháp, nhập xuất JSON, hai PNG cạnh dài 3840, kênh alpha, nghi lễ đến lúc kết thúc, xem kho, phát lại và bỏ qua.
- `tests/production.mjs` xác nhận hai API, giao diện bản phát hành, ngắt chuyến bay bằng kéo, về bè, viết, lưu và xem lại trong kho. Khi tải lại với bản nháp trống, bản đồ tự mở. Đã chủ động ngắt và phục hồi WebGL qua tiện ích trình duyệt, thử tách hai ngón và chạm viết bằng cảm ứng mô phỏng.

## Đối chiếu hình ảnh

Chạy `node tests/art.mjs screenshots/art` khi Vite đang mở để xem riêng các khung cảnh. Đã so sánh trực quan độ rõ của [thảm cây và đá gần](screenshots/art/cliff.jpg), [các dãy núi xa](screenshots/art/summits.jpg), [dải mây và sao](screenshots/art/stars.jpg) và [bố cục dọc](screenshots/art/mobile.jpg). Kiểm tra bản phát hành cũng đã mở [Tinh Hà](screenshots/art/production-night.jpg) từ đường dẫn trực tiếp và chuyển về Thanh Thiên bằng hình thoi. Đo CPU của bút trong lúc máy còn xử lý video nên kết quả có thể chịu ảnh hưởng của tải đồng thời.

| Nhóm | Ảnh WebGL |
| --- | --- |
| Bản đồ | [Mở đầu](screenshots/map-entry.jpg) · [Nhìn xuống hồ](screenshots/map-above.jpg) · [Mạn nam](screenshots/map-south.jpg) · [Nhân vật](screenshots/map-cultivator.jpg) |
| Thiên Nhãn | [Trái](screenshots/eye-7.jpg) · [Phải](screenshots/eye7.jpg) · [Vào hang](screenshots/map-flight-18.jpg) · [Qua hang](screenshots/map-flight-21.jpg) · [Nhìn lại](screenshots/map-flight-29.jpg) · [Trên đỉnh](screenshots/map-flight-35.jpg) |
| Năm cảnh | [Thanh Thiên](screenshots/sky-0.jpg) · [Tinh Hà](screenshots/sky-30.jpg) · [Hỗn Độn](screenshots/sky-55.jpg) · [Vô Cực](screenshots/sky-75.jpg) · [Kim Quang](screenshots/sky-95.jpg) |
| Trung điểm chuyển màu | [15 s](screenshots/sky-15.jpg) · [42,5 s](screenshots/sky-42.5.jpg) · [65 s](screenshots/sky-65.jpg) · [85 s](screenshots/sky-85.jpg) · [107,5 s](screenshots/sky-107.5.jpg) |
| Viết tiếng Việt | [Đạo chậm](screenshots/ink-0.jpg) · [Thiên nhanh](screenshots/ink-1.jpg) · [Tĩnh](screenshots/ink-2.jpg) · [Mộng](screenshots/ink-3.jpg) · [Thương Khung](screenshots/ink-4.jpg) · [Nhất Niệm Vĩnh Hằng](screenshots/ink-5.jpg) |
| Chữ Hán | [天](screenshots/ink-6.jpg) · [道](screenshots/ink-7.jpg) · [永](screenshots/ink-8.jpg) · [Cận cảnh phi bạch](screenshots/dry-detail.jpg) |
| Mặt hồ và giao diện | [Nước](screenshots/lake.jpg) · [Bút pháp](screenshots/brush-settings.jpg) · [Đóng ấn](screenshots/ceremony.jpg) · [Sau nghi lễ](screenshots/archive.jpg) |
| Màn hình và phục hồi | [Bản đồ dọc](screenshots/map-mobile.jpg) · [Tách hai ngón](screenshots/pinch.jpg) · [Viết dọc](screenshots/mobile-390.jpg) · [Viết ngang](screenshots/mobile-844.jpg) · [Sau khi khôi phục WebGL](screenshots/recovery.jpg) |

Khi so với tranh gốc, phần trời giữ nhịp cuộn mây và khoảng sáng trung tâm. Hình khối núi rõ hơn ở góc ba phần tư và mặt sau. Các lần chỉnh đã bổ sung thung lũng sau núi, sương theo độ sâu, bóng nắng, vân đá sát máy, viền mực sáng và đoạn nhìn ngược cửa hang. Ở góc sát vách, sự lặp lại của các cụm lá và biên đa giác dễ thấy hơn ở góc toàn cảnh.

## Giới hạn

- Đây là diễn họa tự do dựa trên ảnh địa danh. Kích thước và vị trí các đỉnh không lấy từ khảo sát địa hình. Camera giới hạn trong thung lũng. Raycast kiểm tra khối đá, cây và bè không cản máy.
- Vòm, địa hình, bè, người và thông là hình học 3D. Một phần tán nhỏ dùng các mặt cắt chéo. Sương gồm lớp mỏng và tích phân theo tia. Bầu trời dùng trường sắc tố theo hướng nhìn. Ở mức Thấp, sương tích phân tắt, ảnh phản chiếu cập nhật mỗi bốn khung. Ảnh chữ trên nước được điều chỉnh phối cảnh để dễ thấy.
- Mô phỏng mực dùng bó lông và shader. Chữ nằm trên một mặt phẳng vô hình trong thế giới, có thể bị đá che khi bay ra sau. Mỗi bản viết có một góc nhìn gốc. Thiên thư chỉ lưu cục bộ.
- Chưa thử bút và điện thoại vật lý, Safari hay Firefox. Đã thử điều khiển âm thanh trong trình duyệt, chưa đánh giá chất lượng nghe trên thiết bị ngoài.
