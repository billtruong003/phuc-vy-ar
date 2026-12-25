# Phúc & Vy AR

Web AR selfie làm quà cưới. Hai thú bông len Phúc và Vy ngồi trên vai người chụp, quay má thì nhảy lên hun, bấm "Cả họ" thì kéo cả đám ra bám đầy người, rồi chụp ảnh có khung giấy cưới.

Chạy thẳng trên trình duyệt điện thoại: three.js 0.187.0 và MediaPipe Tasks Vision 0.10.32, không có bước build. Hình camera xử lý trên máy người dùng, không gửi đi đâu.

![Trang mở đầu, ngồi vai, quay má thì hun, hun nhau](docs/man-hinh.jpg)

![Gọi cả họ, ảnh chụp có khung, bảng thử nghiệm](docs/ca-ho-va-chup.jpg)

Ảnh trên chụp từ bản chạy thật, với người mẫu 3D có sẵn trong app.

## Chạy

```bash
python serve.py
```

Mở http://127.0.0.1:8123/site/index.html. Chạy từ thư mục gốc. Camera chỉ bật được ở `localhost` hoặc `https`; muốn thử không cần camera thì bấm "Thử với người mẫu" hoặc đưa ảnh, video selfie vào.

Đưa lên mạng: chỉ cần thư mục `site/`, đặt lên bất kỳ chỗ host tĩnh nào có https.

## Gắn model khác

![Gấu mẫu và một model Mixamo thô](docs/model-khac.jpg)

Mỗi nhân vật là một thư mục trong `site/characters/`, mô tả bằng `character.json`. Tối thiểu:

```json
{ "name": "Gấu", "model": "model.glb" }
```

Có ba cách đổi:

- **Thử nhanh:** mở app, "Thử nghiệm", chọn "Nhân vật 1" hoặc "Nhân vật 2", rồi "Chọn file .glb…".
- **Qua URL:** `index.html?a=groom&b=gau`.
- **Đổi hẳn:** sửa `site/characters/cast.json`. `pair` là hai nhân vật chính, `all` là danh sách hiện trong menu.

Model cần là `.glb` có xương dạng người. App tự nhận tên xương kiểu Mixamo, Blender (`upper_arm.L`), Unreal (`upperarm_l`), VRM và Unity Humanoid, rồi tự đo hướng mặt, chiều cao và vị trí miệng. Đo sai thì khai tay:

| Trường | Ý nghĩa | Bỏ trống thì |
|---|---|---|
| `model` | file `.glb` chính | bắt buộc |
| `lite` | bản nhẹ cho đám đông, cùng bộ xương | dùng `model` |
| `textures.knit` | texture len, kênh alpha là độ cao sợi | giữ vật liệu gốc, vẽ kiểu đồ chơi trơn |
| `textures.ao`, `textures.lids` | bóng khuất, mí mắt nhắm | không có AO, không chớp mắt |
| `yarnDensity` | số sợi lông trên một đơn vị UV | 220 |
| `size` | hệ số to nhỏ | 1 |
| `skirt` | mặc váy: chân đá nhẹ hơn để váy không rách | `false` |
| `facing` | hướng mặt trong file: `+z`, `-z`, `+x`, `-x` hoặc số độ | đoán theo hai tay |
| `mouth` | vị trí miệng, chiều cao = 1, mặt nhìn +z | đo từ đầu |
| `sit` | độ cao chỗ ngồi, chiều cao = 1 | theo xương hông |
| `bones` | `{ "Hips": "ten_xuong_that" }` khi tên lạ | tự nhận |
| `normalize` | co model về chiều cao 1 | `true` |
| `fitPoses` | co giãn tư thế theo tỉ lệ người của model | `true` |

Xương bắt buộc: Hips, Spine, Head, và hai bên Arm, ForeArm, Hand, UpLeg, Leg. Thiếu thì app báo tên xương thiếu và giữ nhân vật cũ; danh sách xương trong file nằm ở console.

Tư thế được viết theo dáng chibi đầu to, nên model tỉ lệ người thật vẫn chạy nhưng tay có thể không chạm đúng chỗ.

## Cấu trúc

```
site/               app, đây là phần đưa lên mạng
  app.js            vòng lặp, giao diện, đạo diễn ai ngồi đâu hun ai
  characters.js     nạp và đo model
  characters/       mỗi nhân vật một thư mục, cast.json chọn cặp chính
  actors.js         tư thế, lò xo xương, IK tay
  wool.js           shader len, lông tơ, toon, AO
  filter.js         làm đẹp, màu ảnh, chụp
  track.js          bắt mặt và vai
blender/            couple.blend, script dựng rig và xuất animation
tools/              bake texture len, AO, mí mắt, mesh bông cho Phúc và Vy
tests/              script test bằng Playwright, chụp ảnh docs
models/             model gốc
```

## Test

```bash
npm ci
pip install -r requirements.txt && playwright install chromium
python serve.py                      # để chạy ở một cửa sổ khác
python tests/test_kiss_layout.py     # 20 lần quay má, 3 cỡ màn hình
python tests/test_characters.py      # đổi model qua menu, file, URL
python tests/test_camera.py          # camera giả, chụp và lưu
python tests/measure_dress.py thu    # đo cháy sáng váy cô dâu
python tests/shots.py                # chụp lại ảnh trong docs/
```

Kết quả ngày 25/12/2026, Chromium không có GPU:

| Bài | Kết quả |
|---|---|
| Quay má thì nhận đúng má | 20/20 |
| Quay nhẹ 9° | không hun nhầm |
| Màn hình rộng 320, 768, 844 px | không tràn ngang |
| Đổi model qua menu, file `.glb`, URL | chạy, file không có xương thì báo lỗi |
| Camera giả, chụp, lưu | chạy |
| Một người trước camera, 7 lần chạy | không còn bị đếm thành hai người |

## Còn phải làm

- **Chưa đo FPS trên điện thoại thật.** Nặng nhất là lớp lông tơ: 8 lớp mỗi nhân vật chính, tắt được ở "Thử nghiệm".
- Bóng đổ của nhân vật xuống vai người chụp chưa thật.
- Váy Vy còn hơi sáng ở filter Tiệc Tối: khoảng 22% diện tích trên mức 235/255.
- Chuyển động đang là hàm toán trong `site/actors.js`. Hướng tới là clip làm trong Blender, `blender/export_anim.py` xuất được rồi nhưng web chưa nạp.
- `site/mp/face.bin` và `pose.bin` lấy qua một gói npm bên thứ ba, chưa đối chiếu hash với bản của Google. Nên tải lại từ Google trước khi chạy chính thức.

## Nguồn

Ảnh trong `test/` là ảnh chính thức của NASA và Nhà Trắng. Repo chưa gắn giấy phép.
