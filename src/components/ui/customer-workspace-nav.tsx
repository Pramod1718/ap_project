"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { createClient } from "@/lib/supabase/client";

type CartRow = { id: string; quantity: number; status: string; products: { name: string; price: number; image_url: string | null } | { name: string; price: number; image_url: string | null }[] | null };
const links = [
  { label: "Dashboard", href: "/customer/dashboard", mark: "D" },
  { label: "Scan products", href: "/customer/scan", mark: "S" },
  { label: "My cart", href: "/customer/cart", mark: "C" },
  { label: "My orders", href: "/customer/dashboard#orders", mark: "O" },
  { label: "Profile", href: "/customer/dashboard#profile", mark: "P" },
];
const productOf = (row: CartRow) => Array.isArray(row.products) ? row.products[0] ?? null : row.products;
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

export default function CustomerWorkspaceNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [displayName, setDisplayName] = useState("Customer");
  const [cartRows, setCartRows] = useState<CartRow[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const cartRef = useRef<HTMLElement>(null);
  const menuBackdropRef = useRef<HTMLButtonElement>(null);
  const cartBackdropRef = useRef<HTMLButtonElement>(null);
  const itemCount = useMemo(() => cartRows.reduce((sum, row) => sum + row.quantity, 0), [cartRows]);
  const total = useMemo(() => cartRows.reduce((sum, row) => sum + Number(productOf(row)?.price ?? 0) * row.quantity, 0), [cartRows]);

  useEffect(() => {
    let active = true;
    void createClient().auth.getUser().then(({ data }) => {
      const metadata = data.user?.user_metadata;
      const name = metadata?.full_name || metadata?.name || metadata?.display_name;
      if (active && typeof name === "string" && name.trim()) setDisplayName(name.trim());
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!cartOpen) return;
    let active = true;
    async function loadCart() {
      setCartLoading(true); setCartError("");
      try {
        const supabase = createClient();
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || !auth.user) throw new Error("Please sign in to view your cart.");
        const { data: session, error: sessionError } = await supabase.from("shopping_sessions").select("id").eq("customer_id", auth.user.id).eq("status", "active").order("started_at", { ascending: false }).limit(1).maybeSingle();
        if (sessionError) throw sessionError;
        if (!session) { if (active) setCartRows([]); return; }
        const { data, error } = await supabase.from("shopping_cart_items").select("id, quantity, status, products(name, price, image_url)").eq("shopping_session_id", session.id).in("status", ["active", "submitted"]).order("created_at", { ascending: false });
        if (error) throw error;
        if (active) setCartRows((data ?? []) as unknown as CartRow[]);
      } catch (error) {
        if (active) setCartError(error instanceof Error ? error.message : "Could not load your cart.");
      } finally { if (active) setCartLoading(false); }
    }
    void loadCart();
    return () => { active = false; };
  }, [cartOpen]);

  useLayoutEffect(() => {
    const panel = menuRef.current, backdrop = menuBackdropRef.current;
    if (!panel || !backdrop) return;
    if (menuOpen) {
      gsap.to(backdrop, { autoAlpha: 1, duration: 0.24, pointerEvents: "auto" });
      gsap.to(panel, { x: 0, duration: 0.5, ease: "power4.out", overwrite: true });
      gsap.fromTo(".pm-workspace-nav-item", { x: -16, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.34, stagger: 0.05, delay: 0.12, ease: "power3.out" });
    } else {
      gsap.to(panel, { x: "-105%", duration: 0.38, ease: "power3.inOut", overwrite: true });
      gsap.to(backdrop, { autoAlpha: 0, duration: 0.25, delay: 0.08, pointerEvents: "none" });
    }
  }, [menuOpen]);

  useLayoutEffect(() => {
    const panel = cartRef.current, backdrop = cartBackdropRef.current;
    if (!panel || !backdrop) return;
    if (cartOpen) {
      gsap.to(backdrop, { autoAlpha: 1, duration: 0.24, pointerEvents: "auto" });
      gsap.to(panel, { x: 0, duration: 0.5, ease: "power4.out", overwrite: true });
      gsap.fromTo(".pm-workspace-cart-item", { x: 18, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.34, stagger: 0.05, delay: 0.12, ease: "power3.out" });
    } else {
      gsap.to(panel, { x: "105%", duration: 0.38, ease: "power3.inOut", overwrite: true });
      gsap.to(backdrop, { autoAlpha: 0, duration: 0.25, delay: 0.08, pointerEvents: "none" });
    }
  }, [cartOpen]);

  useEffect(() => {
    if (!menuOpen && !cartOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keydown = (event: KeyboardEvent) => { if (event.key === "Escape") { setMenuOpen(false); setCartOpen(false); } };
    window.addEventListener("keydown", keydown);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", keydown); };
  }, [menuOpen, cartOpen]);

  const logout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const { error } = await createClient().auth.signOut();
    if (error) { setSigningOut(false); window.alert("Could not sign out. Please try again."); return; }
    router.replace("/login"); router.refresh();
  };

  return <>
    <div className="pm-workspace-controls">
      {!menuOpen && <button type="button" className="pm-workspace-trigger" onClick={() => { setCartOpen(false); setMenuOpen(true); }} aria-label="Open navigation menu" aria-expanded={false}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>}
      <button type="button" className="pm-workspace-trigger pm-workspace-cart-trigger" onClick={() => { setMenuOpen(false); setCartOpen(true); }} aria-label={`Open cart, ${itemCount} items`} aria-expanded={cartOpen}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/></svg>
        {itemCount > 0 && <span className="pm-workspace-count">{itemCount > 99 ? "99+" : itemCount}</span>}
      </button>
    </div>
    <button ref={menuBackdropRef} type="button" className="pm-workspace-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close navigation" tabIndex={menuOpen ? 0 : -1}/>
    <aside ref={menuRef} className="pm-workspace-panel pm-workspace-menu" aria-label="Customer navigation" aria-hidden={!menuOpen} inert={!menuOpen}>
      <div className="pm-workspace-panel-head pm-workspace-menu-head">
        <button type="button" className="pm-workspace-trigger pm-workspace-menu-toggle" onClick={() => setMenuOpen(false)} aria-label="Close navigation" aria-expanded="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M5 5L19 19M19 5L5 19"/></svg>
        </button>
        <div className="pm-workspace-brand"><span className="pm-workspace-logo">P</span><span><strong>PocketMart</strong><small>Scan. Select. Collect.</small></span></div>
      </div>
      <div className="pm-workspace-user"><span className="pm-workspace-avatar">{displayName.slice(0,1).toUpperCase()}</span><span><strong>{displayName}</strong><small>Customer account</small></span></div>
      <p className="pm-workspace-section-label">YOUR STORE</p>
      <nav className="pm-workspace-links">{links.map((item) => {
        const active = pathname === item.href || (item.href !== "/customer/dashboard" && pathname.startsWith(item.href + "/"));
        return <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} aria-current={active ? "page" : undefined} className={"pm-workspace-nav-item" + (active ? " is-active" : "")}><span className="pm-workspace-link-mark">{item.mark}</span><span>{item.label}</span><span className="pm-workspace-link-arrow">›</span></Link>;
      })}</nav>
      <div className="pm-workspace-menu-bottom"><button type="button" className="pm-workspace-logout" onClick={() => void logout()} disabled={signingOut}>{signingOut ? "Signing out…" : "Log out"}</button><small>POCKETMART · IN-STORE</small></div>
    </aside>
    <button ref={cartBackdropRef} type="button" className="pm-workspace-backdrop" onClick={() => setCartOpen(false)} aria-label="Close cart" tabIndex={cartOpen ? 0 : -1}/>
    <aside ref={cartRef} className="pm-workspace-panel pm-workspace-cart" aria-label="Shopping cart" aria-hidden={!cartOpen} inert={!cartOpen}>
      <div className="pm-workspace-panel-head"><div><p className="pm-workspace-section-label">YOUR SELECTION</p><h2>Your cart <span>{itemCount}</span></h2></div><button type="button" className="pm-workspace-close" onClick={() => setCartOpen(false)} aria-label="Close cart">×</button></div>
      {cartLoading ? <div className="pm-workspace-cart-state">Loading your cart…</div> : cartError ? <div className="pm-workspace-cart-state is-error">{cartError}</div> : cartRows.length === 0 ? <div className="pm-workspace-cart-state"><strong>Your cart is empty</strong><span>Scan products in-store to add them here.</span><Link href="/customer/scan" onClick={() => setCartOpen(false)}>Scan products</Link></div> : <div className="pm-workspace-cart-list">{cartRows.map((row) => { const product = productOf(row); return <div key={row.id} className="pm-workspace-cart-item"><div className="pm-workspace-cart-thumb">{product?.image_url ? <img src={product.image_url} alt=""/> : <span>{product?.name?.slice(0,1) ?? "P"}</span>}</div><div className="pm-workspace-cart-info"><strong>{product?.name ?? "Product"}</strong><small>Qty {row.quantity} · {row.status === "submitted" ? "Requested for collection" : "In cart"}</small></div><b>{money(Number(product?.price ?? 0) * row.quantity)}</b></div>; })}</div>}
      <div className="pm-workspace-cart-footer"><div><span>Estimated total</span><strong>{money(total)}</strong></div><Link href="/customer/cart" onClick={() => setCartOpen(false)}>View full cart <span>→</span></Link><small>Final bill is generated after staff verification and checkout confirmation.</small></div>
    </aside>
  </>;
}
