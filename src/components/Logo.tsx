export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/logo.svg" width={size} height={size} alt="" />
      <span className="text-lg font-extrabold tracking-tight">
        Quiz<span className="text-minion-500 dark:text-minion-100">Banana</span>
      </span>
    </span>
  )
}
