# QuizBanana: thiết kế web ôn tập trắc nghiệm

> Repo: `quiz_vip`. Trạng thái: **bản thiết kế để duyệt**, chưa có code.
> Dữ liệu câu hỏi lấy từ tool [Auto_dowload_images_from_fu](https://github.com/ThachTheStone/Auto_dowload_images_from_fu)
> (`ocr_extract.py`, định dạng `schema_version: 1`).

## 0. Các quyết định đã chốt

| Chủ đề | Quyết định |
| --- | --- |
| Backend | Supabase (Auth, Postgres, Storage), project `hrfiawaahicevqypaplc` |
| Frontend | React + Vite + TypeScript |
| Người dùng | Nhóm bạn bè, **bắt buộc đăng nhập** |
| Đăng nhập | Google **và** email + mật khẩu |
| Gửi email | Brevo làm SMTP cho Supabase (xác nhận email, đặt lại mật khẩu) |
| Vào nhóm | Danh sách email được phép (tự vào ngay) **cộng với** admin duyệt các email mới |
| Học | Chỉ để ôn tập. Mỗi phiên có đồng hồ đếm lên (bắt đầu lại từ 0 cho mỗi phiên mới) |
| Thi thử | 50 câu ngẫu nhiên của môn, 60 phút đếm ngược |
| Bảng xếp hạng | Không có |
| Tên, màu | **QuizBanana**, vàng chuối + trắng + xanh dương (như minion). Logo bạn tự làm sau |
| Phạm vi môn | Nhiều môn, thêm dần. WDU203c là môn đầu tiên |

## 1. Mục tiêu và phạm vi

Web ôn tập trắc nghiệm **nhiều môn** cho một nhóm bạn. Mỗi môn gồm nhiều đề (FE, FE_RE...) lấy
từ tool OCR. Bất kỳ môn nào có dữ liệu theo đúng định dạng của tool đều thêm vào được, **không phải
sửa code**.

| | MVP (bản đầu) | Để sau |
| --- | --- | --- |
| Học | Luyện tập theo đề, ngân hàng câu, ôn câu sai, câu chưa làm. Thi thử 50 câu / 60 phút. Đồng hồ thời gian ôn | Lặp lại ngắt quãng, câu yêu thích |
| Môn học | Nhiều môn, tìm kiếm, nhóm theo ngành/kỳ, ghim "Môn của tôi" | Theo dõi môn tự động theo học kỳ |
| Tài khoản | Google, email + mật khẩu, quên mật khẩu, danh sách email được phép, duyệt thành viên | |
| Dữ liệu | Script import, trang admin quản lý môn, duyệt/sửa câu, nhập đáp án còn thiếu, giải thích đáp án (sinh sẵn bằng NotebookLM, M6) | |
| Khác | Báo lỗi câu hỏi, lịch sử, thống kê cá nhân (thời gian ôn, tỉ lệ đúng), giao diện điện thoại, sáng/tối | PWA cài lên điện thoại |

## 2. Kiến trúc tổng thể

```
┌──────────────── Máy của admin ─────────────────┐
│  Tool OCR ──► output/<MÔN>/<ĐỀ>/                 │
│                    │                             │
│                    ▼                             │
│  quiz_vip/scripts/import  (service_role key)     │──┐
└──────────────────────────────────────────────────┘  │ upsert môn, đề, câu hỏi; upload ảnh
                                                      ▼
┌──── Trình duyệt ────┐  ① tải web   ┌─ Cloudflare Pages ─┐
│  QuizBanana (React) │◄─────────────│  HTML/JS/CSS tĩnh  │
│  người học, admin   │              └────────────────────┘
│                     │  ② đăng nhập, đọc câu hỏi, ghi kết quả (anon key + RLS)
│                     │◄────────────────────────────────►┌──────── Supabase ──────────┐
└─────────────────────┘                                   │ Auth: Google, email+mật khẩu│
                                                          │ Postgres: dữ liệu, kết quả  │
                                                          │ Storage: ảnh câu hỏi        │
                                                          └─────────────────────────────┘
```

- **Không có server riêng.** Web gọi thẳng Supabase bằng `supabase-js`. Quyền truy cập do
  **Row Level Security (RLS)** trong Postgres quyết định.
- Thêm môn hay đề mới chỉ cần chạy script import, **không phải deploy lại web**.
- URL API Supabase: `https://hrfiawaahicevqypaplc.supabase.co`.

## 3. Tài khoản và quyền

### 3.1 Đăng nhập

| Cách | Luồng |
| --- | --- |
| Google | Bấm "Tiếp tục với Google", Supabase xử lý OAuth. Email của Google đã được xác minh sẵn |
| Email + mật khẩu | Đăng ký (email, mật khẩu ≥ 8 ký tự, tên hiển thị), Supabase gửi **email xác nhận**, bấm link xong mới đăng nhập được |
| Quên mật khẩu | Nhập email, nhận link đặt lại, mở trang `/reset-password` để đặt mật khẩu mới |

Một người dùng cả hai cách với cùng email thì Supabase gộp thành một tài khoản (identity linking).

**Bắt buộc xác nhận email** với đăng ký bằng mật khẩu. Nếu không, ai cũng có thể đăng ký bằng
email của người trong danh sách được phép để vào nhóm.

### 3.2 Vào nhóm: danh sách được phép + duyệt

```
Đăng nhập lần đầu ─► email đã xác minh?
                        │ chưa ─► "Kiểm tra hộp thư để xác nhận email"
                        ▼ rồi
                 email có trong allowed_emails?
                        │ có ─► approved = true ─► vào học ngay
                        ▼ không
                 approved = false ─► màn hình "Đang chờ admin duyệt"
                                         │
            Admin: [Duyệt] hoặc [Duyệt + thêm vào danh sách] hoặc [Từ chối]
```

- Admin thêm email vào danh sách **sau khi** người đó đã đăng ký thì người đó được duyệt tự động.
- **Từ chối** đặt `status = rejected`. Tài khoản vẫn còn nhưng không vào được, và không hiện lại
  trong hàng chờ.
- **Thu hồi:** admin chuyển một thành viên về `revoked`, người đó mất quyền ngay lần tải trang sau.
- Tài khoản đầu tiên (của bạn) được đặt `role = admin`, `status = approved` bằng tay một lần trong
  Supabase.

| Trạng thái | Thấy gì |
| --- | --- |
| Chưa đăng nhập | Trang đăng nhập / đăng ký |
| `pending` | "Đang chờ admin duyệt" kèm email đang dùng, nút đăng xuất |
| `rejected` / `revoked` | "Tài khoản không có quyền truy cập", nút đăng xuất |
| `approved` (member) | Toàn bộ phần học |
| `approved` + `admin` | Phần học + trang Admin |

### 3.3 Email gửi đi

Supabase dùng máy chủ email mặc định cho email xác nhận và đặt lại mật khẩu, nhưng **giới hạn rất
thấp (vài email mỗi giờ)**. Vì vậy gửi email qua **Brevo** (gói free 300 email/ngày, quá đủ cho
một nhóm bạn), cấu hình làm SMTP riêng của Supabase:

| Ô trong Supabase (Authentication → Emails → SMTP Settings) | Giá trị |
| --- | --- |
| Host | `smtp-relay.brevo.com` |
| Port | `587` |
| Username | SMTP login trong Brevo (SMTP & API → SMTP) |
| Password | một **SMTP key** tạo trong Brevo (không phải mật khẩu tài khoản Brevo) |
| Sender email / name | email người gửi đã xác minh trong Brevo / `QuizBanana` |

- Email người gửi phải được **xác minh trong Brevo** (Senders & IP).
- Nếu dùng địa chỉ `@gmail.com` làm người gửi, email dễ rơi vào thư rác, vì Gmail không cho máy chủ
  khác gửi thay danh nghĩa `gmail.com`. Ổn định nhất là có một tên miền riêng và xác minh tên miền
  đó trong Brevo (thêm bản ghi DNS). Nếu chưa có tên miền thì vẫn chạy được, chỉ cần dặn bạn bè
  kiểm tra thư mục Spam.
- SMTP key là thông tin bí mật: chỉ nhập vào dashboard Supabase, không đưa vào code hay git.
- Có thể làm sau, khi bắt đầu mời bạn bè (mốc M6). Trong lúc phát triển, giới hạn mặc định của
  Supabase là đủ.

## 4. Nhiều môn học

- **Môn** là đơn vị chính: mỗi môn có mã (`WDU203c`), tên đầy đủ, nhóm (ngành hoặc kỳ, ví dụ
  `SE · Kỳ 4`), mô tả ngắn, thứ tự hiển thị và cờ **công khai**.
- Script import tự tạo môn nếu chưa có, với tên tạm bằng mã môn và **ẩn** (`is_published = false`).
  Admin vào trang Môn học để sửa tên, chọn nhóm, duyệt câu, rồi bật công khai. Nhờ vậy dữ liệu mới
  chưa duyệt không hiện ra cho mọi người.
- **Môn của tôi:** mỗi người ghim những môn đang học. Trang chủ hiện các môn đã ghim trước, sau đó
  là ô tìm kiếm và danh sách tất cả môn theo nhóm.
- Mọi thứ (tiến độ, câu sai, ngân hàng câu, thi thử, đường dẫn ảnh) đều tính **riêng theo môn**,
  nên thêm môn không đụng gì đến dữ liệu cũ.

## 5. Sơ đồ trang

| Đường dẫn | Màn hình | Ai vào |
| --- | --- | --- |
| `/login` | Đăng nhập: Google, email + mật khẩu | Khách |
| `/signup` | Đăng ký bằng email | Khách |
| `/forgot-password`, `/reset-password` | Quên và đặt lại mật khẩu | Khách |
| `/pending` | Chờ duyệt, hoặc không có quyền truy cập | Đã đăng nhập, chưa được duyệt |
| `/` | Trang chủ: học tiếp, môn của tôi, tất cả môn, thời gian ôn hôm nay | Thành viên |
| `/s/:subject` | Trang môn: ngân hàng câu, ôn câu sai, câu chưa làm, thi thử, các đề | Thành viên |
| `/s/:subject/practice` | Luyện tập (`?exam=SU26_FE`, `?source=bank\|wrong\|new`) | Thành viên |
| `/s/:subject/mock` | Thi thử 50 câu / 60 phút | Thành viên |
| `/result/:sessionId` | Kết quả và xem lại | Thành viên |
| `/history` | Lịch sử phiên học, thời gian ôn theo ngày | Thành viên |
| `/profile` | Tên hiển thị, đổi mật khẩu, liên kết Google | Thành viên |
| `/admin/subjects` | Quản lý môn: tên, nhóm, công khai, số câu cần duyệt | Admin |
| `/admin/review` | Hàng đợi duyệt câu | Admin |
| `/admin/questions/:id` | Sửa một câu | Admin |
| `/admin/reports` | Báo lỗi từ thành viên | Admin |
| `/admin/members` | Chờ duyệt, thành viên, danh sách email được phép | Admin |

Dùng `BrowserRouter`, kèm file `_redirects` (`/* /index.html 200`) để Cloudflare Pages trả về app
cho mọi đường dẫn.

## 6. Màn hình chính (wireframe)

### 6.1 Đăng nhập

```
┌───────────────────────────────┐
│          [logo] QuizBanana     │
│      Ôn trắc nghiệm cùng nhóm   │
│                                │
│  [ G  Tiếp tục với Google    ] │
│  ───────────  hoặc  ─────────── │
│  Email     [                 ] │
│  Mật khẩu  [                 ] │
│  [        Đăng nhập          ] │
│  Quên mật khẩu? · Tạo tài khoản │
└───────────────────────────────┘
```

### 6.2 Trang chủ

```
┌─────────────────────────────────────────┐
│ 🍌 QuizBanana                [avatar ▾] │
├─────────────────────────────────────────┤
│ Chào Hoàng 👋   Hôm nay đã ôn: 35 phút   │
│ ┌─────────────────────────────────────┐ │
│ │ ▶ Học tiếp: WDU203c · Ôn câu sai     │ │
│ │   12 câu đang chờ                    │ │
│ └─────────────────────────────────────┘ │
│ Môn của tôi                              │
│ ┌──────────────────┐ ┌──────────────────┐│
│ │ WDU203c          │ │ PRF192           ││
│ │ 132 câu · 58%    │ │ 140 câu · 12%    ││
│ │ ██████░░░░ 81% ✓ │ │ █░░░░░░░░ 70% ✓  ││
│ └──────────────────┘ └──────────────────┘│
│ Tất cả môn   [🔍 mã hoặc tên môn] [Nhóm ▾]│
│ SE · Kỳ 4                                │
│   WDU203c  Web Design for Everyone  📌   │
│   ...                                    │
└─────────────────────────────────────────┘
```

### 6.3 Trang môn

```
WDU203c · Web Design for Everyone                       [📌 Bỏ ghim]
Đã làm 77/132 câu · đúng 81% · 40 câu chờ đáp án · tổng thời gian ôn 6 giờ 20 phút

[ Luyện ngân hàng câu (132) ]  [ Ôn câu sai (12) ]  [ Câu chưa làm (55) ]
[ 🎯 Thi thử: 50 câu ngẫu nhiên · 60 phút ]

Theo đề
┌──────────────┬────────┬─────────┬──────────────┐
│ SU26_FE_RE   │ 50 câu │ 42/50   │ [Luyện tập]  │
│ SU26_FE      │ 50 câu │ 50/50   │ [Luyện tập]  │
│ SP26_FE_RE   │ 10 câu │ 0/10    │ [Luyện tập]  │  40 câu chờ đáp án
└──────────────┴────────┴─────────┴──────────────┘
```

Câu chưa có đáp án **không được đưa vào** luyện tập hay thi thử. Thẻ đề hiển thị số câu đang
chờ đáp án.

### 6.4 Luyện tập

```
┌─────────────────────────────────────────┐
│ ✕  WDU203c · SU26_FE_RE   ⏱ 00:12:34  12/50│
│ ████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
├─────────────────────────────────────────┤
│ Câu 25 · Chọn 1 đáp án          [⚑ báo lỗi] │
│ What heuristic does this violate?       │
│ ┌─────────────────────────────────────┐ │
│ │   [ảnh hình đã cắt, chạm để phóng to] │ │
│ └─────────────────────────────────────┘ │
│ ┌─────────────────────────────────────┐ │
│ │ A  User control and freedom      ✓  │ │  ← xanh lá: đáp án đúng
│ ├─────────────────────────────────────┤ │
│ │ B  Error prevention              ✗  │ │  ← đỏ: bạn đã chọn
│ ├─────────────────────────────────────┤ │
│ │ C  Visibility of system status      │ │
│ │ D  Recognition vs recall            │ │
│ └─────────────────────────────────────┘ │
│ [Xem ảnh gốc]              [Câu tiếp →] │
└─────────────────────────────────────────┘
```

- **Đồng hồ ⏱ đếm lên** từ 00:00:00 khi bắt đầu phiên và bắt đầu lại từ 0 ở phiên mới.
  - Tạm dừng khi chuyển sang tab khác hoặc khoá máy, để chỉ tính thời gian thật sự ôn.
  - Lưu vào phiên học, dùng cho "Hôm nay đã ôn" và trang Lịch sử.
- Câu chọn 1 đáp án: chạm là chấm luôn. Câu "Chọn 2": chọn đủ rồi bấm **Kiểm tra**.
- Sau khi trả lời, đáp án đúng chuyển xanh lá kèm ✓, đáp án chọn sai chuyển đỏ kèm ✗. Có cả biểu
  tượng để người mù màu vẫn phân biệt được.
- "Xem ảnh gốc" (ảnh có ghi sẵn đáp án) **chỉ hiện sau khi đã trả lời**.
- Phím tắt trên máy tính: `A`–`F` hoặc `1`–`6` để chọn, `Enter` để kiểm tra hoặc sang câu tiếp,
  `←`/`→` để chuyển câu.
- Hộp cấu hình trước khi bắt đầu: số câu (10/20/50/tất cả), xáo câu, xáo đáp án.
- Kết thúc phiên: số câu đúng/sai, thời gian ôn, nút "Ôn lại các câu sai".

### 6.5 Thi thử (50 câu / 60 phút)

```
┌─────────────────────────────────────────┐
│ WDU203c · Thi thử        ⏳ 42:15  [Nộp] │
├─────────────────────────────────────────┤
│ Câu 7/50  (như luyện tập, KHÔNG báo đúng sai) │
│ [⚑ Đánh dấu xem lại]                    │
├─────────────────────────────────────────┤
│ ① ② ③ ④ ⑤ ⑥ ⑦ ⑧ ⑨ ⑩ … ㊿   lưới câu    │
│ ■ đã làm  □ chưa làm  ⚑ đánh dấu         │
└─────────────────────────────────────────┘
```

- Lấy **50 câu ngẫu nhiên** từ ngân hàng câu của môn, chỉ những câu đã có đáp án và mỗi câu trùng
  chỉ lấy một lần. Môn có ít hơn 50 câu thì lấy hết. Thứ tự câu được xáo; thứ tự đáp án giữ nguyên, vì có đáp án dạng "Cả A và B".
- **Đếm ngược 60 phút**, còn 5 phút thì đồng hồ chuyển màu cảnh báo, hết giờ tự nộp.
- Danh sách câu được lưu ngay khi bắt đầu. Bài đang làm lưu cả vào `localStorage`, nên lỡ tải lại
  trang vẫn làm tiếp được.
- Kết quả: điểm thang 10, số câu đúng, thời gian làm, rồi danh sách xem lại có bộ lọc
  Sai / Đúng / Bỏ trống / Đã đánh dấu. Câu sai trong bài thi được tính vào "Ôn câu sai".

### 6.6 Admin: duyệt câu

```
┌──────────────────────────┬──────────────────────────────┐
│ Ảnh gốc (zoom, kéo)      │ WDU203c · SP26_FE_RE · Câu 18 │
│                          │ ⚠ no answer shown in the image│
│   [ảnh]                  │ Câu hỏi: [textarea...........]│
│                          │ Số đáp án chọn: [1 ▾]          │
│                          │ ☐ A [Value, Usability, ...  ] │
│                          │ ☑ B [Value, Usability, ...  ] │
│                          │ ☐ C [...                    ] │
│                          │ [+ thêm đáp án]               │
│                          │ Ảnh hình: [có / bỏ]            │
│                          │ [Bỏ qua]   [Lưu & duyệt ⏎]     │
└──────────────────────────┴──────────────────────────────┘
 Hàng đợi: 40 câu · lọc: [môn ▾] [đề ▾] [thiếu đáp án ▾]
```

- Hàng đợi gồm câu `status = draft` có `needs_review` hoặc chưa có đáp án.
- **Lưu & duyệt** ghi lại thay đổi và đặt `status = verified`. Câu đã duyệt sẽ **không bị ghi đè**
  khi import lại.
- **Duyệt hàng loạt:** chọn một đề, duyệt tất cả các câu sạch (không có `notes`, đã có đáp án)
  trong một lần.
- Phím tắt: `Ctrl+Enter` để lưu & duyệt, `J`/`K` để sang câu sau/trước.

### 6.7 Admin: thành viên

```
[ Chờ duyệt (2) ]  [ Thành viên (8) ]  [ Email được phép (10) ]

Chờ duyệt
  an.nguyen@gmail.com   Google   2 giờ trước   [Duyệt] [Duyệt + thêm vào DS] [Từ chối]
  bao@fpt.edu.vn        Email    hôm qua       [Duyệt] [Duyệt + thêm vào DS] [Từ chối]

Email được phép
  [dán nhiều email, mỗi dòng một email ............] [Thêm]
  hoang@gmail.com   đã đăng ký ✓            [Xoá]
  minh@gmail.com    chưa đăng ký            [Xoá]
```

Xoá một email khỏi danh sách **không** thu hồi tài khoản đã được duyệt. Muốn thu hồi thì làm ở tab
Thành viên.

## 7. Nhận diện: QuizBanana

| Vai trò | Màu | Dùng cho |
| --- | --- | --- |
| Vàng chuối (chính) | `#FFD43B` (đậm hơn: `#F5B700`) | Thanh trên cùng, nút chính, thanh tiến độ, điểm nhấn |
| Xanh minion | `#2563EB` (đậm hơn: `#1D4ED8`) | Liên kết, nút phụ, tab đang chọn, đồng hồ |
| Trắng / nền | `#FFFFFF`, `#FFFBEB` (kem nhạt) | Nền trang và nền thẻ |
| Chữ | `#1F2937` | Chữ chính. Trên nền vàng **luôn dùng chữ tối**, vì chữ trắng trên vàng không đọc được |
| Đúng / sai | xanh lá `#16A34A` / đỏ `#DC2626` | Chỉ dùng cho kết quả, luôn kèm ✓ / ✗ |
| Chế độ tối | nền xanh đêm `#0F172A`, vàng giữ nguyên làm điểm nhấn | |

- Font **Be Vietnam Pro** (hiển thị tiếng Việt đẹp). Bo góc lớn, thẻ có bóng nhẹ, cảm giác vui
  nhưng không rối, để không làm phân tâm lúc học.
- Logo: tạm thời dùng chữ "QuizBanana" kèm emoji 🍌. Khi bạn có logo thì thay vào `public/logo.svg`
  và favicon, không phải sửa code.
- Màu được khai báo một chỗ (biến Tailwind/CSS) để chỉnh lại dễ dàng.

## 8. Mô hình dữ liệu (Postgres)

```
subjects        code PK ('WDU203c'), name, category ('SE · Kỳ 4'), description,
                sort_order, is_published, created_at
exams           id PK ('WDU203c-SU26_FE_RE'), subject_code FK, name ('SU26_FE_RE'),
                term ('SU26'), kind ('FE_RE'), source_url, question_count, imported_at
questions       id PK ('WDU203c-SU26_FE_RE-025'), exam_id FK, subject_code FK, number, choose,
                text, figure_path, source_image_path, qhash, status ('draft'|'verified'),
                needs_review, notes text[], answer_from, explanation,
                explain jsonb, verification jsonb,
                updated_at, updated_by FK profiles
                UNIQUE (exam_id, number)
options         question_id FK, key ('A'..'F'), text, is_correct, position
                PK (question_id, key)
profiles        id PK = auth.users.id, email, display_name, avatar_url,
                role ('member'|'admin'), status ('pending'|'approved'|'rejected'|'revoked'),
                approved_by, approved_at, created_at
allowed_emails  email PK (chữ thường), note, added_by FK profiles, added_at
user_subjects   user_id FK, subject_code FK, pinned_at        PK (user_id, subject_code)
sessions        id PK uuid, user_id FK, subject_code FK, mode ('practice'|'mock'),
                source ('exam'|'bank'|'wrong'|'new'|'mock'), exam_id NULL,
                question_ids text[], started_at, finished_at,
                active_seconds, time_limit_seconds NULL, correct_count, total
answers         id PK, session_id FK, user_id FK, question_id FK, chosen text[],
                is_correct, flagged, answered_at
reports         id PK, question_id FK, user_id FK, message, status ('open'|'fixed'|'rejected'),
                created_at, resolved_by, resolved_at
```

**Views cho web:**
- `question_bank`: câu không trùng trong mỗi môn (`DISTINCT ON (subject_code, qhash)`), chỉ câu đã
  có đáp án, ưu tiên câu đã duyệt.
- `my_question_stats`: theo từng người, mỗi câu (theo `qhash`) có số lần làm, số lần đúng, kết quả
  gần nhất và thời điểm gần nhất. Dùng cho "Ôn câu sai" (lần gần nhất sai), "Câu chưa làm" và thanh
  tiến độ. Làm đúng một câu ở đề này thì câu trùng ở đề khác cũng tính là đã làm.
- `my_study_time`: tổng `active_seconds` theo ngày, dùng cho "Hôm nay đã ôn" và trang Lịch sử.

**Triggers:**
- Có `auth.users` mới → tạo `profiles` với `status = pending`.
- `auth.users` vừa xác minh email (hoặc đăng nhập Google), và email nằm trong `allowed_emails` →
  `status = approved`.
- Thêm email vào `allowed_emails` → duyệt luôn tài khoản đang `pending` có email đó và đã xác minh.

## 9. Quyền truy cập (RLS)

Hai hàm trợ giúp: `is_member()` (`status = approved`) và `is_admin()`.

| Bảng | Đọc | Ghi |
| --- | --- | --- |
| subjects | thành viên: môn công khai. Admin: tất cả | admin |
| exams, questions, options | thành viên: thuộc môn công khai. Admin: tất cả | admin |
| profiles | chính mình, hoặc admin | admin (duyệt, vai trò, trạng thái). Mỗi người tự sửa tên và avatar |
| allowed_emails | admin | admin |
| user_subjects, sessions, answers | chính mình | chính mình. `answers` chỉ thêm, không sửa |
| reports | của mình, hoặc admin | thành viên thêm, admin đổi trạng thái |

**Ảnh:** bucket Storage `question-images` cho phép đọc công khai (nhanh, có CDN, URL khó đoán;
nguồn ảnh vốn công khai trên fuexam), chỉ admin hoặc script import được ghi. Đường dẫn
`<MÔN>/<ĐỀ>/025.webp`, `<MÔN>/<ĐỀ>/025_fig.webp`.

**Lộ đáp án:** `options.is_correct` được trả về khi tải câu hỏi, nên ai mở DevTools sẽ thấy đáp
án. Với một nhóm bạn tự ôn thì chấp nhận được. Nếu sau này cần, có thể chuyển việc chấm điểm sang
hàm Postgres để chấm phía server.

## 10. Đưa dữ liệu lên (import)

Script `scripts/import.ts`, chạy bằng Node trên máy admin, cùng ngôn ngữ với web:

```powershell
npm run import -- ..\Auto_dowload_images_from_fu\output\WDU203c --dry-run
npm run import -- ..\Auto_dowload_images_from_fu\output\WDU203c
npm run import -- ..\Auto_dowload_images_from_fu\output          # tất cả các môn
```

1. Đọc `exam.json` và `questions.json` của từng đề, kiểm tra `schema_version`.
2. Môn chưa có → tạo mới ở trạng thái **ẩn**. Upsert `exams`.
3. Upload ảnh lên Storage. Ảnh đã có và không đổi thì bỏ qua.
4. Với từng câu:
   - **chưa có** trong DB → thêm, `status = draft`;
   - **có rồi, còn draft** → cập nhật theo OCR mới;
   - **có rồi, đã verified** → **giữ nguyên**, chỉ in cảnh báo nếu OCR mới khác. Riêng hai cột
     `explain` và `verification` (giải thích, cách kiểm chứng đáp án) vẫn được cập nhật.
5. In tóm tắt theo môn: thêm X, cập nhật Y, giữ nguyên Z, giải thích cập nhật V, ảnh tải lên W.

**Giải thích đáp án** (từ `verify_answers.py` của tool OCR, kiểm chứng bằng NotebookLM với slide và
transcript của khóa học):

- `explain` = lý do đúng/sai của từng phương án (theo chữ cái gốc) + một đoạn trích nguyên văn
  từ bài giảng kèm nguồn. `verification` = trạng thái kiểm chứng (`confirmed`, `added`,
  `corrected`, `kept`) và đáp án trong ảnh gốc nếu đã sửa.
- Hiện **sau khi** người học xem đáp án (luyện tập, trang kết quả); thi thử thì chỉ hiện ở trang
  kết quả. Lời giải thích chỉ hiện khi các phương án nó đánh dấu đúng **khớp với đáp án đang lưu**
  (`src/lib/quiz/explain.ts`): admin sửa đáp án thì lời giải thích cũ tự ẩn, không mâu thuẫn.

- `--dry-run` chỉ in ra kế hoạch, không ghi gì.
- Dùng **service_role key** đặt trong `.env.local` trên máy admin. **Không bao giờ** commit file
  này hay đưa key vào web.
- **Quy trình thêm môn mới:**
  1. Tải ảnh các đề bằng tool.
  2. Chạy `ocr_extract.py`.
  3. Chạy `npm run import`.
  4. Vào Admin → Môn học: đặt tên, chọn nhóm.
  5. Duyệt câu.
  6. Bật công khai.

## 11. Công nghệ

| Phần | Chọn | Lý do |
| --- | --- | --- |
| Khung | React 19 + Vite + TypeScript | Đã chốt |
| Định tuyến | React Router | Chuẩn, đơn giản |
| Dữ liệu từ server | TanStack Query + `supabase-js` | Cache, tự tải lại, trạng thái loading và lỗi |
| Trạng thái phiên học | `useReducer` và lưu `localStorage` | Phiên học là một state machine rõ ràng, không cần thư viện store |
| Giao diện | Tailwind CSS + vài component tự viết | Nhẹ, dễ làm giao diện điện thoại, có sẵn chế độ tối, màu thương hiệu khai báo một chỗ |
| Form | State React + kiểm tra HTML có sẵn | Form còn nhỏ; thêm React Hook Form + Zod khi form sửa câu (M5) cần đến |
| CSDL | Supabase CLI: `supabase/migrations/*.sql` lưu trong git, sinh kiểu TS từ DB | Schema có lịch sử, tái tạo được |
| Kiểm thử | Vitest (chấm điểm, chọn câu ngẫu nhiên, đồng hồ), Playwright cho vài luồng chính | Phần chấm điểm phải đúng |
| Hosting | Cloudflare Pages, nối với repo GitHub | Miễn phí, nhanh ở VN, push là deploy |

## 12. Cấu trúc thư mục

```
quiz_vip/
  docs/DESIGN.md
  supabase/
    migrations/          schema, RLS, views, triggers
    seed.sql             dữ liệu mẫu cho máy dev
  scripts/import.ts      import output của tool OCR (một hoặc nhiều môn)
  src/
    lib/supabase.ts      client
    lib/quiz/            logic thuần: chọn câu, xáo, chấm điểm, đồng hồ (có test)
    features/auth/       đăng nhập, đăng ký, quên mật khẩu, chờ duyệt, bảo vệ route
    features/home/
    features/subject/
    features/practice/
    features/mock/
    features/history/
    features/profile/
    features/admin/      subjects, review, questions, reports, members
    components/          QuestionCard, OptionButton, ProgressBar, QuestionGrid, Timer...
    styles/theme.css     màu QuizBanana, chế độ tối
  public/_redirects
  public/logo.svg        logo tạm, thay sau
  .env.example           VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (không có key thật)
```

## 13. Cấu hình cần làm trên dịch vụ ngoài

Những bước này cần bạn tự đăng nhập các dịch vụ để làm. Đến lúc làm, mình sẽ hướng dẫn từng bước.

1. **Supabase → Authentication → Providers:**
   - **Email**: bật, bật **Confirm email**.
   - **Google**: bật, điền Client ID và Secret.
2. **Google Cloud Console**: tạo OAuth Client (Web), thêm redirect
   `https://hrfiawaahicevqypaplc.supabase.co/auth/v1/callback`.
3. **Supabase → Authentication → URL Configuration**: Site URL là tên miền Cloudflare Pages. Thêm
   `http://localhost:5173` vào danh sách redirect.
4. **Supabase → Authentication → Emails**: sửa nội dung email xác nhận và đặt lại mật khẩu sang
   tiếng Việt với tên QuizBanana. Cấu hình SMTP Brevo (mục 3.3) trước khi mời nhiều người.
5. **Cloudflare Pages**: nối repo, build `npm run build`, thư mục `dist`, đặt hai biến
   `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY`.
6. Gói free của Supabase **tạm dừng project sau 7 ngày không có truy cập**. Nhóm học thường xuyên
   thì không sao, nếu bị dừng thì vào dashboard bấm Restore.

## 14. Lộ trình

| Mốc | Nội dung | Xong khi |
| --- | --- | --- |
| M0 | Khởi tạo Vite/TS/Tailwind, theme QuizBanana, migration schema + RLS + triggers | Chạy được trên máy, DB có đủ bảng |
| M1 | Đăng nhập Google và email/mật khẩu, quên mật khẩu, chờ duyệt, admin thành viên + danh sách email | Bạn đăng nhập được, duyệt được tài khoản thử |
| M2 | Script import, admin môn học; đưa 4 đề WDU203c lên | 200 câu và ảnh có trong Supabase, môn đã công khai |
| M3 | Trang chủ, trang môn, luyện tập (mọi nguồn câu, đồng hồ đếm lên) | Học hết một đề trên điện thoại |
| M4 | Thi thử 50 câu / 60 phút, kết quả, lịch sử, thời gian ôn | Thi xong có điểm và xem lại được |
| M5 | Admin duyệt câu, nhập 40 đáp án còn thiếu, báo lỗi | Hàng đợi duyệt về 0 |
| M6 | Deploy Cloudflare Pages, SMTP Brevo, mời bạn bè | Bạn bè đăng ký, được duyệt và học được |
| M6 | Giải thích đáp án: lý do từng phương án, trích dẫn bài giảng, trạng thái kiểm chứng | WDU203c: 200/200 câu có đáp án, 172 câu có giải thích |
| Sau | Spaced repetition, câu yêu thích, PWA | |
