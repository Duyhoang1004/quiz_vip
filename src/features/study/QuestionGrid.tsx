export type GridCell = {
  id: string
  /** Background / text colours of the cell */
  tone: string
  /** Screen-reader text, e.g. "Câu 3, đúng" */
  label: string
  flagged?: boolean
}

/** Numbered buttons to jump to any question. `large` gives finger-sized cells (bottom sheet on phones). */
export function QuestionGrid({
  cells,
  current,
  onGoto,
  large = false,
}: {
  cells: GridCell[]
  current: number
  onGoto: (index: number) => void
  large?: boolean
}) {
  return (
    <div className={`flex flex-wrap ${large ? 'gap-2' : 'gap-1.5'}`}>
      {cells.map((c, i) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onGoto(i)}
          aria-label={c.label}
          aria-current={i === current}
          className={`relative rounded-lg font-bold transition-colors active:scale-95 ${large ? 'size-11 text-sm' : 'size-8 text-xs'} ${c.tone} ${
            i === current ? 'ring-2 ring-minion-500 ring-offset-2 dark:ring-offset-night-card' : ''
          }`}
        >
          {i + 1}
          {c.flagged && <span className="absolute -right-1 -top-1 text-[10px]">⚑</span>}
        </button>
      ))}
    </div>
  )
}
