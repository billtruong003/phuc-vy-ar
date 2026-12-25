# Phúc và Vy AR (quà cưới)

Web AR selfie: hai thú bông len Phúc (groom) và Vy (bride) ngồi vai, quay má thì hun, chụp ảnh. three.js 0.187.0 + MediaPipe tasks-vision 0.10.32, không có bước build. Hình ảnh giống Bản 4 của artifact "Phúc và Vy đậu vai bạn", thêm phần gắn model khác mà artifact chưa có.

## Việc đang làm
Chuyển animation từ code sang clip làm trong Blender, sửa qua Blender MCP. **Chưa làm phần nạp clip trên web.** Hiện mọi chuyển động là hàm toán trong `POSES` (`site/actors.js`): sit, kiss, hug, hang, climb, jump, couple, cheer.

## Chạy
- `npm ci` rồi `python serve.py`, mở http://127.0.0.1:8123/site/index.html. Luôn chạy từ thư mục gốc. Camera cần localhost hoặc https.
- `pip install -r requirements.txt` và `playwright install chromium` nếu chạy script test hoặc bake.

## Blender
- `blender/couple.blend`: hai rig len đang dùng trên web, 65 xương Mixamo, 30 fps, lưu bằng Blender 5.3. Bản cũ hơn không mở được thì dựng lại: `blender -b -P blender/build_blend.py`. Lệnh này GHI ĐÈ couple.blend, nên đã có animation mới thì đừng chạy.
- Action `*_goc_*` là clip có sẵn trong model gốc (ride, ride_back, sit, victory_celebration), để tham khảo.
- Đặt tên action mới theo `POSES`: `groom_sit`, `bride_kiss`... rồi `blender -b blender/couple.blend -P blender/export_anim.py` xuất ra `site/characters/<tên>/anim.glb`.
- Gán action bằng Python thì phải gán cả `action_slot = action.slots[0]`, không thì rig đứng im.
- Không đổi tên xương, không sửa rest pose, không apply transform lên rig. Đã đo vòng Blender ra glb: lệch rest tối đa 0,033 độ, đủ 65 xương.
- Nhân vật cao 1 đơn vị, mặt nhìn về +X trong Blender.

## Nối clip vào web (gợi ý thiết kế, chưa code)
`Actor.update` tính góc đích cho từng xương trong `POSED` rồi kéo qua lò xo `SPRING`. Lấy quaternion của clip làm góc đích thay cho `P.d`, giữ các lớp sau:
- Lò xo, quán tính (`lag`), đầu nhìn theo mặt (`look`), chớp mắt, nảy khi đáp.
- Điểm chạm: `pivot` khi ngồi, `mouth` khi hun. Clip không biết má người ở đâu, nên môi chạm má vẫn phải do code.
- IK tay chỉ bật ở pose cần chạm người, còn lại tắt để tay theo clip.
- Pose nào chưa có clip thì chạy hàm cũ.
Tay hiện là nắm bông, 40 xương ngón có trong rig nhưng web không điều khiển.

## File chính
- Cấu trúc và cách gắn model: xem README.md. Nhân vật nằm ở `site/characters/<tên>/`, nạp bằng `site/characters.js`. Không viết `if (tên === 'bride')` trong app: khác biệt giữa các nhân vật phải là trường trong `character.json`.
- `tools/`: `bake_knit.py` texture len, `bake_ao.py` AO, `eyes.py` rồi `bake_lids.py` mí mắt (eyes.py tạo npz cho bake_lids.py), `mesh.mjs` mesh bông. Chạy từ thư mục gốc.
- `tests/`: bật `serve.py` trước, chạy từ thư mục gốc, ảnh ra `cache/`.

## Luật
- Giữ tasks-vision 0.10.32. Bản 1.x gửi số liệu sử dụng về Google.
- Váy Vy từng bị cháy sáng. Đụng ánh sáng hay filter thì chạy `tests/measure_dress.py`: mức >=235 hiện khoảng 14 / 2 / 0 / 21 %, mỗi lần chạy lệch 1 đến 2 điểm do tư thế.
- Sửa file JS xong thì `node --check`.

## Còn treo
- FPS trên điện thoại thật chưa đo.
- Bóng đổ xuống vai người chưa chỉnh lại.
- Trước khi đưa lên domain: tải lại `face.bin`, `pose.bin` từ Google, bản hiện tại lấy qua một gói npm bên thứ ba và chưa đối chiếu hash.
