# Thương Khung Bảng · Viết vào hư không

> Ta đưa tay giữa trời. Mây lách qua từng nét mực. Khi ta dừng bút, trời đất vẫn đổi mùa.

## Không gian viết

Giữ chiếc bè nhỏ và bóng núi ở đáy cảnh làm thước đo độ lớn. Đặt mắt núi ở khoảng 60% chiều cao. Trước dãy núi là một khoảng không trải rộng toàn màn hình, không khung, không đường kẻ. Chạm đâu, đầu bút xuất hiện ngay đó. Hồ chỉ phản chiếu những nét ở phía trên. Trong lúc viết, khóa góc nhìn và mặt phẳng chứa chữ. Mây vẫn trôi phía sau, hạt bụi gần camera thỉnh thoảng bay qua phía trước. Khi lưu danh, camera lùi nhẹ để người xem nhận ra chữ đang treo giữa các lớp núi.

## Một thế giới liên tục

![Mẫu 1 đến 5 theo tên tệp](refs.jpg)

Dựng thử vòng 120 giây. Mốc dưới đây là các điểm cực đại của màu và ánh sáng. Nội suy liên tục qua các mốc, kể cả khi chưa có ai viết. Không khởi động lại vòng khi người dùng chạm màn hình.

| Giây | Mẫu | Chuyển động dẫn sang cảnh sau |
|---|---|---|
| 0 | Ngọc sáng | Vân mây xanh uốn như cành cây. Bóng chàm dâng từ chân núi, từng hạt bụi trở thành sao |
| 30 | Lam tím | Vệt sao chảy chéo qua trời. Mép mây bạc ấm dần thành màu giấy ngà |
| 55 | Son nâu | Son loang từ rìa, mảng trắng cuộn lại quanh mắt núi. Sắc đỏ rút về một dải áo nhỏ trên bè |
| 75 | Tím than | Gió kéo mây và tà áo về cùng một hướng. Khe sáng sau núi mở dần |
| 95 | Kim sắc | Ánh vàng chạy theo các vân cũ, tan thành sương vàng nhạt rồi trở lại xanh ngọc ở giây 120 |

Giữ nguyên dáng núi, đường bờ, vị trí mắt núi và hướng dòng mây qua các pha. Vẽ riêng lớp địa hình, vân sắc tố, sương, ánh sáng và phản chiếu. Dùng trường vận tốc để cuốn vân mây, nội suy bảng màu và độ chiếu sáng độc lập. Hai mẫu cuối có bố cục gần trùng nhau, nên dùng chung hình và chỉ lan ánh sáng theo các nếp vân. Tránh hòa chồng nguyên ảnh gây bóng đôi.

## Mô phỏng bút lông

Tham khảo nghiên cứu [Virtual hairy brush](https://researchwith.njit.edu/en/publications/virtual-hairy-brush-for-digital-painting-and-calligraphy/) về mô hình chùm lông. Bản thử web dùng mô hình rút gọn. Các thông số sau là giả thuyết để thử cảm giác tay.

1. Thu tọa độ, thời gian, lực và độ nghiêng qua [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent). Lấy thêm mẫu gộp nếu trình duyệt hỗ trợ. Giữ mẫu đầu và cuối khi làm mượt. Nội suy theo quãng đường để mật độ mực ổn định ở các tốc độ khung hình.
2. Với bút cảm ứng có lực, tăng độ xòe theo lực nhấn. Với chuột và ngón tay, thử lực giả lập p = 0.15 + 0.85 / (1 + v / 450), v tính bằng pixel CSS mỗi giây. Làm mượt p trong khoảng 35 ms. Lúc hạ bút tăng bề rộng trong vài pixel đầu. Chạm ngắn vẫn phải ra chấm mực để viết dấu nặng.
3. Thử 16 bó lông nhỏ có độ trễ khác nhau. Khi đổi hướng, bụng bút còn nghiêng theo hướng cũ rồi mới xoay theo đầu bút. Vẽ dải liên tục giữa các mẫu của từng bó. Cho các bó giữa đậm hơn, các bó rìa thưa hơn. Giữ vị trí tương đối từng bó ổn định suốt nét để tránh nhấp nháy.
4. Giảm mực theo quãng đường. Khi kéo nhanh và mực vơi, tách vài bó để lộ khe khô dọc nét (phi bạch). Nhấc nhanh thì vuốt nhọn phần đuôi trong quãng đường vừa đi qua. Dừng rồi nhấc thì để đầu tù đọng mực. Tránh tự nối sang dấu tiếp theo.
5. Tách lõi mực khỏi quầng sáng. Trên trời sáng dùng lõi mực sẫm và viền kim mảnh. Trên trời tối tăng sáng viền ngà. Thay đổi từ từ theo độ sáng nền quanh cả chữ. Chỉ cho bụi vàng trôi đi, giữ hình chữ và dấu cố định.

## Cảnh đáp lại bàn tay

- Đầu bút đẩy sương sang hai bên. Nét mạnh để lại một luồng gió rộng, nét phẩy kéo vài sợi vàng rồi tắt. Giới hạn tác động quanh đường bút để tránh che chữ.
- Nhấc tay chỉ kết thúc một nét. Chữ vẫn treo nguyên để người viết thêm dấu, nghỉ hoặc hoàn tác. Chỉ khi chọn Lưu danh mới phát lại đường bút và cho mắt núi lóe sáng trong tông màu hiện tại.
- Lưu tọa độ tương đối, tỷ lệ vùng viết, thời gian, lực và hạt giống tạo vân. Khi đổi màn hình, co giãn đồng đều toàn bộ chữ. Có tùy chọn giảm chuyển động và tắt lóe sáng.

## Kiểm thử trước khi dựng cảnh hoàn chỉnh

Thử viết “Tĩnh”, “Đạo”, “Mộng” bằng chuột, cảm ứng và bút. Kiểm tra dấu ngã, dấu nặng, góc gập, đuôi phẩy và chấm rời. Để chữ qua hai vòng trời, kiểm tra chữ không lệch, không chìm ở pha vàng và không giật khi vòng lặp quay về đầu. Thử một nét dài đi qua mốc chuyển màu. Ưu tiên giảm hạt và độ phân giải sương trước khi giảm độ mượt đầu bút.

## Chất liệu địa phương

Hình dáng núi xuyên và hồ theo mùa dựa trên [Visit Cao Bằng](https://visitcaobang.org/vi/cam-nang-nui-mat-than). Thiên Nhãn và nghi thức lưu danh là sáng tác. Năm tranh dùng làm tham chiếu mỹ thuật, cần xác minh quyền nếu dùng trực tiếp khi phát hành.
