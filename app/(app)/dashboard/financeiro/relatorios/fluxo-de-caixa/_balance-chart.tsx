'use client'

// Saldo dos bancos dia a dia. Linha cheia: o que já aconteceu. Tracejada: o
// que está previsto. Cada dia ocupa uma faixa da largura; a linha anda em
// degraus porque o saldo só muda quando entra ou sai dinheiro.
import { type KeyboardEvent, type PointerEvent, useState } from 'react'
import { cn } from '@/app/lib/utils'
import type { FlowDay } from '../../_lib/finance'
import { money, shortDate } from '../../_lib/format'

const AXIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

// Marcas redondas do eixo, sempre passando pelo zero.
function scale(values: number[]) {
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values)
  const raw = (max - min || 100) / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = power * [1, 2, 5, 10].find((n) => n * power >= raw)!
  const first = Math.floor(min / step)
  const last = Math.max(first + 1, Math.ceil(max / step))
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step)
}

export function BalanceChart({
  opening,
  days,
  today,
  lowest,
  label,
}: {
  opening: number
  days: FlowDay[]
  today: string
  lowest?: FlowDay
  label: string
}) {
  const [active, setActive] = useState<number | null>(null)

  const n = days.length
  const ticks = scale([opening, ...days.flatMap((d) => [d.balance, d.actual ?? d.balance])])
  const bottom = ticks[0]
  const top = ticks[ticks.length - 1]
  const y = (value: number) => 100 - ((value - bottom) / (top - bottom)) * 100
  const center = (i: number) => ((i + 0.5) / n) * 100
  const todayIndex = days.findIndex((d) => d.date === today)

  let real = ''
  let forecast = ''
  days.forEach((d, i) => {
    const end = ((i + 1) / n) * 100
    if (d.actual !== undefined) {
      real += `${real ? '' : `M0 ${y(opening)}`}V${y(d.actual)}H${i === todayIndex ? center(i) : end}`
      // Hoje: metade do dia é o saldo de agora, metade é o previsto.
      if (i === todayIndex) forecast = `M${center(i)} ${y(d.actual)}V${y(d.balance)}H${end}`
    } else {
      forecast += `${forecast ? '' : `M0 ${y(opening)}`}V${y(d.balance)}H${end}`
    }
  })

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const i = Math.floor(((e.clientX - box.left) / box.width) * n)
    setActive(Math.min(n - 1, Math.max(0, i)))
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const from = active ?? Math.max(0, todayIndex)
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: n - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setActive(Math.min(n - 1, Math.max(0, to)))
  }

  const describe = (d: FlowDay) =>
    d.actual === undefined
      ? `previsto ${money(d.balance)}`
      : d.actual === d.balance
        ? money(d.actual)
        : `${money(d.actual)}, previsto ${money(d.balance)} no fim do dia`

  const shown = active === null ? undefined : days[active]
  const current = active ?? Math.max(0, todayIndex)
  const lowestIndex = lowest ? days.findIndex((d) => d.date === lowest.date) : -1
  const dates = Array.from(new Set([0, 7, 14, 21, n - 1]))

  return (
    <div className="grid gap-4">
      {real && forecast && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-2">
            <span className="w-5 border-t-2 border-sky-400" /> Já aconteceu
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-5 border-t-2 border-dashed border-sky-400" /> Previsto
          </span>
        </div>
      )}

      <div className="relative ml-16 mt-2 h-56 sm:h-64">
        {ticks.map((t) => (
          <div
            key={t}
            className={cn('absolute inset-x-0 border-t', t === 0 ? 'border-zinc-600' : 'border-zinc-800/70')}
            style={{ top: `${y(t)}%` }}
          >
            <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-2 text-[11px] tabular-nums text-zinc-500">
              {AXIS.format(t)}
            </span>
          </div>
        ))}

        {todayIndex >= 0 && (
          <div className="absolute inset-y-0 border-l border-zinc-600" style={{ left: `${center(todayIndex)}%` }}>
            <span className="absolute bottom-full -translate-x-1/2 pb-0.5 text-[11px] text-zinc-400">hoje</span>
          </div>
        )}

        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
          <g fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-sky-400">
            <path d={real} vectorEffect="non-scaling-stroke" />
            <path d={forecast} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>

        {lowest && lowestIndex >= 0 && (
          <span
            className={cn(
              'absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-zinc-900',
              lowest.balance < 0 ? 'bg-red-400' : 'bg-amber-300',
            )}
            style={{ left: `${center(lowestIndex)}%`, top: `${y(lowest.balance)}%` }}
          />
        )}

        {shown && active !== null && (
          <>
            <div className="absolute inset-y-0 border-l border-zinc-400/60" style={{ left: `${center(active)}%` }} />
            <div
              className={cn(
                'pointer-events-none absolute top-0 z-10 w-max rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-xl',
                active > n / 2 ? '-translate-x-full -ml-2' : 'ml-2',
              )}
              style={{ left: `${center(active)}%` }}
            >
              <p className="text-zinc-500">{shortDate(shown.date)}</p>
              {shown.actual !== undefined && (
                <p className="mt-0.5 text-zinc-300">
                  Saldo <b className="font-semibold tabular-nums text-zinc-100">{money(shown.actual)}</b>
                </p>
              )}
              {shown.actual !== shown.balance && (
                <p className="mt-0.5 text-zinc-300">
                  Previsto <b className="font-semibold tabular-nums text-zinc-100">{money(shown.balance)}</b>
                </p>
              )}
            </div>
          </>
        )}

        {/* Área de toque, mouse e teclado (setas mudam o dia). */}
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={current + 1}
          aria-valuetext={`${shortDate(days[current].date)}: ${describe(days[current])}`}
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((a) => a ?? current)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
          className="absolute inset-0 touch-pan-y rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-zinc-500/50"
        />
      </div>

      <div className="relative ml-16 h-4 text-[11px] tabular-nums text-zinc-500">
        {dates.map((i) => (
          <span key={i} className="absolute -translate-x-1/2" style={{ left: `${center(i)}%` }}>
            {shortDate(days[i].date)}
          </span>
        ))}
      </div>
    </div>
  )
}
