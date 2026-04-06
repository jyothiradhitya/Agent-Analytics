import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useTheme } from "@/hooks/use-theme";
import { Printer, Sun, Moon, RefreshCw, ChevronDown, Check, LayoutDashboard, Database, MessageSquare, DatabaseIcon } from "lucide-react";
import { useGetConnectionStatus } from "@workspace/api-client-react";

export function Sidebar() {
  const [location] = useLocation();

  const links = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/schema", label: "Schema Explorer", icon: Database },
    { href: "/assistant", label: "AI Assistant", icon: MessageSquare },
  ];

  return (
    <aside className="w-64 border-r bg-sidebar text-sidebar-foreground hidden md:flex flex-col h-screen sticky top-0 shrink-0">
      <div className="h-16 flex items-center px-6 border-b border-sidebar-border shrink-0">
        <DatabaseIcon className="w-6 h-6 text-primary mr-3" />
        <span className="font-bold text-lg tracking-tight">Nexus Analytics</span>
      </div>
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        <div className="mb-4 px-2 text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider">
          Platform
        </div>
        {links.map((link) => {
          const active = location === link.href;
          return (
            <Link key={link.href} href={link.href} className={`flex items-center px-3 py-2.5 rounded-md text-sm transition-colors ${active ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"}`}>
              <link.icon className={`w-4 h-4 mr-3 ${active ? "text-primary" : "text-sidebar-foreground/50"}`} />
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-sidebar-border shrink-0">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
            AD
          </div>
          <div className="flex-1 overflow-hidden">
            <p className="text-sm font-medium truncate">Admin User</p>
            <p className="text-xs text-sidebar-foreground/50 truncate">Enterprise Plan</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { data: status } = useGetConnectionStatus();

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {status?.connected && <Sidebar />}
      <div className="flex-1 flex flex-col min-w-0 max-h-screen overflow-y-auto">
        {children}
      </div>
    </div>
  );
}