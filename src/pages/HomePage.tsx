import { Button, ButtonLink, Card } from '../components/ui'

/** M0 home: brand preview and setup link. Replaced by the real home in M3. */
export function HomePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-banana-300 to-banana-400 p-6 text-ink shadow-sm dark:from-banana-500 dark:to-banana-600">
        <p className="text-sm font-semibold uppercase tracking-wide text-minion-700">QuizBanana</p>
        <h1 className="mt-1 text-3xl font-extrabold">Ôn trắc nghiệm cùng nhóm 🍌</h1>
        <p className="mt-2 max-w-prose">
          Khung web đã sẵn sàng. Đăng nhập, môn học và luyện tập sẽ được thêm ở các mốc tiếp theo.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <ButtonLink to="/setup" variant="secondary">
            Kiểm tra cài đặt
          </ButtonLink>
        </div>
      </section>

      <Card>
        <h2 className="font-bold">Bảng màu</h2>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <Swatch className="bg-banana-400 text-ink" name="Vàng chuối" />
          <Swatch className="bg-minion-500 text-white" name="Xanh minion" />
          <Swatch className="border border-banana-200 bg-white text-ink" name="Trắng" />
          <Swatch className="bg-ok text-white" name="✓ Đúng" />
          <Swatch className="bg-bad text-white" name="✗ Sai" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button>Nút chính</Button>
          <Button variant="secondary">Nút phụ</Button>
          <Button variant="ghost">Nút nhẹ</Button>
        </div>
      </Card>
    </div>
  )
}

function Swatch({ className, name }: { className: string; name: string }) {
  return <span className={`rounded-xl px-4 py-3 font-semibold ${className}`}>{name}</span>
}
