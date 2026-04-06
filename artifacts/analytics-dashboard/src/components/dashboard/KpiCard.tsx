import { Card, CardContent } from "@/components/ui/card";
import { ArrowUpIcon, ArrowDownIcon, MinusIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard as KpiCardType } from "@workspace/api-client-react";

export function KpiCard({ kpi, loading }: { kpi?: KpiCardType, loading: boolean }) {
  if (loading || !kpi) {
    return (
      <Card>
        <CardContent className="p-6">
          <Skeleton className="h-4 w-24 mb-2" />
          <Skeleton className="h-8 w-32 mb-2" />
          <Skeleton className="h-4 w-40" />
        </CardContent>
      </Card>
    );
  }

  const isPositive = kpi.trend === "up";
  const isNegative = kpi.trend === "down";
  const isNeutral = kpi.trend === "neutral";

  let changeColor = "text-muted-foreground";
  if (isPositive) changeColor = "text-green-600 dark:text-green-400";
  if (isNegative) changeColor = "text-red-600 dark:text-red-400";

  const renderValue = () => {
    if (!kpi.value) return "--";
    return kpi.value;
  };

  return (
    <Card>
      <CardContent className="p-6 flex flex-col justify-between h-full">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{kpi.label}</p>
          <p className="text-3xl font-bold mt-2 tracking-tight" style={{ color: "#0079F2" }}>
            {renderValue()}
          </p>
        </div>
        {kpi.change !== null && kpi.change !== undefined && (
          <div className="flex items-center gap-1.5 mt-3 text-sm">
            {isPositive && <ArrowUpIcon className={`w-4 h-4 ${changeColor}`} />}
            {isNegative && <ArrowDownIcon className={`w-4 h-4 ${changeColor}`} />}
            {isNeutral && <MinusIcon className={`w-4 h-4 ${changeColor}`} />}
            
            <span className={`font-medium ${changeColor}`}>
              {Math.abs(kpi.change)}{kpi.format === 'percentage' ? '%' : ''}
            </span>
            {kpi.changeLabel && (
              <span className="text-muted-foreground">{kpi.changeLabel}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}