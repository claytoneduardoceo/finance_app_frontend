import { useId } from 'react'
import {
  Area,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrency } from '@/features/accounts/account-utils'
import type { CashFlowDay } from '@/features/cash-flow/cash-flow-types'

type Props = {
  points: CashFlowDay[]
  today: string
  selectedDate: string | null
  onSelectDate: (date: string) => void
}

type CashFlowChartPoint = CashFlowDay & {
  actualBalance: number | null
  projectedBalance: number | null
}

const chartHeight = 300
const chartMarginTop = 16
const chartMarginBottom = 8
const xAxisHeight = 28
const plotTop = chartMarginTop
const plotBottom = chartHeight - chartMarginBottom - xAxisHeight

const compactCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

function getBalanceDomain(points: CashFlowDay[]): [number, number] {
  const balances = points.flatMap((point) =>
    point.availableBalance === null ? [] : [point.availableBalance],
  )
  if (balances.length === 0) return [0, 1]

  const minimum = Math.min(0, ...balances)
  const maximum = Math.max(0, ...balances)
  const padding = Math.max((maximum - minimum) * 0.08, 1)
  if (minimum === 0 && maximum === 0) return [-padding, padding]

  return [
    minimum < 0 ? minimum - padding : 0,
    maximum > 0 ? maximum + padding : 0,
  ]
}

function formatAxisDate(date: string) {
  const value = new Date(`${date}T12:00:00`)
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
  }).format(value).replace(/\.$/, '')
}

function formatTooltipDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`))
}

function formatCurrencyTick(value: number) {
  return compactCurrencyFormatter.format(value)
}

function CashFlowGradient({
  id,
  domain,
  fill = false,
}: {
  id: string
  domain: [number, number]
  fill?: boolean
}) {
  const [minimum, maximum] = domain
  const positiveOnly = minimum >= 0
  const negativeOnly = maximum <= 0
  const zeroOffset = maximum === minimum
    ? 50
    : Math.min(100, Math.max(0, maximum / (maximum - minimum) * 100))
  const aroundZero = Math.min(2, zeroOffset, 100 - zeroOffset)
  const colors = positiveOnly
    ? [
        { offset: '0%', color: 'var(--app-income)' },
        { offset: '100%', color: 'var(--app-income)' },
      ]
    : negativeOnly
      ? [
          { offset: '0%', color: 'var(--app-expense)' },
          { offset: '100%', color: 'var(--app-expense)' },
        ]
      : [
          { offset: '0%', color: 'var(--app-income)' },
          { offset: `${zeroOffset - aroundZero}%`, color: 'var(--app-income)' },
          { offset: `${zeroOffset}%`, color: 'var(--app-investment)' },
          { offset: `${zeroOffset + aroundZero}%`, color: 'var(--app-expense)' },
          { offset: '100%', color: 'var(--app-expense)' },
        ]

  return (
    <linearGradient
      id={id}
      x1="0"
      y1={plotTop}
      x2="0"
      y2={plotBottom}
      gradientUnits="userSpaceOnUse"
    >
      {colors.map((stop) => (
        <stop
          key={`${id}-${stop.offset}`}
          offset={stop.offset}
          stopColor={stop.color}
          stopOpacity={fill ? 0.1 : 1}
        />
      ))}
    </linearGradient>
  )
}

function LegendItem({
  label,
  projected = false,
}: {
  label: string
  projected?: boolean
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span
        aria-hidden="true"
        className={`w-5 border-t-2 ${projected ? 'border-dashed' : ''}`}
        style={{
          borderColor: projected ? 'var(--app-primary)' : 'var(--app-income)',
        }}
      />
      {label}
    </span>
  )
}

export function CashFlowTimeline({
  points,
  today,
  selectedDate,
  onSelectDate,
}: Props) {
  const chartId = `cash-flow-chart-${useId().replace(/:/g, '')}`
  const domain = getBalanceDomain(points)
  const chartData: CashFlowChartPoint[] = points.map((point) => ({
    ...point,
    actualBalance: point.date <= today ? point.availableBalance : null,
    projectedBalance: point.date >= today ? point.availableBalance : null,
  }))
  const selectedPoint = points.find((point) => point.date === selectedDate)
  const hasToday = points.some((point) => point.date === today)
  const hasRealizedData = chartData.some((point) => point.actualBalance !== null)
  const hasProjectedData = chartData.some((point) => point.projectedBalance !== null)

  return (
    <section
      aria-label="Evolução do saldo disponível"
      className="min-w-0 rounded-lg border border-border/70 bg-card shadow-card"
    >
      <header className="flex flex-col gap-2 border-b border-border/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <h2 className="text-sm font-semibold tracking-tight sm:text-base">
            Evolução do saldo disponível
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Saldo acumulado por dia, incluindo movimentações previstas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {hasRealizedData && <LegendItem label="Realizado" />}
          {hasProjectedData && <LegendItem label="Projetado" projected />}
        </div>
      </header>

      {points.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">
          Não há dados financeiros para este período.
        </p>
      ) : (
        <div className="overflow-x-auto px-2 py-4 sm:px-4">
          <div className="h-[300px] min-w-[34rem] sm:min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: chartMarginTop, right: 12, bottom: chartMarginBottom, left: 4 }}
                accessibilityLayer
                onClick={(state) => {
                  const activeDate = state.activeLabel
                  if (
                    typeof activeDate === 'string' &&
                    chartData.some((point) => point.date === activeDate)
                  ) {
                    onSelectDate(activeDate)
                    return
                  }

                  const activeIndex = state.activeTooltipIndex
                  if (activeIndex === null || activeIndex === undefined) return
                  const index = typeof activeIndex === 'number'
                    ? activeIndex
                    : Number(activeIndex)
                  if (!Number.isInteger(index)) return

                  const point = chartData[index]
                  if (point) onSelectDate(point.date)
                }}
              >
                <defs>
                  <CashFlowGradient id={`${chartId}-line`} domain={domain} />
                  <CashFlowGradient id={`${chartId}-fill`} domain={domain} fill />
                </defs>
                <CartesianGrid
                  stroke="var(--app-border)"
                  strokeDasharray="3 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatAxisDate}
                  interval="preserveStartEnd"
                  minTickGap={24}
                  height={xAxisHeight}
                  tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={64}
                  domain={domain}
                  tickFormatter={formatCurrencyTick}
                  tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(value) => formatTooltipDate(String(value))}
                  formatter={(value, name) => [
                    formatCurrency(Number(value)),
                    name,
                  ]}
                  contentStyle={{
                    border: '1px solid var(--app-border)',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--app-card)',
                    color: 'var(--app-foreground)',
                    boxShadow: 'var(--app-card-shadow)',
                    fontSize: 12,
                  }}
                  labelStyle={{ color: 'var(--app-muted-foreground)' }}
                />
                <ReferenceLine
                  y={0}
                  stroke="var(--app-investment)"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
                {hasToday && (
                  <ReferenceLine
                    x={today}
                    stroke="var(--app-primary)"
                    strokeDasharray="3 4"
                    strokeWidth={1}
                    label={{
                      value: 'Hoje',
                      position: 'insideTop',
                      fill: 'var(--app-primary)',
                      fontSize: 10,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="actualBalance"
                  name="Realizado"
                  baseValue={0}
                  stroke="none"
                  fill={`url(#${chartId}-fill)`}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="projectedBalance"
                  name="Projetado"
                  baseValue={0}
                  stroke="none"
                  fill={`url(#${chartId}-fill)`}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="actualBalance"
                  name="Realizado"
                  stroke={`url(#${chartId}-line)`}
                  strokeWidth={2.25}
                  dot={{ r: 2, strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--app-card)' }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="projectedBalance"
                  name="Projetado"
                  stroke={`url(#${chartId}-line)`}
                  strokeWidth={2.25}
                  strokeDasharray="5 4"
                  dot={{ r: 2, strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--app-card)' }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                {selectedPoint?.availableBalance !== null &&
                  selectedPoint?.availableBalance !== undefined && (
                    <ReferenceDot
                      x={selectedPoint.date}
                      y={selectedPoint.availableBalance}
                      r={5}
                      fill="var(--app-primary)"
                      stroke="var(--app-card)"
                      strokeWidth={2}
                    />
                  )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-border/70 px-4 py-2 text-[10px] text-muted-foreground sm:px-5">
        <span>Saldo disponível</span>
        <span>Selecione um ponto para ver os lançamentos do dia</span>
      </div>
    </section>
  )
}
