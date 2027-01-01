"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth } from "@/components/shared/AuthProvider";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Ticket, Users, FolderOpen, BarChart3, LogOut, Menu, X, LifeBuoy, ChevronDown,
} from "lucide-react";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; roles?: string[] };

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tickets", label: "Tickets", icon: Ticket },
  { href: "/users", label: "Users", icon: Users, roles: ["Admin"] },
  { href: "/categories", label: "Categories", icon: FolderOpen, roles: ["Admin"] },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ["Admin"] },
];

function isActivePath(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
}

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
        <LifeBuoy className="h-5 w-5" />
      </div>
      <div>
        <p className="text-base font-semibold text-slate-900 leading-tight">HelpDesk Pro</p>
        <p className="text-[11px] text-slate-500 leading-tight">IT Support Desk</p>
      </div>
    </Link>
  );
}

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = isActivePath(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
        active ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
      )}
    >
      <Icon className={cn("h-5 w-5", active ? "text-blue-600" : "text-slate-500")} />
      {item.label}
    </Link>
  );
}

function NavLinkFallback({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} onClick={onNavigate} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900">
      <Icon className="h-5 w-5 text-slate-500" />
      {item.label}
    </Link>
  );
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav className="flex-1 px-3 py-4 space-y-1">
      {items.map((item) => (
        <Suspense key={item.href} fallback={<NavLinkFallback item={item} onNavigate={onNavigate} />}>
          <NavLink item={item} onNavigate={onNavigate} />
        </Suspense>
      ))}
    </nav>
  );
}

function HeaderTitle({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const title = items.find((n) => isActivePath(pathname, n.href))?.label || "HelpDesk Pro";
  return <p className="text-sm font-semibold text-slate-900">{title}</p>;
}

function UserBlock({ name, role, onLogout }: { name: string; role: string; onLogout: () => void }) {
  return (
    <div className="border-t border-slate-200 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-sm font-semibold">
          {name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900">{name}</p>
          <p className="truncate text-xs text-slate-500">{role}</p>
        </div>
        <button onClick={onLogout} className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700" aria-label="Sign out" title="Sign out">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout, loading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-600">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          Loading...
        </div>
      </div>
    );
  }

  if (!user) return null;

  const visible = navItems.filter((n) => !n.roles || n.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-slate-50">
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white border-r border-slate-200 shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
              <Brand />
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <NavLinks items={visible} onNavigate={() => setMobileOpen(false)} />
            <UserBlock name={user.full_name} role={user.role} onLogout={logout} />
          </aside>
        </div>
      )}

      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-5 border-b border-slate-200">
          <Brand />
        </div>
        <NavLinks items={visible} />
        <UserBlock name={user.full_name} role={user.role} onLogout={logout} />
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <Suspense fallback={<p className="text-sm font-semibold text-slate-900">HelpDesk Pro</p>}>
                <HeaderTitle items={visible} />
              </Suspense>
              <p className="hidden sm:block text-xs text-slate-500">HelpDesk Pro support workspace</p>
            </div>
          </div>
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm hover:bg-slate-50"
            >
              <span className="hidden sm:inline text-slate-700">{user.full_name}</span>
              <span className="sm:hidden text-slate-700">Account</span>
              <ChevronDown className="h-4 w-4 text-slate-500" />
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-lg border border-slate-200 bg-white shadow-lg py-1">
                <div className="px-4 py-3 border-b border-slate-100">
                  <p className="text-sm font-medium text-slate-900 truncate">{user.full_name}</p>
                  <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  <p className="text-xs text-blue-700 mt-1">{user.role}</p>
                </div>
                <button onClick={() => { setUserMenuOpen(false); logout(); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
