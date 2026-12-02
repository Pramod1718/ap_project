"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";

type Product = {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  color: string;
  colorHex: string;
  kind: "speaker" | "case" | "strap";
};

const speaker: Product = {
  id: "capsule",
  name: "VEYND Capsule",
  subtitle: "Portable speaker",
  price: 249,
  color: "Ember",
  colorHex: "#b96545",
  kind: "speaker",
};

const accessories: Product[] = [
  { id: "case", name: "Carry Case", subtitle: "Protective soft-touch case", price: 39, color: "Stone", colorHex: "#c9c1b2", kind: "case" },
  { id: "strap", name: "Woven Strap", subtitle: "Everyday carry strap", price: 19, color: "Moss", colorHex: "#64765a", kind: "strap" },
];

const money = (amount: number) => "$" + amount.toFixed(2);

function ProductArt({ kind, color = "#b96545", small = false }: { kind: Product["kind"]; color?: string; small?: boolean }) {
  if (kind === "case") {
    return <div className={"pm-art pm-art-case" + (small ? " is-small" : "")}><span /></div>;
  }
  if (kind === "strap") {
    return <div className={"pm-art pm-art-strap" + (small ? " is-small" : "")}><span /></div>;
  }
  return <div className={"pm-art pm-art-speaker" + (small ? " is-small" : "")} style={{ "--speaker-color": color } as CSSProperties}><div className="pm-speaker-grille" /><div className="pm-speaker-mark">V</div><div className="pm-speaker-base" /></div>;
}

export default function StorefrontPage() {
  const [selectedColor, setSelectedColor] = useState("Ember");
  const [bag, setBag] = useState<{ product: Product; quantity: number }[]>([]);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLButtonElement>(null);

  const selectedHex = selectedColor === "Ember" ? "#b96545" : selectedColor === "Cloud" ? "#d7d4cb" : "#536b59";
  const itemCount = bag.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = bag.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const cartItems = useMemo(() => bag, [bag]);

  const openBag = () => {
    setDrawerMounted(true);
    setDrawerOpen(true);
  };

  const closeBag = () => {
    setDrawerOpen(false);
    setCheckoutOpen(false);
  };

  useLayoutEffect(() => {
    if (!drawerMounted) return;
    const drawer = drawerRef.current;
    const backdrop = backdropRef.current;
    if (!drawer || !backdrop) return;

    if (drawerOpen) {
      gsap.killTweensOf([drawer, backdrop]);
      gsap.set(backdrop, { display: "block" });
      gsap.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22, ease: "power1.out" });
      gsap.fromTo(drawer, { y: "100%" }, { y: "0%", duration: 0.42, ease: "power3.out" });
    } else {
      gsap.killTweensOf([drawer, backdrop]);
      gsap.to(backdrop, { autoAlpha: 0, duration: 0.24, ease: "power1.out" });
      gsap.to(drawer, { y: "100%", duration: 0.3, ease: "power2.in", onComplete: () => setDrawerMounted(false) });
    }
  }, [drawerOpen, drawerMounted]);

  const addItem = (product: Product) => {
    setBag((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (existing) return current.map((item) => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...current, { product, quantity: 1 }];
    });
    setCheckoutOpen(false);
    openBag();
  };

  const changeQuantity = (id: string, change: number) => {
    setBag((current) => current
      .map((item) => item.product.id === id ? { ...item, quantity: item.quantity + change } : item)
      .filter((item) => item.quantity > 0));
  };

  const addMainProduct = () => addItem({ ...speaker, color: selectedColor, colorHex: selectedHex });

  return (
    <main className="pm-storefront-shell">
      <section className="pm-storefront-phone" aria-label="Product storefront demo">
        <header className="pm-store-header">
          <a href="/customer/dashboard" className="pm-store-wordmark" aria-label="PocketMart home">P<span>OCKETMART</span></a>
          <button type="button" className="pm-store-bag-button" onClick={openBag} aria-label={"Open shopping bag, " + itemCount + " items"}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>
            {itemCount > 0 && <span className="pm-store-bag-count">{itemCount}</span>}
          </button>
        </header>

        <div className="pm-store-content">
          <div className="pm-store-eyebrow">SOUND, SIMPLIFIED</div>
          <div className="pm-store-hero-art"><ProductArt kind="speaker" color={selectedHex} /></div>
          <div className="pm-store-product-heading">
            <div><p className="pm-store-kicker">THE EVERYDAY SPEAKER</p><h1>VEYND Capsule</h1></div>
            <strong>{money(speaker.price)}</strong>
          </div>
          <p className="pm-store-description">Big, beautifully balanced sound in a compact form. Made to move with you, from slow mornings to long weekends.</p>

          <div className="pm-store-color-row">
            <div><span className="pm-store-label">Color</span><strong>{selectedColor}</strong></div>
            <div className="pm-store-swatches" role="group" aria-label="Choose speaker color">
              {[{ name: "Ember", hex: "#b96545" }, { name: "Cloud", hex: "#d7d4cb" }, { name: "Moss", hex: "#536b59" }].map((color) => (
                <button key={color.name} type="button" onClick={() => setSelectedColor(color.name)} aria-label={color.name} aria-pressed={selectedColor === color.name} className={"pm-store-swatch" + (selectedColor === color.name ? " is-selected" : "")} style={{ background: color.hex }} />
              ))}
            </div>
          </div>

          <div className="pm-store-specs"><span>24h battery</span><span>IP67 rated</span><span>360° sound</span></div>

          <section className="pm-store-set">
            <div className="pm-store-section-heading"><div><span className="pm-store-label">MAKE IT YOURS</span><h2>Complete the set</h2></div><span>2 essentials</span></div>
            <div className="pm-store-set-grid">
              {accessories.map((item) => <article className="pm-store-set-card" key={item.id}><div className="pm-store-set-art"><ProductArt kind={item.kind} small /></div><div className="pm-store-set-meta"><strong>{item.name}</strong><span>{money(item.price)}</span></div></article>)}
            </div>
          </section>
          <div className="pm-store-note"><span>✳</span><p>Thoughtful design. Everyday durability. Free shipping on every order.</p></div>
        </div>

        <div className="pm-store-sticky-cta"><button type="button" onClick={addMainProduct}>Add to bag <span>{money(speaker.price)}</span></button></div>
      </section>

      {drawerMounted && (
        <div className="pm-bag-layer">
          <button ref={backdropRef} type="button" className="pm-bag-backdrop" onClick={closeBag} aria-label="Close shopping bag" />
          <section ref={drawerRef} className="pm-bag-drawer" role="dialog" aria-modal="true" aria-labelledby="pm-bag-title">
            <div className="pm-bag-handle" />
            <header className="pm-bag-header">
              <div className="pm-bag-heading"><span className="pm-bag-check">✓</span><div><p>YOUR BAG · {itemCount} {itemCount === 1 ? "ITEM" : "ITEMS"}</p><h2 id="pm-bag-title">Added to bag</h2></div></div>
              <button type="button" className="pm-bag-close" onClick={closeBag} aria-label="Close bag">×</button>
            </header>

            <div className="pm-bag-scroll">
              {cartItems.length === 0 ? <div className="pm-bag-empty"><p>Your bag is waiting.</p><span>Add something you love to get started.</span></div> : (
                <div className="pm-bag-items">
                  {cartItems.map(({ product, quantity }) => <article className="pm-bag-item" key={product.id}>
                    <div className="pm-bag-thumb"><ProductArt kind={product.kind} color={product.colorHex} small /></div>
                    <div className="pm-bag-item-info"><strong>{product.name}</strong><span><i style={{ background: product.colorHex }} />{product.color}</span><b>{money(product.price)}</b>
                      <div className="pm-bag-stepper"><button type="button" onClick={() => changeQuantity(product.id, -1)} aria-label={"Decrease " + product.name + " quantity"}>−</button><span>{quantity}</span><button type="button" onClick={() => changeQuantity(product.id, 1)} aria-label={"Increase " + product.name + " quantity"}>+</button></div>
                    </div>
                  </article>)}
                </div>
              )}

              <div className="pm-bag-shipping"><span>✓</span><div><strong>Free shipping unlocked</strong><small>Your order ships on us.</small></div></div>

              <section className="pm-bag-upsells"><div className="pm-bag-upsell-title"><span>THE FINISHING TOUCHES</span><h3>Complete the set</h3></div>
                {accessories.map((item) => {
                  const inBag = bag.some((entry) => entry.product.id === item.id);
                  return <article className="pm-bag-upsell" key={item.id}><div className="pm-bag-upsell-thumb"><ProductArt kind={item.kind} small /></div><div className="pm-bag-upsell-info"><strong>{item.name}</strong><span>{money(item.price)}</span></div><button type="button" onClick={() => addItem(item)} aria-label={"Add " + item.name + " to bag"}>{inBag ? "+" : "+"}</button></article>;
                })}
              </section>
            </div>

            <footer className="pm-bag-footer">
              <div className="pm-bag-subtotal"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
              <p className="pm-bag-tax-note">Taxes included. Shipping calculated at checkout.</p>
              <button type="button" className="pm-bag-checkout" onClick={() => setCheckoutOpen(true)} disabled={bag.length === 0}>Checkout <span>↗</span></button>
              <button type="button" className="pm-bag-continue" onClick={closeBag}>Keep shopping</button>
            </footer>
            {checkoutOpen && <div className="pm-checkout-overlay"><section className="pm-checkout-card" role="alertdialog" aria-modal="true" aria-labelledby="pm-checkout-title"><button type="button" onClick={() => setCheckoutOpen(false)} aria-label="Close checkout" className="pm-checkout-close">×</button><span className="pm-checkout-symbol">✓</span><p>ORDER SUMMARY</p><h3 id="pm-checkout-title">You’re all set.</h3><span className="pm-checkout-copy">This demo checkout is ready to go. Your sample bag total is</span><strong>{money(subtotal)}</strong><button type="button" onClick={() => { setCheckoutOpen(false); closeBag(); }} className="pm-bag-checkout">Done</button></section></div>}
          </section>
        </div>
      )}
    </main>
  );
}
