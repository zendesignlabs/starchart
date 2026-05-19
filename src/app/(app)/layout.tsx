"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, Users, FileText, Zap, Settings, Sparkles, PanelLeftClose, PanelLeftOpen, Edit, Menu, UserCog, Mail, Settings2, Astroid } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ImpersonateBanner } from "@/components/admin/ImpersonateBanner";
import { authClient } from "@/lib/auth/client";

const navItems = [
  { href: "/now", label: "Now", icon: Astroid },
  { href: "/admin/people", label: "People", icon: Users },
  { href: "/admin/reports", label: "Reports", icon: FileText },
  { href: "/admin/writings", label: "Writing", icon: Edit },
  { href: "/admin/macros", label: "Library", icon: Zap },
];

const adminNavItems = [
  { href: "/admin/users", label: "Users", icon: UserCog },
  { href: "/admin/invites", label: "Invites", icon: Mail },
  { href: "/admin/activity", label: "Activity", icon: Activity },
  { href: "/admin/system", label: "System", icon: Settings2 },
];

function NavLink({
  href,
  children,
  onClick,
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const isActive = pathname.startsWith(href);
  return (
    <Link
      href={href}
      onClick={onClick}
      className={
        isActive
          ? "w-full flex items-center gap-3 px-4 py-3 min-h-[44px] text-background-primary bg-border-black border-2 border-border-black transition-all font-bold hover:translate-x-[2px] hover:translate-y-[2px] shadow-[2px_2px_0px_0px_rgba(10,10,10,1)] hover:shadow-none"
          : "w-full flex items-center gap-3 px-4 py-3 min-h-[44px] text-text-primary bg-background-primary hover:bg-accent-yellow border-2 border-border-black transition-all font-bold hover:translate-x-[2px] hover:translate-y-[2px] shadow-[2px_2px_0px_0px_rgba(10,10,10,1)] hover:shadow-none"
      }
    >
      {children}
    </Link>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <Sparkles className="w-5 h-5 text-text-primary fill-accent-yellow" strokeWidth={2.5} />
      <span className="text-lg font-bold text-text-primary" style={{ fontFamily: 'var(--font-space-grotesk), Space Grotesk, sans-serif' }}>
        STARCHART
      </span>
    </div>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      {navItems.map(({ href, label, icon: Icon }) => (
        <NavLink key={href} href={href} onClick={onNavigate}>
          <Icon className="w-5 h-5 flex-shrink-0" strokeWidth={2.5} />
          <span>{label}</span>
        </NavLink>
      ))}
    </>
  );
}

function UserInfoBlock({
  user,
  isAdmin,
  onNavigate,
}: {
  user: { name?: string | null; email?: string | null } | undefined;
  isAdmin: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const displayName = user?.name || user?.email || "User";
  const initials = displayName.charAt(0).toUpperCase();
  const isSettingsActive = pathname.startsWith("/admin/settings");

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    if (onNavigate) onNavigate();
  }

  return (
    <div className="relative">
      <button
        onClick={() => setShowUserMenu((v) => !v)}
        className={`w-full flex items-center gap-3 px-3 py-3 min-h-[44px] border-2 border-border-black transition-all font-bold hover:translate-x-[2px] hover:translate-y-[2px] shadow-[2px_2px_0px_0px_rgba(10,10,10,1)] hover:shadow-none ${
          isSettingsActive
            ? "text-background-primary bg-border-black"
            : "text-text-primary bg-background-primary hover:bg-accent-yellow"
        }`}
      >
        <div className="w-7 h-7 bg-border-black text-white font-bold text-xs flex items-center justify-center rounded-full flex-shrink-0">
          {initials}
        </div>
        <span className="text-sm font-bold truncate">{displayName}</span>
      </button>
      {showUserMenu && (
        <div className="absolute bottom-full left-0 right-0 mb-1 bg-background-primary border-2 border-border-black shadow-[2px_2px_0px_0px_#0A0A0A] z-50">
          <Link
            href="/admin/settings"
            onClick={() => { setShowUserMenu(false); if (onNavigate) onNavigate(); }}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm font-bold text-text-primary hover:bg-accent-yellow transition-colors"
          >
            <Settings className="w-4 h-4 flex-shrink-0" strokeWidth={2.5} />
            Settings
          </Link>
          {isAdmin && (
            <>
              <div className="border-t border-border-black/20" />
              <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">Admin</p>
              {adminNavItems.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => { setShowUserMenu(false); if (onNavigate) onNavigate(); }}
                  className="w-full flex items-center gap-3 px-3 py-1.5 text-sm font-bold text-text-primary hover:bg-accent-yellow transition-colors"
                >
                  <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={2.5} />
                  {label}
                </Link>
              ))}
            </>
          )}
          <div className="border-t border-border-black/20" />
          <button
            onClick={handleSignOut}
            className="w-full text-left px-3 py-2 text-sm font-bold text-text-primary hover:bg-accent-yellow transition-colors"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const isMobile = useIsMobile();

  const [sessionData, setSessionData] = useState<{ user: { id: string; name?: string | null; email?: string | null; role?: string } & Record<string, unknown>; impersonatedBy?: string } | null>(null);
  const [isPending, setIsPending] = useState(true);

  const fetchSessionAndProfile = () => {
    Promise.all([
      fetch("/api/auth/get-session").then((res) => res.json()),
      fetch("/api/settings/profile").then((res) => res.json()).catch(() => null),
    ])
      .then(([data, profileData]) => {
        const session = data?.session ? { user: data.session.user ?? data.user, impersonatedBy: data.session.impersonatedBy } : data;
        // Prefer profile name over auth session name
        if (session?.user && profileData?.profile?.name) {
          session.user.name = profileData.profile.name;
        }
        setSessionData(session);
        setIsPending(false);
      })
      .catch(() => setIsPending(false));
  };

  useEffect(() => {
    fetchSessionAndProfile();
    const handleProfileUpdate = () => fetchSessionAndProfile();
    window.addEventListener("profile-updated", handleProfileUpdate);
    return () => window.removeEventListener("profile-updated", handleProfileUpdate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const user = sessionData?.user;
  const isAdmin = user?.role === "admin";
  const isImpersonating = !!sessionData?.impersonatedBy;

  // Mobile layout: top bar + Sheet nav
  if (isMobile) {
    return (
      <div className="flex flex-col h-screen overflow-hidden">
        {/* Impersonation banner */}
        {isImpersonating && (
          <ImpersonateBanner
            impersonatedBy={(sessionData as { impersonatedBy: string }).impersonatedBy}
            targetUserName={user?.name || user?.email || "Unknown"}
          />
        )}
        {/* Mobile top bar */}
        <header className="flex items-center justify-between px-4 py-3 border-b-4 border-border-black bg-accent-pink">
          <Logo />
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <button
                className="p-2 border-2 border-border-black bg-background-primary hover:bg-accent-yellow transition-colors"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" strokeWidth={2.5} />
              </button>
            </SheetTrigger>
            <SheetContent side="left" showCloseButton={false} className="w-64 bg-accent-pink p-0">
              {/* Sheet logo */}
              <div className="p-6 border-b-4 border-border-black">
                <Logo />
              </div>
              {/* Sheet nav */}
              <nav className="flex-1 p-4 space-y-2">
                <NavItems onNavigate={() => setSheetOpen(false)} />
              </nav>
              {/* Sheet bottom: user info (includes settings + sign out) */}
              <div className="p-4 border-t-4 border-border-black space-y-2">
                {isPending ? (
                  <div className="h-10 bg-border-black/10 animate-pulse rounded" />
                ) : (
                  <UserInfoBlock user={user} isAdmin={isAdmin} onNavigate={() => setSheetOpen(false)} />
                )}
                <div className="flex gap-3 pt-2 text-[10px] font-bold uppercase tracking-wide text-text-secondary">
                  <Link href="/privacy" onClick={() => setSheetOpen(false)} className="hover:text-text-primary">Privacy</Link>
                  <Link href="/legal" onClick={() => setSheetOpen(false)} className="hover:text-text-primary">Legal</Link>
                  <a href="https://github.com/zendesignlabs/starchart" className="hover:text-text-primary">Source</a>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </header>

        {/* Main content */}
        <main className="flex flex-1 flex-col overflow-auto bg-background-primary">
          {children}
        </main>
      </div>
    );
  }

  // Desktop layout: sidebar
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Impersonation banner spans full width */}
      {isImpersonating && (
        <ImpersonateBanner
          impersonatedBy={(sessionData as { impersonatedBy: string }).impersonatedBy}
          targetUserName={user?.name || user?.email || "Unknown"}
        />
      )}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Sidebar */}
        <aside
          className={`flex w-56 flex-shrink-0 flex-col bg-accent-pink border-r-4 border-border-black transition-all duration-300 ease-in-out ${
            collapsed ? "-ml-56" : "ml-0"
          }`}
        >
          {/* Logo */}
          <div className="p-6 border-b-4 border-border-black">
            <Logo />
          </div>

          {/* Nav */}
          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <NavItems />
          </nav>

          {/* User info + Collapse + Settings at bottom */}
          <div className="p-4 border-t-4 border-border-black space-y-2">
            <button
              onClick={() => setCollapsed(true)}
              className="w-full flex items-center gap-3 px-4 py-2 text-text-secondary hover:text-text-primary hover:bg-background-primary border-2 border-transparent hover:border-border-black transition-all text-sm"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4 flex-shrink-0" strokeWidth={2.5} />
              <span>Collapse</span>
            </button>
            {isPending ? (
              <div className="h-10 bg-border-black/10 animate-pulse rounded" />
            ) : (
              <UserInfoBlock user={user} isAdmin={isAdmin} />
            )}
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-2 text-[10px] font-bold uppercase tracking-wide text-text-secondary">
              <Link href="/privacy" className="hover:text-text-primary">Privacy</Link>
              <Link href="/legal" className="hover:text-text-primary">Legal</Link>
              <a href="https://github.com/zendesignlabs/starchart" className="hover:text-text-primary">Source</a>
            </div>
          </div>
        </aside>

        {/* Left edge hover zone + expand button — only when collapsed */}
        {collapsed && (
          <div
            className="fixed left-0 top-0 bottom-0 w-16 z-[100] group"
          >
            <button
              onClick={() => setCollapsed(false)}
              className="absolute left-0 bottom-4 p-2 bg-accent-pink border-2 border-border-black border-l-0 text-text-primary hover:bg-accent-yellow transition-all shadow-[2px_2px_0px_0px_#0A0A0A] opacity-0 group-hover:opacity-100 duration-200"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
        )}

        {/* Main content */}
        <main className="flex flex-1 flex-col overflow-auto bg-background-primary">
          {children}
        </main>
      </div>
    </div>
  );
}
