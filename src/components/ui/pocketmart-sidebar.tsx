"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { gsap } from "gsap";
import { createClient } from "@/lib/supabase/client";

export type SidebarRole = "admin" | "staff" | "customer";
type SidebarIcon = "overview" | "products" | "inventory" | "orders" | "customers" | "staff" | "analytics" | "settings" | "dashboard" | "scan" | "cart" | "scanner" | "logout";
type SidebarItem = { label: string; href: string; icon: SidebarIcon; disabled?: boolean };

const roleItems: Record<SidebarRole, SidebarItem[]> = {
  admin: [
    { label: "Overview", href: "/admin/dashboard", icon: "overview" },
    { label: "Products", href: "/admin/products", icon: "products" },
    { label: "Inventory", href: "#inventory", icon: "inventory", disabled: true },
    { label: "Orders", href: "#orders", icon: "orders", disabled: true },
    { label: "Customers", href: "#customers", icon: "customers", disabled: true },
    { label: "Staff accounts", href: "/admin/staff", icon: "staff" },
    { label: "Staff duties", href: "/admin/staff/duties", icon: "staff" },
    { label: "Counter", href: "/staff/counter", icon: "orders" },
    { label: "Payments", href: "/staff/payments", icon: "orders" },
    { label: "Analytics", href: "#analytics", icon: "analytics", disabled: true },
  ],
  staff: [
    { label: "Dashboard", href: "/staff/dashboard", icon: "dashboard" },
    { label: "Scanner", href: "/staff/scanner", icon: "scanner" },
    { label: "Counter", href: "/staff/counter", icon: "orders" },
    { label: "Payments", href: "/staff/payments", icon: "orders" },
  ],
  customer: [
    { label: "Dashboard", href: "/customer/dashboard", icon: "dashboard" },
    { label: "Scan Products", href: "/customer/scan", icon: "scan" },
    { label: "My Cart", href: "/customer/cart", icon: "cart" },
    { label: "My Orders", href: "/customer/dashboard#orders", icon: "orders" },
    { label: "Profile", href: "/customer/dashboard#profile", icon: "customers" },
  ],
};

const roleLabels: Record<SidebarRole, string> = { admin: "Administrator", staff: "Store staff", customer: "Customer" };

function Icon({ name, size = 19 }: { name: SidebarIcon; size?: number }) {
  const paths: Record<SidebarIcon, ReactNode> = {
    overview: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></>,
    products: <><path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"/><path d="m3.8 7.7 8.2 4.5 8.2-4.5M12 12.2V21"/></>,
    inventory: <><path d="M4 5.5h16v15H4z"/><path d="M8 5.5V3h8v2.5M8 11h8M8 15h5"/></>,
    orders: <><path d="M6 3.5h12v17H6z"/><path d="M9 8h6M9 12h6M9 16h4"/></>,
    customers: <><circle cx="9" cy="8" r="3"/><path d="M3.5 19c.7-3.4 2.5-5 5.5-5s4.8 1.6 5.5 5M16 5.5a3 3 0 0 1 0 5.8M16.5 14c2.2.5 3.5 2.2 4 5"/></>,
    staff: <><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.7-4.2 2.9-6.3 6.5-6.3s5.8 2.1 6.5 6.3"/></>,
    analytics: <><path d="M4 19V5M4 19h16"/><path d="m7 16 3.5-4 3 2 4-6"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19 13.5v-3l-2-.7-.7-1.6.9-1.9-2.1-2.1-1.9.9-1.7-.7-.7-2h-3l-.7 2-1.6.7-1.9-.9-2.1 2.1.9 1.9-.7 1.6-2 .7v3l2 .7.7 1.6-.9 1.9 2.1 2.1 1.9-.9 1.6.7.7 2h3l.7-2 1.7-.7 1.9.9 2.1-2.1-.9-1.9.7-1.6 2-.7Z"/></>,
    dashboard: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></>,
    scan: <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5M7 12h10"/>,
    cart: <><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M3 4h2l2.5 10h11l2-7H6"/></>,
    scanner: <><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/><path d="M7 12h10"/></>,
    logout: <><path d="M10 4H5v16h5M14 8l4 4-4 4M8 12h10"/></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function PocketMartSidebar({ role, showLogout = true }: { role: SidebarRole; showLogout?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const asideRef = useRef<HTMLElement>(null);
  const [collapsed, setCollapsed] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [displayName, setDisplayName] = useState(roleLabels[role]);
  const [customerSessionState, setCustomerSessionState] = useState<"checking" | "active" | "inactive" | "unavailable">("checking");
  const items = roleItems[role];

  useEffect(() => {
    let active = true;
    void createClient().auth.getUser().then(({ data }) => {
      if (!active) return;
      const metadata = data.user?.user_metadata;
      const name = metadata?.full_name || metadata?.name || metadata?.display_name;
      if (typeof name === "string" && name.trim()) setDisplayName(name.trim());
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (role !== "customer") return;
    let active = true;
    const supabase = createClient();
    const loadSession = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) { if (active) setCustomerSessionState("inactive"); return; }
        const { data, error } = await supabase.from("shopping_sessions").select("id").eq("customer_id", user.id).eq("status", "active").order("started_at", { ascending: false }).limit(1).maybeSingle();
        if (active) setCustomerSessionState(error ? "unavailable" : data ? "active" : "inactive");
      } catch { if (active) setCustomerSessionState("unavailable"); }
    };
    void loadSession();
    const interval = window.setInterval(() => void loadSession(), 30000);
    return () => { active = false; window.clearInterval(interval); };
  }, [role]);

  useLayoutEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;
    const context = gsap.context(() => {
      gsap.to(aside, { width: collapsed ? 78 : 258, duration: 0.42, ease: "power3.out", overwrite: true });
      gsap.to(".pm-sidebar-copy", { autoAlpha: collapsed ? 0 : 1, x: collapsed ? -8 : 0, duration: collapsed ? 0.16 : 0.28, delay: collapsed ? 0 : 0.08, stagger: 0.018, ease: "power2.out", overwrite: true });
      gsap.to(".pm-sidebar-chevron", { rotation: collapsed ? 0 : 180, duration: 0.3, ease: "power2.out", overwrite: true });
    }, aside);
    return () => context.revert();
  }, [collapsed]);

  const isActive = (href: string) => href.startsWith("/") && (pathname === href || (href !== "/admin/dashboard" && pathname.startsWith(href + "/")));
  const homeHref = role === "admin" ? "/admin/dashboard" : role === "staff" ? "/staff/dashboard" : "/customer/dashboard";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const { error } = await createClient().auth.signOut();
    if (error) { console.error("Sign out failed:", error); window.alert("Could not sign out. Please try again."); setSigningOut(false); return; }
    router.replace(role === "admin" ? "/admin/login" : role === "staff" ? "/staff/login" : "/login");
    router.refresh();
  };

  return <>
    <aside ref={asideRef} aria-label={roleLabels[role] + " navigation"} className={"pm-role-sidebar fixed left-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col lg:flex " + (collapsed ? "is-collapsed" : "is-expanded")}>
      <div className="pm-sidebar-windowbar"><span className="pm-window-dot pm-window-red"/><span className="pm-window-dot pm-window-amber"/><span className="pm-window-dot pm-window-green"/>
        <button type="button" className="pm-sidebar-toggle" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <svg className="pm-sidebar-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </div>
      <Link href={homeHref} aria-label="PocketMart home" className="pm-role-brand"><span className="pm-role-logo">P</span><span className="pm-sidebar-copy pm-role-brand-copy"><strong>PocketMart</strong><small>Scan. Select. Collect.</small></span></Link>
      <div className="pm-role-profile"><span className="pm-role-avatar">{initials || "PM"}</span><span className="pm-sidebar-copy pm-role-profile-copy"><strong>{displayName}</strong><small>{roleLabels[role]}</small></span></div>
      <span className="pm-role-divider"/>
      <nav aria-label={roleLabels[role] + " links"} className="pm-role-nav">
        {items.map((item) => item.disabled ? <button key={item.label} type="button" disabled aria-label={item.label + ", unavailable"} title={item.label + " is not available yet"} className="pm-role-link pm-role-link-disabled"><Icon name={item.icon}/><span className="pm-sidebar-copy pm-role-item-label">{item.label}</span></button> : <Link key={item.label} href={item.href} aria-label={item.label} title={collapsed ? item.label : undefined} aria-current={isActive(item.href) ? "page" : undefined} className={"pm-role-link " + (isActive(item.href) ? "pm-role-link-active" : "")}><Icon name={item.icon}/><span className="pm-sidebar-copy pm-role-item-label">{item.label}</span><span className="pm-role-tooltip">{item.label}</span></Link>)}
      </nav>
      {role === "customer" && <div className="pm-role-session-status" title="Shopping session status"><span className={"pm-role-session-dot is-" + customerSessionState}/><span className="pm-sidebar-copy">Shopping session: <strong>{customerSessionState === "active" ? "Active" : customerSessionState === "inactive" ? "Not active" : customerSessionState === "checking" ? "Checking" : "Unavailable"}</strong></span></div>}
      <div className="pm-sidebar-spacer"/>
      {showLogout && <button type="button" onClick={() => void handleLogout()} disabled={signingOut} aria-label="Log out" title={collapsed ? "Log out" : undefined} className="pm-role-link pm-role-logout"><Icon name="logout"/><span className="pm-sidebar-copy pm-role-item-label">{signingOut ? "Signing out…" : "Log out"}</span><span className="pm-role-tooltip">Log out</span></button>}
      <span className="pm-sidebar-footnote pm-sidebar-copy">POCKETMART · IN-STORE</span>
    </aside>
    <nav aria-label={roleLabels[role] + " mobile navigation"} className="pm-role-mobile-nav lg:hidden">
      {items.filter((item) => !item.disabled).map((item) => <Link key={item.label} href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className={"pm-role-mobile-link " + (isActive(item.href) ? "pm-role-mobile-active" : "")}><Icon name={item.icon} size={18}/><span>{item.label}</span></Link>)}
    </nav>
  </>;
}
