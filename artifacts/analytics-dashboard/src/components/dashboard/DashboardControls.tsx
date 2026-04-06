import { useState, useEffect, useRef } from "react";
import { RefreshCw, ChevronDown, Check, Printer, Sun, Moon } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { useQueryClient } from "@tanstack/react-query";
import { getGetDashboardQueryKey } from "@workspace/api-client-react";

const INTERVAL_OPTIONS = [
  { label: "Off", ms: 0 },
  { label: "30s", ms: 30 * 1000 },
  { label: "1m", ms: 60 * 1000 },
  { label: "5m", ms: 5 * 60 * 1000 },
];

export function DashboardControls({ 
  loading, 
  lastRefreshed 
}: { 
  loading: boolean,
  lastRefreshed: string | null
}) {
  const { isDark, setIsDark } = useTheme();
  const queryClient = useQueryClient();
  
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedInterval, setSelectedInterval] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loading) {
      setIsSpinning(true);
    } else {
      const t = setTimeout(() => setIsSpinning(false), 600);
      return () => clearTimeout(t);
    }
  }, [loading]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (selectedInterval === 0) return;
    const intervalId = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
    }, selectedInterval);
    return () => clearInterval(intervalId);
  }, [selectedInterval, queryClient]);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
  };

  const btnStyle = {
    backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#F0F1F2",
    color: isDark ? "#c8c9cc" : "#4b5563",
  };

  return (
    <div className="flex items-center gap-3 pt-2 print:hidden">
      <div 
        className="relative flex items-center rounded-[6px] text-[12px] transition-colors"
        ref={dropdownRef}
        style={btnStyle}
      >
        <button 
          onClick={handleRefresh} 
          disabled={loading} 
          className="flex items-center gap-1.5 px-3 h-[28px] hover:bg-black/5 dark:hover:bg-white/10 transition-colors disabled:opacity-50 font-medium rounded-l-[6px]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSpinning ? "animate-spin" : ""}`} />
          Refresh
        </button>
        <div className="w-px h-4 shrink-0" style={{ backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)" }} />
        <button 
          onClick={() => setDropdownOpen((o) => !o)} 
          className="flex items-center justify-center px-2 h-[28px] hover:bg-black/5 dark:hover:bg-white/10 transition-colors rounded-r-[6px]"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>

        {dropdownOpen && (
          <div className="absolute top-full right-0 mt-1 w-48 bg-popover border border-popover-border shadow-md rounded-md z-50 overflow-hidden text-popover-foreground">
            <div className="px-3 py-2 text-xs font-semibold text-muted-foreground border-b border-border">
              Auto-refresh
            </div>
            <div className="py-1">
              {INTERVAL_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
                  onClick={() => {
                    setSelectedInterval(opt.ms);
                    setDropdownOpen(false);
                  }}
                >
                  {opt.label}
                  {selectedInterval === opt.ms && <Check className="w-4 h-4 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <button
        onClick={() => window.print()}
        disabled={loading}
        className="flex items-center justify-center w-[28px] h-[28px] rounded-[6px] transition-colors disabled:opacity-50 hover:bg-black/5 dark:hover:bg-white/10"
        style={btnStyle}
        aria-label="Export as PDF"
      >
        <Printer className="w-4 h-4" />
      </button>
      <button
        onClick={() => setIsDark(!isDark)}
        className="flex items-center justify-center w-[28px] h-[28px] rounded-[6px] transition-colors hover:bg-black/5 dark:hover:bg-white/10"
        style={btnStyle}
        aria-label="Toggle dark mode"
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    </div>
  );
}