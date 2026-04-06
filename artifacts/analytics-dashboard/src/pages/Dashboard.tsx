import { useEffect } from "react";
import { useLocation } from "wouter";
import { useGetConnectionStatus, useGetDashboard, useGetKpis, useGetCharts, useGetInsights } from "@workspace/api-client-react";
import { DashboardControls } from "@/components/dashboard/DashboardControls";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { InsightCard } from "@/components/dashboard/InsightCard";
import { DATA_SOURCES } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const { data: status, isLoading: statusLoading } = useGetConnectionStatus();
  
  const isConnected = !!status?.connected;

  const dashboardQuery = useGetDashboard(undefined, { query: { enabled: isConnected } });
  
  useEffect(() => {
    if (!statusLoading && (!status || !status.connected)) {
      toast({
        title: "Connection required",
        description: "Please connect to a database to view the dashboard.",
      });
      setLocation("/");
    }
  }, [status, statusLoading, setLocation, toast]);

  const loading = dashboardQuery.isLoading || dashboardQuery.isFetching;
  
  const lastRefreshed = dashboardQuery.dataUpdatedAt
    ? (() => {
        const d = new Date(dashboardQuery.dataUpdatedAt);
        const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
        const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        return `${time} on ${date}`;
      })()
    : null;

  if (statusLoading || !isConnected) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-background px-5 py-4 pt-[32px] pb-[32px] pl-[24px] pr-[24px]">
      <div className="max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="pt-2">
            <h1 className="font-bold text-[32px] tracking-tight">Executive Dashboard</h1>
            <p className="text-muted-foreground mt-1.5 text-[14px]">Overview of key metrics and automated insights</p>
            
            {DATA_SOURCES.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                <span className="text-[12px] text-muted-foreground shrink-0">
                  Data Source:
                </span>
                {DATA_SOURCES.map((source) => (
                  <span
                    key={source}
                    className="text-[11px] font-semibold rounded px-2 py-0.5 truncate bg-secondary text-secondary-foreground print:!bg-[rgb(229,231,235)] print:!text-[rgb(75,85,99)] border border-border"
                    title={status.database || source}
                    style={{ maxWidth: "20ch" }}
                  >
                    {status.database || source}
                  </span>
                ))}
              </div>
            )}
            
            {lastRefreshed && <p className="text-[12px] text-muted-foreground mt-2">Last refresh: {lastRefreshed}</p>}
          </div>
          
          <DashboardControls loading={loading} lastRefreshed={lastRefreshed} />
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {loading && !dashboardQuery.data?.kpis ? (
            Array.from({ length: 4 }).map((_, i) => <KpiCard key={i} loading={true} />)
          ) : dashboardQuery.data?.kpis?.map((kpi) => (
            <KpiCard key={kpi.id} kpi={kpi} loading={false} />
          ))}
        </div>

        {/* Charts and Insights Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-1 gap-6">
              {loading && !dashboardQuery.data?.charts ? (
                Array.from({ length: 2 }).map((_, i) => <ChartCard key={i} loading={true} />)
              ) : dashboardQuery.data?.charts?.map((chart) => (
                <ChartCard key={chart.id} chart={chart} loading={false} />
              ))}
            </div>
          </div>
          
          <div className="lg:col-span-1 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
              <h2 className="text-lg font-semibold">AI Insights</h2>
              {loading && <Skeleton className="w-4 h-4 rounded-full" />}
            </div>
            
            <div className="space-y-4">
              {loading && !dashboardQuery.data?.insights ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="p-4 border rounded-xl bg-card">
                    <Skeleton className="h-5 w-1/2 mb-3" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-5/6 mb-4" />
                    <div className="flex gap-2">
                      <Skeleton className="h-6 w-20" />
                      <Skeleton className="h-6 w-24" />
                    </div>
                  </div>
                ))
              ) : dashboardQuery.data?.insights?.map((insight) => (
                <InsightCard key={insight.id} insight={insight} />
              ))}
              
              {dashboardQuery.data?.insights?.length === 0 && (
                <div className="text-center py-10 text-muted-foreground bg-muted/20 rounded-xl border border-dashed">
                  No insights generated yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}