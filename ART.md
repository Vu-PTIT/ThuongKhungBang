# Mỹ thuật và không gian

## Từ ảnh Cao Bằng đến khối núi

Ở ảnh `mat-than.png`, phần trời sáng lọt qua vòm đá hẹp hơn miệng hang, lệch theo điểm nhìn. Vai núi gồ, chân thoải một bên. Trong `src/land/terrain.ts`, hàm `mountain()` nội suy đường viền bằng Catmull–Rom rồi nối 108 vòng, mỗi vòng 184 đỉnh, từ cổ hang ra mặt trước, qua sườn và vòng lại mặt sau. Nhiễu ba chiều phá tính đối xứng. Tâm lối bay là (24, 62, −340), bè ở phía nam, mặt nước ở y = 0. Hệ tọa độ này dành cho sáng tác. Có thể đối chiếu bối cảnh địa lý tại [Angel Eye Mountain](https://govietnam.travel/destination/angel-eye-mountain/).

Các mảng đá hai bên hồ, phần thung lũng sau hang và tám khu vực quanh lòng chảo có hình khối riêng. Đổi góc máy sẽ thấy phần vách che khuất nền trời thay đổi. Màu khoáng bám trên đá theo ba trục. Hai camera trực giao tạo bản đồ bóng nắng và độ cao bờ nước. Camera phản chiếu dựng lại cảnh nhìn từ bên dưới hồ. Mực có một ảnh vọng nén theo chiều đứng để còn hiện trên dải nước hẹp.

| [Trước núi](screenshots/map-flight-14.jpg) | [Lòng núi](screenshots/map-flight-19.5.jpg) | [Sau núi](screenshots/map-flight-29.jpg) |
| --- | --- | --- |
| ![Trước núi](screenshots/map-flight-14.jpg) | ![Trong hang](screenshots/map-flight-19.5.jpg) | ![Sau núi](screenshots/map-flight-29.jpg) |

## Năm tranh gốc và cách xử lý

Tệp gốc có tiền tố `SaveTik.io_` trong `artexample/`. Các ảnh dưới đây mở khung hình WebGL ở vị trí viết bên bè.

| Cảnh giới | Tệp tham khảo | Quyết định về bố cục và chất liệu |
| --- | --- | --- |
| [Thanh Thiên · 0 s](screenshots/sky-0.jpg) | 7601964498471128328_1.jpeg | Những nhánh sắc xanh ngọc đậm cuốn từ hai góc, để lộ lớp ngà mỏng ở giữa. Hạt vàng chỉ bắt ở rìa mây. Đàn hạc và bè tạo hai mốc tỷ lệ. |
| [Tinh Hà · 30 s](screenshots/sky-30.jpg) | 7615959359591419143_5.jpeg | Dòng mây xanh cuộn về bên trái theo nhịp nét sơn dầu của *Đêm đầy sao*. Trăng khuyết và các quầng vàng tách khỏi dải mây. Ánh trăng tạo vệt phản chiếu bên phải bè. |
| [Hỗn Độn · 55 s](screenshots/sky-55.jpg) | 7673419362203602184_3.jpeg | Mảng mực nặng ở trái, xoáy son lệch trục, lộ nền ngà. Tăng tốc gió và độ xoáy để nếp mây tự cuộn vào nhau. |
| [Vô Cực · 75 s](screenshots/sky-75.jpg) | 7693939326245211410_5.jpeg | Tím than, mực đen và xanh trầm bao quanh khoảng sáng nhỏ sau người. Tăng sương gần chân núi, giữ đường lụa mảnh và các bậc tối trên vách. |
| [Kim Quang · 95 s](screenshots/sky-95.jpg) | 7694696274863361288_4.jpeg | Vàng hổ phách nổi trên nền nâu đen. Ánh kim lan theo nếp mây và gân đá có sẵn. Nén phần sáng cao trong hậu kỳ để giữ nét rồi nhả dần về xanh. |

Các lớp màu trong đá và mây lấy cảm hứng từ [hội họa sơn thủy tại Cố Cung](https://intl.dpm.org.cn/exhibition/details/63317.html), [sắc tố khoáng](https://www.dxhx.pku.edu.cn/EN/Y2024/V39/I6/238) và [kỹ thuật tạo vân màu trên nước](https://oab.lib.utah.edu/artist_book_term/marbling/). Tìm kiếm ảnh bổ sung bị giới hạn lượt truy cập. Không đưa ảnh tham khảo trực tuyến vào bản phát hành.

## Điều chỉnh

- `src/realms.ts` giữ chu kỳ 120 giây và các mốc 0, 30, 55, 75, 95, 120. Mốc cuối trở về màu đầu. Hàm `phaseAt` nội suy bậc ba. Màu nước sớm 2,5% chu kỳ, mây sớm 1%, đá và rêu trễ 1,6%. Biến `flow` tích lũy theo gió để tránh giật khi đổi tốc độ.
- Mỗi hàng `palette` có mười màu sRGB theo thứ tự mực, đá, rêu, sương, kim loại, nắng, nước, trời, mây, điểm nhấn. Trong F2 nên bắt đầu với `clouds`, `scattering`, `density` ở 1 và `bloom` ở 0,25. Thay đổi trong F2 chỉ tồn tại đến lần tải lại.
- `src/glsl/sky.glsl` lấy hướng nhìn để tính phương vị và độ cao. Các trường nhiễu biến dạng ba bản đồ chất liệu, tách phần mép kim loại và vùng thấm. `post.glsl` dựng lại tia nhìn từ độ sâu để tích phân sương thấp và ánh sáng trong hang. `water.glsl` biến dạng ảnh phản chiếu bằng gợn nước.
- `src/flight.ts` ghi thời gian, vị trí và điểm ngắm cho từng mốc. Đoạn 17–22 giây giữ trục nhìn dọc lòng hang. Chạy lại `node tests/map.mjs` sau khi đổi vòm hoặc đường bay.
- `src/brush/ribbon.ts` chia đầu bút thành 20 bó có độ đàn hồi, độ trễ và mực riêng. Hạt ngẫu nhiên đi theo từng nét. Lực thật được dùng khi bút cung cấp dữ liệu, còn chuột và ngón tay dùng tốc độ. Giảm độ đẫm về khoảng 12% để thấy khoảng giấy trắng giữa các sợi trong [nét khô](screenshots/dry-detail.jpg). Tham khảo [mô phỏng lông bút của NJIT](https://researchwith.njit.edu/en/publications/virtual-hairy-brush-for-digital-painting-and-calligraphy/), [e-brush](https://i.cs.hku.hk/~songhua/e-brush/paper95.pdf) và [từ vựng nét bút của Asian Art Museum](https://education.asianart.org/wp-content/uploads/sites/6/2019/09/Chinese-Brushstrokes-Vocabulary-AAM_0.pdf).

## Núi và trời

[Ban ngày](screenshots/art/jade.jpg) · [Sát vách](screenshots/art/cliff.jpg) · [Qua cửa hang](screenshots/art/throat.jpg) · [Tinh Hà](screenshots/art/night.jpg) · [Trên cao](screenshots/art/stars.jpg) · [Màn hình dọc](screenshots/art/mobile.jpg)

- Đá được chiếu lên ba trục ở hai tỷ lệ. Trong `src/land/wash.ts`, đạo hàm độ sáng tạo gồ ghề nhỏ trên bề mặt. Độ lõm được tính trước từ các cạnh trong `src/land/terrain.ts`. Các rãnh khuất sáng tối hơn, phần sườn thoải giữ nhiều cây và rêu hơn. Vùng xa nhận màu của không khí, còn sương đọng ở chân núi.
- Trong `src/glsl/sky.glsl`, `curl` điều khiển hai tâm cuộn mây. `stardust` đặt sao nhỏ bằng tọa độ góc, còn `lights` chọn vị trí và cỡ của các sao chính. `strokes` tạo nét quầng hướng tâm. Vị trí trăng được dịch vào trong khi màn hình hẹp. Sao và trăng được vẽ bằng GLSL độc lập với chất liệu mây.
- Góc nhìn dọc 64° để dành khoảng trời cho mây mà vẫn thấy cả bè. Hai vách phụ lùi sang hai bên để tạo khoảng hở giữa các đỉnh.

## Bốn chất liệu tạo bằng công cụ sinh ảnh tích hợp

Các chỉ dẫn gốc dưới đây tạo chất liệu cho shader. Khối núi, cửa hang, các cụm cây 3D, bè, người và địa hình phản chiếu được dựng riêng bằng mã.

### [Đá vôi và cây trong kẽ đá](public/limestone.png)

> A seamless tileable square game material texture. Photorealistic orthographic front view of a steep weathered limestone cliff face in the lush karst of Cao Bang, Vietnam. The cliff fills the entire frame, equal even ambient daylight. Frame covers a 44 meter by 44 meter patch. Spectacular sharp naturally fractured vertical fluted silver limestone, fine dark streaks of rain runoff, pale grey calcite, warm taupe broken slabs intersecting diagonal strata. Strong readable large masses of clean pale rock with deep crevices. Clumps of small leafy green vegetation, vines and moss growing on ledges and in crevices occupy 25 percent. Exquisite geology and legible natural organic details at every scale. Fully sharp photogrammetry quality, neutral white balance. Continuous surface to all four edges. No skyline, no ground, no atmosphere, no interface, no text, no frame, no mountain silhouette.

### [Dòng mây sơn dầu](public/wind.png)

> Generate an original VERY WIDE panoramic 3:1 material map of only a painted celestial wind high in the atmosphere, edge to edge. It is a texture to use for the clouds of a real time fantasy world. A masterpiece mixing The Starry Night by Vincent van Gogh with Chinese Xianxia swirling silk and elegant fine long contours. NO stars, NO moon or sun, no orbs, no ground, no landscape objects, no mountains, no trees or silhouettes, no text. Stars and moon are added separately by my shader. Only a curving river of luminous pale blue and silvery cream thick paint strokes across a deep rich lapis blue night sky. Deep ultramarine, cobalt, turquoise, pale opal ivory strokes, faint accents of antique gold. Carefully organized hand placed, individually legible elongated impasto paint strokes following strong large flowing curves. COMPOSITION: A single dominant bold winding S-shaped ribbon of luminous wind crossing horizontally from left across the middle and lower third. On the left of center one magnificent huge tight rolling spiral curling back on itself with a deep indigo eye. One smaller echo spiral just to its left. The center right and the upper third should be open negative space of deep midnight blue, with clearly readable darker cobalt brushstroke trails. A smaller wave rises back up in the far right corner. Keep all swirls crisp and graphic with large simple readable shapes. Avoid excessive scraggly details or undifferentiated busy all-over noise. Full bleed painting scan.

### [Vân lụa và lá vàng](public/silk.png)

> Create an original high-resolution shader TEXTURE, panoramic landscape aspect ratio 2.5:1. Only ethereal flowing celestial CLOUD material on rice paper. Oriental Chinese Dunhuang mineral pigment painting meets expressive contemporary Xianxia ink wash, immaculate art direction. Jade malachite, dark petrol green, pale celadon, ivory, delicate warm scattered real GOLD leaf. Great dense sweeping branching ink plumes and torn curling crests streaming inwards diagonally from both upper corners, like ancient silk ribbons and incense unfolding, tossing in a high wind. Upper left and upper right deep dark petrol, luminous soft pale creamy paper negative space in the center and lower center. Asymmetrical spiraling waves. Dynamic dry bristle sweeps, fine marbled ink swirls, thousands of hairline gold veins, mineral pigment granulation, energetic thick gestural dragged brush ridges, multi scale detail. NO horizon, no water, no mountains, no earth, no moon, no sun, no beings, no readable text, no calligraphy, no border. This is a single flat hand painted material map of ink clouds, edge to edge.

### [Vân loang đơn sắc](public/wash.png)

> Generate a square grayscale seamless material texture map for a 3d shader. Macro shot of highly detailed ethereal ink pigment marbling. flowing S curves and billowing spirals of BLACK flowing Chinese smoky ink in water on white, wild grey dry brushed bristle filaments and gritty mineral granulation in the edges. Elaborate asymmetrical structure, bold expressive swashes, ink bleed, paper flocculation, stark value differences, shan shui ink painting technique. Full bleed pattern. Abstract and exquisite. Nothing recognizable, no text, no objects or landscapes.
