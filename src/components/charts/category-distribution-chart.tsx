import {
  Bar,
  BarChart,
  Cell,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts'
import { formatCurrency } from '@/features/accounts/account-utils'

const fallbackColor = 'var(--app-primary)'

type CategoryDistributionItem = {
  name: string
  color: string | null
  amount: number
}

function getVisibleCategories(categories: CategoryDistributionItem[]) {
  const visible = categories.slice(0, 6)
  const remainder = categories.slice(6)
  if (remainder.length > 0) {
    visible.push({
      name: 'Outras',
      color: null,
      amount: remainder.reduce((total, category) => total + category.amount, 0),
    })
  }
  return visible
}

export function CategoryDistributionChart({
  categories,
}: {
  categories: CategoryDistributionItem[]
}) {
  const categoryData = getVisibleCategories(categories)

  return (
    <div className="h-[17rem] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={categoryData}
          layout="vertical"
          margin={{ top: 4, right: 10, bottom: 4, left: 4 }}
          accessibilityLayer
        >
          <XAxis
            type="number"
            tickFormatter={(value: number) =>
              new Intl.NumberFormat('pt-BR', {
                notation: 'compact',
                maximumFractionDigits: 1,
              }).format(value)
            }
            tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={94}
            tick={{ fill: 'var(--app-muted-foreground)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={false}
            formatter={(value) => [formatCurrency(Number(value)), 'Total']}
            labelStyle={{ color: 'var(--app-foreground)' }}
            itemStyle={{ color: 'var(--app-foreground)' }}
            contentStyle={{
              border: '1px solid var(--app-border)',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--app-card)',
              color: 'var(--app-foreground)',
            }}
          />
          <Bar
            dataKey="amount"
            name="Total"
            radius={[0, 3, 3, 0]}
            maxBarSize={18}
            activeBar={(props: BarShapeProps) => (
              <Rectangle
                x={props.x - 2}
                y={props.y - 2}
                width={props.width + 4}
                height={props.height + 4}
                radius={props.radius}
                fill={props.fill}
              />
            )}
          >
            {categoryData.map((category) => (
              <Cell
                key={category.name}
                fill={category.color ?? fallbackColor}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
