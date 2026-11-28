import React from 'react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, PieChart, Pie, Cell,
  BarChart, Bar, LabelList,
} from 'recharts'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import type { ActivityPoint, StatusSlice, TeamImpact } from '../data'

// ── Custom tooltip ────────────────────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-ws-200 rounded-xl shadow-lg px-3 py-2.5 text-xs font-medium min-w-[130px]">
      {label && <div className="text-ws-500 mb-1.5">{label}</div>}
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5" style={{ color: p.color }}>
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="text-ws-800 font-semibold">{p.value}</span>
        </div>
      ))}
    </div>
  )
}

// ── Activity Area Chart ───────────────────────────────────────────────────────
interface ActivityChartProps { data: ActivityPoint[] }
export const ActivityChart: React.FC<ActivityChartProps> = ({ data }) => (
  <Card padding="md" className="col-span-2">
    <CardHeader>
      <CardTitle>Decision Activity</CardTitle>
      <span className="text-xs text-ws-400">Last 12 weeks</span>
    </CardHeader>
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="gradCreated" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#0D5B52" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#0D5B52" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradApproved" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#16836B" stopOpacity={0.14} />
              <stop offset="95%" stopColor="#16836B" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradReversed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#C34F55" stopOpacity={0.12} />
              <stop offset="95%" stopColor="#C34F55" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#EDF1F4" vertical={false} />
          <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#78909C' }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#78909C' }} tickLine={false} axisLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Legend
            iconType="circle" iconSize={8}
            formatter={(v) => <span style={{ color: '#526477', fontSize: 12 }}>{v}</span>}
          />
          <Area type="monotone" dataKey="created"  name="Created"  stroke="#0D5B52" strokeWidth={2} fill="url(#gradCreated)" dot={false} activeDot={{ r: 4 }} />
          <Area type="monotone" dataKey="approved" name="Approved" stroke="#16836B" strokeWidth={2} fill="url(#gradApproved)" dot={false} activeDot={{ r: 4 }} />
          <Area type="monotone" dataKey="reversed" name="Reversed" stroke="#C34F55" strokeWidth={2} fill="url(#gradReversed)" dot={false} activeDot={{ r: 4 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  </Card>
)

// ── Status Donut ──────────────────────────────────────────────────────────────
const RADIAN = Math.PI / 180
const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (percent < 0.08) return null
  const r = innerRadius + (outerRadius - innerRadius) * 0.55
  const x = cx + r * Math.cos(-midAngle * RADIAN)
  const y = cy + r * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  )
}

interface StatusDonutProps { data: StatusSlice[] }
export const StatusDonut: React.FC<StatusDonutProps> = ({ data }) => {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <Card padding="md">
      <CardHeader>
        <CardTitle>Status Distribution</CardTitle>
        <span className="text-xs text-ws-400">{total} total</span>
      </CardHeader>
      <div className="h-44 flex items-center justify-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius="52%"
              outerRadius="80%"
              paddingAngle={2}
              dataKey="value"
              labelLine={false}
              label={renderLabel}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0]
                return (
                  <div className="bg-white border border-ws-200 rounded-xl shadow-lg px-3 py-2 text-xs font-medium">
                    <div style={{ color: p.payload.color }}>{p.name}</div>
                    <div className="text-ws-800 font-semibold">{p.value} decisions</div>
                  </div>
                )
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-1 gap-1 mt-1">
        {data.map(d => (
          <div key={d.name} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full shrink-0" style={{ background: d.color }} />
              <span className="text-ws-600">{d.name}</span>
            </div>
            <span className="font-semibold text-ws-800">{d.value}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

// ── Impact by Team Bar ────────────────────────────────────────────────────────
interface ImpactByTeamProps { data: TeamImpact[] }
export const ImpactByTeamChart: React.FC<ImpactByTeamProps> = ({ data }) => (
  <Card padding="md" className="col-span-2 xl:col-span-1">
    <CardHeader>
      <CardTitle>Impact by Team</CardTitle>
      <span className="text-xs text-ws-400">Affected employees</span>
    </CardHeader>
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 32, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EDF1F4" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: '#78909C' }} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="team" tick={{ fontSize: 11, fill: '#526477' }} tickLine={false} axisLine={false} width={96} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="affectedEmployees" name="Employees" fill="#0D5B52" radius={[0, 4, 4, 0]} maxBarSize={16}>
            <LabelList dataKey="affectedEmployees" position="right" style={{ fontSize: 11, fill: '#526477', fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  </Card>
)
