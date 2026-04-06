import { Insight } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Lightbulb, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function InsightCard({ insight }: { insight: Insight }) {
  const getSeverityIcon = () => {
    switch (insight.severity) {
      case "positive": return <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />;
      case "negative": return <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />;
      case "warning": return <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
      default: return <Info className="w-5 h-5 text-blue-600 dark:text-blue-400" />;
    }
  };

  const getSeverityColor = () => {
    switch (insight.severity) {
      case "positive": return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800";
      case "negative": return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800";
      case "warning": return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800";
      default: return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800";
    }
  };

  return (
    <Card className="overflow-hidden border-l-4" style={{ borderLeftColor: `var(--${insight.severity === 'positive' ? 'chart-3' : insight.severity === 'negative' ? 'chart-4' : insight.severity === 'warning' ? 'chart-6' : 'chart-1'})` }}>
      <CardContent className="p-5 flex gap-4">
        <div className="shrink-0 mt-0.5">
          {getSeverityIcon()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-4 mb-2">
            <h4 className="font-semibold text-base text-foreground leading-tight">{insight.title}</h4>
            <Badge variant="outline" className={`capitalize shrink-0 text-xs ${getSeverityColor()}`}>
              {insight.severity}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {insight.body}
          </p>
          {(insight.relatedTable || insight.metric) && (
            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-border/50">
              {insight.relatedTable && (
                <span className="inline-flex items-center rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground ring-1 ring-inset ring-border/50">
                  Table: {insight.relatedTable}
                </span>
              )}
              {insight.metric && (
                <span className="inline-flex items-center rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground ring-1 ring-inset ring-border/50">
                  Metric: {insight.metric}
                </span>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}