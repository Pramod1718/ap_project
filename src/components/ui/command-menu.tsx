"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { useRouter } from "next/navigation";

const commands = [
  { label: "Home", detail: "PocketMart landing page", href: "/" },
  { label: "Customer dashboard", detail: "Your shopping session", href: "/customer/dashboard" },
  { label: "Scan products", detail: "Find a product by barcode", href: "/customer/scan" },
  { label: "Cart and checkout", detail: "Review requested products", href: "/customer/cart" },
  { label: "Staff dashboard", detail: "Manage collection tasks", href: "/staff/dashboard" },
  { label: "Staff scanner", detail: "Verify a collection", href: "/staff/scanner" },
  { label: "Admin dashboard", detail: "PocketMart operations", href: "/admin/dashboard" },
  { label: "Product management", detail: "Manage the product catalog", href: "/admin/products" },
  { label: "Customer sign in", detail: "Sign in to PocketMart", href: "/login" },
  { label: "Staff sign in", detail: "Staff account access", href: "/staff/login" },
  { label: "Admin sign in", detail: "Administrator access", href: "/admin/login" },
];

type TouchStart = { x: number; y: number };

export function CommandMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<TouchStart | null>(null);

  const filteredCommands = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return commands;
    return commands.filter((command) =>
      `${command.label} ${command.detail} ${command.href}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [query]);

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!open) {
          previousFocusRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
        }
        setQuery("");
        setActiveIndex(0);
        setOpen((current) => !current);
      } else if (event.key === "Escape" && open) {
        event.preventDefault();
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else {
      previousFocusRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  function navigateTo(href: string) {
    setOpen(false);
    router.push(href);
  }

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown" && filteredCommands.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % filteredCommands.length);
    } else if (event.key === "ArrowUp" && filteredCommands.length > 0) {
      event.preventDefault();
      setActiveIndex(
        (index) => (index - 1 + filteredCommands.length) % filteredCommands.length
      );
    } else if (event.key === "Enter" && filteredCommands[activeIndex]) {
      event.preventDefault();
      navigateTo(filteredCommands[activeIndex].href);
    } else if (event.key === "Tab") {
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'input:not([disabled]), button:not([disabled])'
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function handleTouchEnd(event: ReactTouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    const end = event.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !end) return;
    const verticalDistance = end.clientY - start.y;
    const horizontalDistance = Math.abs(end.clientX - start.x);
    if (verticalDistance > 80 && verticalDistance > horizontalDistance) {
      setOpen(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="pm-command-overlay pm-safe-area"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pm-command-title"
        className="pm-command-dialog"
        onKeyDown={handleDialogKeyDown}
        onTouchStart={(event) => {
          if (
            !(event.target instanceof Element) ||
            !event.target.closest("[data-swipe-handle]")
          ) {
            touchStartRef.current = null;
            return;
          }
          const touch = event.touches[0];
          if (touch) {
            touchStartRef.current = { x: touch.clientX, y: touch.clientY };
          }
        }}
        onTouchEnd={handleTouchEnd}
      >
        <div
          data-swipe-handle
          className="flex items-center justify-between gap-4"
        >
          <div>
            <h2 id="pm-command-title" className="text-lg font-semibold text-[#173B2F]">
              Go to
            </h2>
            <p className="mt-1 text-xs text-[#687368]">
              Search PocketMart pages and actions
            </p>
          </div>
          <button
            type="button"
            aria-label="Close command menu"
            aria-keyshortcuts="Escape"
            onClick={() => setOpen(false)}
            className="pm-command-close"
          >
            Esc
          </button>
        </div>

        <label className="sr-only" htmlFor="pm-command-search">
          Search commands
        </label>
        <input
          ref={inputRef}
          id="pm-command-search"
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          placeholder="Search pages..."
          className="pm-command-input"
          aria-controls="pm-command-results"
          aria-activedescendant={
            filteredCommands[activeIndex]
              ? `pm-command-option-${activeIndex}`
              : undefined
          }
        />

        <div
          id="pm-command-results"
          role="listbox"
          className="pm-command-results"
        >
          {filteredCommands.length ? (
            filteredCommands.map((command, index) => (
              <button
                type="button"
                role="option"
                aria-selected={activeIndex === index}
                aria-keyshortcuts="Enter"
                id={`pm-command-option-${index}`}
                key={command.href}
                className={`pm-command-option ${
                  activeIndex === index ? "pm-command-option-active" : ""
                }`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => navigateTo(command.href)}
              >
                <span>
                  <span className="block font-semibold">{command.label}</span>
                  <span className="mt-1 block text-xs text-[#687368]">
                    {command.detail}
                  </span>
                </span>
                <span aria-hidden="true" className="text-xs text-[#687368]">
                  Enter
                </span>
              </button>
            ))
          ) : (
            <p className="px-4 py-8 text-center text-sm text-[#687368]">
              No matching pages.
            </p>
          )}
        </div>

        <p className="pm-command-hints">
          <span>Ctrl K / Cmd K opens</span>
          <span>Up / Down navigates</span>
          <span>Enter selects</span>
          <span>Esc closes</span>
        </p>
      </div>
    </div>
  );
}
