import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CSVLink } from "react-csv";
import { Download } from "lucide-react";
import { ChartConfig } from "@workspace/api-client-react";
import { useTheme } from "@/hooks/use-theme";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";
import { CHART_COLORS, CHART_COLOR_LIST } from "@/lib/constants";

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        backgroundColor: "#fff",
        borderRadius: "6px",
        padding: "10px 14px",
        border: "1px solid #e0e0e0",
        color: "#1a1a1a",
        fontSize: "13px",
        boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)"
      }}
    >
      <div style={{ marginBottom: "6px", fontWeight: 500, display: "flex", alignItems: "center", gap: "6px" }}>
        {payload.length === 1 && payload[0].color && payload[0].color !== "#ffffff" && (
          <span style={{ display: "inline-block", width: "10px", height: "10px", borderRadius: "2px", backgroundColor: payload[0].color, flexShrink: 0 }} />
        )}
        {label}
      </div>
      {payload.map((entry: any, index: number) => (
        <div key={index} style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "3px" }}>
          {payload.length > 1 && entry.color && entry.color !== "#ffffff" && (
            <span style={{ display: "inline-block", width: "10px", height: "10px", borderRadius: "2px", backgroundColor: entry.color, flexShrink: 0 }} />
          )}
          <span style={{ color: "#444" }}>{entry.name}</span>
          <span style={{ marginLeft: "auto", fontWeight: 600 }}>
            {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function CustomLegend({ payload }: any) {
  if (!payload || payload.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "8px 16px", fontSize: "13px", marginTop: "10px" }}>
      {payload.map((entry: any, index: number) => (
        <div key={index} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ display: "inline-block", width: "10px", height: "10px", borderRadius: "2px", backgroundColor: entry.color, flexShrink: 0 }} />
          <span style={{ color: "var(--foreground)" }}>{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

export function ChartCard({ chart, loading }: { chart?: ChartConfig, loading: boolean }) {
  const { isDark } = useTheme();
  
  if (loading || !chart) {
    return (
      <Card className="flex flex-col">
        <CardHeader className="px-5 pt-5 pb-2">
          <Skeleton className="h-5 w-1/3" />
        </CardHeader>
        <CardContent className="p-5 flex-1 flex flex-col">
          <Skeleton className="w-full h-[300px]" />
        </CardContent>
      </Card>
    );
  }

  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e5e5e5";
  const tickColor = isDark ? "#98999C" : "#71717a";

  const renderChart = () => {
    switch (chart.type) {
      case "area":
        return (
          <ResponsiveContainer width="100%" height={300} debounce={0}>
            <AreaChart data={chart.data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={`gradient-${chart.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART_COLORS.blue} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={CHART_COLORS.blue} stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} dy={10} />
              <YAxis tickFormatter={(val) => typeof val === 'number' ? new Intl.NumberFormat('en-US', { notation: "compact" }).format(val) : val} tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} dx={-10} />
              <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ fill: 'rgba(0,0,0,0.05)', stroke: 'none' }} />
              <Area type="monotone" dataKey={chart.yKey} name={chart.yKey} fill={`url(#gradient-${chart.id})`} stroke={CHART_COLORS.blue} fillOpacity={1} strokeWidth={2} activeDot={{ r: 5, fill: CHART_COLORS.blue, stroke: '#ffffff', strokeWidth: 3 }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        );
      case "line":
        return (
          <ResponsiveContainer width="100%" height={300} debounce={0}>
            <LineChart data={chart.data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} dy={10} />
              <YAxis tickFormatter={(val) => typeof val === 'number' ? new Intl.NumberFormat('en-US', { notation: "compact" }).format(val) : val} tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} dx={-10} />
              <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={{ stroke: tickColor, strokeDasharray: '3 3' }} />
              <Line type="monotone" dataKey={chart.yKey} name={chart.yKey} stroke={CHART_COLORS.blue} strokeWidth={2} dot={false} activeDot={{ r: 5, fill: CHART_COLORS.blue, stroke: '#ffffff', strokeWidth: 3 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        );
      case "bar":
      case "histogram":
        return (
          <ResponsiveContainer width="100%" height={300} debounce={0}>
            <BarChart data={chart.data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} dy={10} />
              <YAxis tickFormatter={(val) => typeof val === 'number' ? new Intl.NumberFormat('en-US', { notation: "compact" }).format(val) : val} tick={{ fontSize: 12, fill: tickColor }} stroke={tickColor} axisLine={false} tickLine={false} dx={-10} />
              <Tooltip content={<CustomTooltip />} isAnimationActive={false} cursor={false} />
              <Bar dataKey={chart.yKey} name={chart.yKey} fill={CHART_COLORS.blue} fillOpacity={0.8} activeBar={{ fillOpacity: 1 }} isAnimationActive={false} radius={[4, 4, 0, 0]} maxBarSize={60} />
            </BarChart>
          </ResponsiveContainer>
        );
      case "pie":
        return (
          <ResponsiveContainer width="100%" height={300} debounce={0}>
            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Pie data={chart.data} dataKey={chart.yKey} nameKey={chart.xKey} cx="50%" cy="50%" innerRadius={70} outerRadius={110} cornerRadius={4} paddingAngle={2} isAnimationActive={false} stroke="none">
                {chart.data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLOR_LIST[index % CHART_COLOR_LIST.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} isAnimationActive={false} />
              <Legend content={<CustomLegend />} />
            </PieChart>
          </ResponsiveContainer>
        );
      default:
        return <div className="h-[300px] flex items-center justify-center text-muted-foreground">Unsupported chart type</div>;
    }
  };

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="px-5 pt-5 pb-2 flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">{chart.title}</CardTitle>
          {chart.description && <p className="text-sm text-muted-foreground mt-1">{chart.description}</p>}
        </div>
        {chart.data && chart.data.length > 0 && (
          <CSVLink 
            data={chart.data} 
            filename={`${chart.title.toLowerCase().replace(/\s+/g, '-')}.csv`} 
            className="print:hidden flex items-center justify-center w-[28px] h-[28px] rounded-[6px] transition-colors hover:opacity-80 shrink-0" 
            style={{ backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2", color: isDark ? "#c8c9cc" : "#4b5563" }} 
            aria-label="Export chart data as CSV"
          >
            <Download className="w-4 h-4" />
          </CSVLink>
        )}
      </CardHeader>
      <CardContent className="p-5 flex-1 flex flex-col">
        {renderChart()}
        {chart.insight && (
          <div className="mt-4 p-3 bg-primary/5 rounded-md border border-primary/10 text-sm text-foreground/80 leading-relaxed">
            <span className="font-semibold text-primary mr-2">Insight:</span>
            {chart.insight}
          </div>
        )}
      </CardContent>
    </Card>
  );
}