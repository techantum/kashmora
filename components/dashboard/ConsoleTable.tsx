import type { ReactNode } from "react"

export function ConsoleTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-white shadow-sm">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-secondary text-[11px] font-semibold uppercase tracking-wide text-blush">
          <tr>
            {headers.map((h, idx) => (
              <th key={`${h || "col"}-${idx}`} className="px-3 py-2.5 md:px-4">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-foreground">{children}</tbody>
      </table>
    </div>
  )
}

export function ConsoleTd({
  children,
  className = "",
  colSpan,
}: {
  children: ReactNode
  className?: string
  colSpan?: number
}) {
  return (
    <td colSpan={colSpan} className={`px-3 py-2 align-center text-[13px] md:px-4 ${className}`}>
      {children}
    </td>
  )
}
