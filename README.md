<div align="center">

<img src="public/logo.svg" width="96" alt="QuizBanana logo" />

# QuizBanana 🍌

**Ôn trắc nghiệm cùng nhóm: nhiều môn, luyện tập, thi thử, ôn câu sai.**

![React](https://img.shields.io/badge/React-19-2563EB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-2563EB?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-FFD43B?logo=vite&logoColor=1F2937)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-2563EB?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-FFD43B?logo=supabase&logoColor=1F2937)
![Status](https://img.shields.io/badge/trạng%20thái-đang%20phát%20triển-FFD43B)

</div>

---

## Giới thiệu

QuizBanana là web ôn tập trắc nghiệm dành cho một nhóm bạn. Câu hỏi được lấy từ các đề cũ, đọc
bằng OCR qua tool [Auto_dowload_images_from_fu](https://github.com/ThachTheStone/Auto_dowload_images_from_fu),
rồi đưa lên Supabase. Mỗi người đăng nhập, chọn môn và ôn theo cách mình muốn. Tiến độ được lưu và
đồng bộ trên mọi thiết bị.

Môn đầu tiên: **WDU203c** (4 đề, 172 câu không trùng). Các môn khác sẽ được thêm dần, không cần
sửa code.

## Tính năng

| | |
| --- | --- |
| 📚 **Nhiều môn** | Tìm theo mã hoặc tên môn, lọc theo nhóm (ngành, kỳ), ghim "Môn của tôi" |
| ✍️ **Luyện tập** | Biết đúng sai ngay sau mỗi câu, xáo câu và đáp án, phím tắt `A`–`F` / `Enter` |
| ⏱️ **Đồng hồ ôn tập** | Đếm thời gian ôn của mỗi phiên, tự dừng khi chuyển sang tab khác, "Hôm nay đã ôn X phút" |
| 🎯 **Thi thử** | 50 câu ngẫu nhiên của môn, 60 phút đếm ngược, chấm điểm thang 10, xem lại từng câu |
| 🔁 **Ôn câu sai** | Gom các câu làm sai gần nhất. Câu trùng giữa các đề được tính chung |
| 🖼️ **Câu có hình** | Hiện phần hình đã cắt riêng (không lộ đáp án), ảnh gốc chỉ mở sau khi trả lời |
| 🔐 **Nhóm kín** | Đăng nhập Google hoặc email + mật khẩu. Email trong danh sách được vào ngay, email lạ chờ admin duyệt |
| 🛠️ **Trang admin** | Duyệt và sửa câu hỏi, nhập đáp án còn thiếu, xử lý báo lỗi, quản lý thành viên |
| 🌗 **Sáng / tối** | Giao diện vàng chuối, trắng và xanh minion, dùng tốt trên điện thoại |

## Lộ trình

- [x] **M0**: khung web, theme QuizBanana, database (schema, RLS, triggers, views) trên Supabase
- [x] **M1**: đăng nhập Google và email/mật khẩu, chờ duyệt, quản lý thành viên và danh sách email
- [x] **M2**: script import dữ liệu từ tool OCR, trang admin quản lý môn
- [ ] **M3**: trang chủ, trang môn, luyện tập
- [ ] **M4**: thi thử 50 câu / 60 phút, kết quả, lịch sử, thời gian ôn
- [ ] **M5**: admin duyệt câu, nhập đáp án thiếu, báo lỗi
- [ ] **M6**: deploy lên Cloudflare Pages, gửi email qua Brevo, mời bạn bè

Chi tiết thiết kế (wireframe, mô hình dữ liệu, phân quyền): [docs/DESIGN.md](docs/DESIGN.md).

## Kiến trúc

```
Tool OCR ──► scripts/import ──► Supabase (Auth · Postgres · Storage) ◄──► QuizBanana (React, Cloudflare Pages)
```

Không có server riêng. Web gọi thẳng Supabase, và quyền truy cập được kiểm soát bằng **Row Level
Security** trong Postgres.

## Chạy trên máy

Cần **Node.js 20+**.

```powershell
npm install
copy .env.example .env.local
```

Điền `VITE_SUPABASE_PUBLISHABLE_KEY` vào `.env.local`. Key lấy ở Supabase Dashboard → Project
Settings → API Keys → **Publishable key** (`sb_publishable_...`). Sau đó:

```powershell
npm run dev
```

Mở http://localhost:5173. Trang http://localhost:5173/setup kiểm tra kết nối Supabase và migration.

### Database

Schema, RLS, view và trigger nằm trong [`supabase/migrations/`](supabase/migrations). Có hai cách
áp dụng cho một project Supabase mới:

```powershell
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Hoặc dán lần lượt từng file (theo thứ tự tên) vào SQL Editor trên dashboard.

**Tài khoản admin đầu tiên:** thêm email vào danh sách được phép, đăng nhập một lần, rồi đặt
quyền admin trong SQL Editor:

```sql
insert into public.allowed_emails (email, note) values ('email-cua-ban@gmail.com', 'admin');
-- sau khi đã đăng nhập lần đầu:
update public.profiles set role = 'admin' where email = 'email-cua-ban@gmail.com';
```

### Đưa câu hỏi lên (import)

Dữ liệu lấy từ thư mục `output/` của tool OCR. Script chạy trên máy admin bằng **secret key**:
thêm `SUPABASE_SERVICE_ROLE_KEY=sb_secret_...` vào `.env.local` (Supabase → Project Settings →
API Keys → Secret keys).

```powershell
npm run import -- ..\Auto_dowload_images_from_fu\output\WDU203c --dry-run   # xem trước, không ghi gì
npm run import -- ..\Auto_dowload_images_from_fu\output\WDU203c             # import thật
```

- Môn mới được tạo ở trạng thái **ẩn**. Vào Admin → Môn học để đặt tên, chọn nhóm, rồi bấm Công khai.
- Câu mới vào ở trạng thái nháp. Câu nháp được cập nhật theo kết quả OCR mới. Câu admin đã duyệt
  **không bao giờ bị ghi đè**.
- Ảnh đã có trên Storage với cùng kích thước thì không tải lên lại, nên chạy lại script nhiều lần
  vẫn an toàn.

### Lệnh

| Lệnh | Việc |
| --- | --- |
| `npm run dev` | Chạy web ở http://localhost:5173 |
| `npm run build` | Kiểm tra kiểu và build ra `dist/` |
| `npm run lint` | Kiểm tra code (oxlint) |
| `npm test` | Chạy test (chấm điểm, xáo câu, đồng hồ, import) |
| `npm run import -- <thư mục>` | Đưa output của tool OCR lên Supabase (`--dry-run` để xem trước) |
| `npm run gen:types` | Sinh lại kiểu TypeScript từ database (cần `npx supabase login`) |

## Cấu trúc thư mục

```
docs/DESIGN.md        bản thiết kế
supabase/migrations/  schema, RLS, triggers, views, bucket ảnh
src/app/              router, khung trang
src/components/       component dùng chung (Button, Card, Logo, ...)
src/lib/              supabase client, theme, logic bài thi (src/lib/quiz, có test)
src/pages/            các màn hình
public/               logo (tạm), _redirects cho Cloudflare Pages
```

## Bảo mật

- `.env.local` không được commit (đã nằm trong `.gitignore`).
- Publishable key được phép nằm trong web, vì quyền truy cập do RLS quyết định.
- **Secret / service role key** chỉ dùng cho script import trên máy admin. Không bao giờ đặt tiền
  tố `VITE_`, không bao giờ commit.

---

<div align="center">
Làm với 💛 cho nhóm ôn thi · Dữ liệu câu hỏi từ <a href="https://fuexam.me">fuexam.me</a>
</div>
