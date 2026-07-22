"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  TrendingUp,
  Wallet,
  Clock,
  FileText,
  Settings,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  CalendarDays,
  Target,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useSettings } from "@/lib/useData";
import NotificationsBell from "@/components/NotificationsBell";
import GlobalSearch from "@/components/GlobalSearch";

const NAV: { href: string; label: string; icon: LucideIcon; module?: "budget" | "payroll" }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/sales", label: "Sales", icon: TrendingUp },
  { href: "/budget", label: "Budget", icon: Wallet, module: "budget" },
  { href: "/payroll", label: "Payroll", icon: Clock, module: "payroll" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const settings = useSettings();

  const visibleNav = NAV.filter((item) => {
    if (item.module === "budget") return settings?.show_budget;
    if (item.module === "payroll") return settings?.show_payroll;
    return true;
  });

  const signOut = async () => {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {visibleNav.map(({ href, label, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active
                ? "bg-primary text-white shadow-sm shadow-blue-200 dark:shadow-blue-950"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Icon size={18} />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="flex items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
      <NotificationsBell />
      <button
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="btn-ghost flex-1 !px-2 text-xs"
        title="Toggle theme"
      >
        <Sun size={15} className="dark:hidden" />
        <Moon size={15} className="hidden dark:block" />
        Theme
      </button>
      <button onClick={signOut} className="btn-ghost flex-1 !px-2 text-xs" title="Sign out">
        <LogOut size={15} />
        Sign out
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-4 border-r border-slate-200 bg-white/80 p-4 backdrop-blur-md lg:flex dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex items-center gap-2.5 px-2 py-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
            <LayoutDashboard size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">Personal Dashboard</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Sales · Budget · Payroll</p>
          </div>
        </div>
        <GlobalSearch />
        {nav}
        {footer}
      </aside>

      {/* Mobile header */}
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <LayoutDashboard size={16} />
          </div>
          <span className="text-sm font-semibold">Personal Dashboard</span>
        </div>
        <button onClick={() => setMobileOpen(!mobileOpen)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)}>
          <div
            className="flex h-full w-64 flex-col gap-4 bg-white p-4 pt-20 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            {nav}
            {footer}
          </div>
        </div>
      )}

      <main className="flex-1 px-4 pb-12 pt-20 lg:ml-60 lg:px-8 lg:pt-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
