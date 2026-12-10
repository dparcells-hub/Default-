"use client";

import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { formatCompactCurrency, formatCurrency, formatDate } from "@/lib/format";

export interface ValuePoint {
  as_of: string;
  value: number;
  label: string;
}

function toTime(d: string) {
  return new Date(d.slice(0, 10) + "T00:00:00").getTime();
}

function TooltipBody({ active, payload }: { active?: boolean; payload?: Array<{ payload: ValuePoint & { t: number } }> }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="viz-tooltip" style={{ position: "static" }}>
      <div style={{ fontSize: "0.9375rem", fontWeight: 700 }}>{formatCurrency(p.value)}</div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", color: "var(--viz-ink-2)", marginTop: 2 }}>
        <span style={{ width: 12, height: 2, background: "var(--viz-equity)", display: "inline-block" }} />
        {p.label}
      </div>
      <div style={{ color: "var(--viz-ink-2)", marginTop: 2 }}>{formatDate(p.as_of)}</div>
    </div>
  );
}

/** Market value over time (single series). Needs at least two points. */
export default function ValueHistoryChart({ points }: { points: ValuePoint[] }) {
  const data = [...points]
    .sort((a, b) => a.as_of.localeCompare(b.as_of))
    .map((p) => ({ ...p, t: toTime(p.as_of) }));
  if (data.length < 2) return null;

  return (
    <div className="viz" style={{ width: "100%", height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e7e7e7" strokeWidth={1} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
            tick={{ fontSize: 11, fill: "#666666" }}
            axisLine={{ stroke: "#c2c2c2" }}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(v: number) => formatCompactCurrency(v)}
            tick={{ fontSize: 11, fill: "#666666" }}
            axisLine={false}
            tickLine={false}
            width={64}
            domain={["auto", "auto"]}
          />
          <Tooltip content={<TooltipBody />} cursor={{ stroke: "#9a9a9a", strokeWidth: 1 }} />
          <Area type="linear" dataKey="value" stroke="none" fill="#1b64be" fillOpacity={0.1} isAnimationActive={false} />
          <Line
            type="linear"
            dataKey="value"
            stroke="#1b64be"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={{ r: 4, fill: "#1b64be", stroke: "#ffffff", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "#1b64be", stroke: "#ffffff", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
