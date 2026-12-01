import type { ReactNode } from "react";

type SkeletonProps = {
  className: string;
};

function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden="true" className={`pm-skeleton ${className}`} />;
}

function SkeletonStatus({
  label,
  children,
  className = "mx-auto max-w-6xl",
}: Readonly<{
  label: string;
  children: ReactNode;
  className?: string;
}>) {
  return (
    <main
      role="status"
      aria-label={label}
      aria-busy="true"
      className="min-h-screen bg-[#F7F5EE] px-4 py-6 sm:px-7 sm:py-10"
    >
      <div className={className}>{children}</div>
    </main>
  );
}

export function DashboardSkeleton({
  label = "Loading dashboard",
}: {
  label?: string;
}) {
  return (
    <SkeletonStatus label={label}>
      <Skeleton className="h-10 w-64 max-w-full" />
      <Skeleton className="mt-4 h-5 w-80 max-w-full" />
      <Skeleton className="mt-7 h-36 rounded-3xl sm:h-44" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-[#B6A58A]/30 bg-white/70 p-5"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-8 w-20" />
            <Skeleton className="mt-3 h-3 w-32 max-w-full" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
      <div className="mt-6">
        <ProfileSkeleton />
      </div>
    </SkeletonStatus>
  );
}

export function StaffDashboardSkeleton() {
  return (
    <SkeletonStatus label="Loading staff dashboard">
      <div className="flex items-center justify-between gap-5 rounded-2xl bg-[#173B2F] p-5">
        <div className="flex-1">
          <Skeleton className="pm-skeleton-dark h-4 w-32" />
          <Skeleton className="pm-skeleton-dark mt-4 h-8 w-64 max-w-full" />
          <Skeleton className="pm-skeleton-dark mt-3 h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="pm-skeleton-dark hidden h-10 w-32 rounded-full sm:block" />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="mt-7">
        <StaffTaskListSkeleton />
      </div>
    </SkeletonStatus>
  );
}

export function PublicPageSkeleton() {
  return (
    <SkeletonStatus label="Loading PocketMart page" className="mx-auto max-w-7xl">
      <div className="flex items-center justify-between rounded-2xl bg-[#173B2F] px-5 py-4">
        <Skeleton className="pm-skeleton-dark h-8 w-40" />
        <Skeleton className="pm-skeleton-dark h-9 w-28 rounded-full" />
      </div>
      <div className="mt-8 grid items-center gap-8 md:grid-cols-2">
        <div className="py-5">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-5 h-12 w-full max-w-lg" />
          <Skeleton className="mt-3 h-12 w-4/5 max-w-lg" />
          <Skeleton className="mt-6 h-5 w-full max-w-md" />
          <Skeleton className="mt-3 h-5 w-4/5 max-w-md" />
          <div className="mt-8 flex gap-3">
            <Skeleton className="h-12 w-36 rounded-full" />
            <Skeleton className="h-12 w-32 rounded-full" />
          </div>
        </div>
        <Skeleton className="aspect-[4/3] rounded-3xl" />
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="rounded-2xl bg-white/70 p-5">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="mt-4 h-5 w-2/3" />
            <Skeleton className="mt-3 h-4 w-full" />
          </div>
        ))}
      </div>
    </SkeletonStatus>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <SkeletonStatus
      label="Loading admin dashboard"
      className="mx-auto max-w-[1600px]"
    >
      <div className="flex items-center justify-between gap-5 rounded-2xl bg-[#173B2F] p-5">
        <div className="flex-1">
          <Skeleton className="pm-skeleton-dark h-4 w-36" />
          <Skeleton className="pm-skeleton-dark mt-4 h-8 w-64 max-w-full" />
          <Skeleton className="pm-skeleton-dark mt-3 h-4 w-44" />
        </div>
        <Skeleton className="pm-skeleton-dark h-12 w-12 rounded-full" />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(270px,.8fr)]">
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </SkeletonStatus>
  );
}

export function CartSkeleton() {
  return (
    <div role="status" aria-label="Loading cart" aria-busy="true">
      <Skeleton className="h-8 w-40" />
      <div className="mt-5 space-y-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 rounded-2xl border border-[#B6A58A]/30 bg-white p-4"
          >
            <Skeleton className="h-16 w-16 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="mt-3 h-3 w-1/3" />
            </div>
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-5 h-14 w-full rounded-full" />
    </div>
  );
}

export function CartItemsSkeleton() {
  return (
    <div role="status" aria-label="Loading cart items" aria-busy="true" className="mt-5 space-y-3">
      {Array.from({ length: 2 }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-4 rounded-2xl border border-[#B6A58A]/30 bg-white p-4"
        >
          <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-3 h-3 w-1/3" />
          </div>
          <Skeleton className="h-8 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function CartTotalsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading cart total"
      aria-busy="true"
      className="flex items-center justify-between gap-4"
    >
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-5 w-24" />
    </div>
  );
}

export function CartSummarySkeleton() {
  return (
    <div role="status" aria-label="Loading cart summary" aria-busy="true">
      <div className="flex items-center justify-between gap-4 border-b border-[#B6A58A]/30 pb-3">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="mt-4 space-y-3">
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="mt-2 h-3 w-1/3" />
            </div>
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductGridSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading products"
      aria-busy="true"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-[#B6A58A]/30 bg-white p-4"
        >
          <Skeleton className="aspect-[4/3] rounded-xl" />
          <Skeleton className="mt-4 h-4 w-3/4" />
          <Skeleton className="mt-3 h-3 w-1/2" />
          <Skeleton className="mt-5 h-9 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading product details"
      aria-busy="true"
      className="mt-7 rounded-2xl border border-[#B6A58A]/40 bg-white p-5"
    >
      <Skeleton className="mx-auto aspect-square max-h-48 w-full max-w-48 rounded-xl" />
      <Skeleton className="mt-5 h-7 w-3/4" />
      <Skeleton className="mt-3 h-4 w-1/2" />
      <Skeleton className="mt-5 h-7 w-28" />
      <Skeleton className="mt-5 h-12 w-full rounded-full" />
    </div>
  );
}

export function StaffTaskListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading collection tasks"
      aria-busy="true"
      className="space-y-4"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-[#B6A58A]/35 bg-white p-5"
        >
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-5 w-40 max-w-[60%]" />
            <Skeleton className="h-7 w-24 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-4 w-3/4" />
          <Skeleton className="mt-3 h-4 w-1/2" />
          <div className="mt-5 flex gap-3">
            <Skeleton className="h-10 w-28 rounded-full" />
            <Skeleton className="h-10 w-28 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OrderTrackingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading collection tracking"
      aria-busy="true"
      className="space-y-4"
    >
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-2 w-full rounded-full" />
      {Array.from({ length: 2 }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-4 rounded-xl border border-[#B6A58A]/30 bg-white/70 p-4"
        >
          <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
          <div className="flex-1">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-3 h-3 w-1/3" />
          </div>
          <Skeleton className="h-7 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function NotificationListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading notifications"
      aria-busy="true"
      className="space-y-3"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 py-2">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="mt-2 h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading profile"
      aria-busy="true"
      className="rounded-2xl border border-[#B6A58A]/30 bg-white p-5"
    >
      <div className="flex items-center gap-4">
        <Skeleton className="h-14 w-14 rounded-full" />
        <div className="flex-1">
          <Skeleton className="h-5 w-40 max-w-full" />
          <Skeleton className="mt-3 h-3 w-56 max-w-full" />
        </div>
      </div>
      <Skeleton className="mt-5 h-12 w-full rounded-xl" />
    </div>
  );
}

export function NavigationSkeleton() {
  return (
    <aside
      role="status"
      aria-label="Loading navigation"
      aria-busy="true"
      className="hidden w-[4.75rem] flex-col items-center gap-3 rounded-3xl bg-[#173B2F] p-3 lg:flex"
    >
      <Skeleton className="h-12 w-12 rounded-2xl" />
      <Skeleton className="h-px w-9" />
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-12 w-12 rounded-2xl" />
      ))}
    </aside>
  );
}

export function ScannerSkeleton({
  label = "Loading scanner",
  variant = "customer",
}: {
  label?: string;
  variant?: "customer" | "staff";
}) {
  return (
    <SkeletonStatus label={label} className="mx-auto max-w-3xl">
      <Skeleton className="mx-auto h-4 w-28" />
      <Skeleton className="mx-auto mt-4 h-9 w-64 max-w-full" />
      <Skeleton className="mx-auto mt-3 h-4 w-80 max-w-full" />
      <Skeleton className="mt-7 aspect-[16/9] w-full rounded-2xl" />
      <Skeleton className="mt-5 h-12 w-full rounded-full" />
      <div className="mt-7 rounded-2xl border border-[#B6A58A]/30 bg-white p-5">
        {variant === "staff" ? (
          <>
            <Skeleton className="h-6 w-40" />
            <div className="mt-5">
              <StaffTaskListSkeleton />
            </div>
          </>
        ) : (
          <>
            <Skeleton className="h-6 w-40" />
            <ProductCardSkeleton />
            <CartItemsSkeleton />
          </>
        )}
      </div>
    </SkeletonStatus>
  );
}

export function AuthPageSkeleton() {
  return (
    <SkeletonStatus     label="Loading account page" className="mx-auto w-full max-w-6xl">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-40 rounded-full" />
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
      <div className="mx-auto mt-12 max-w-5xl">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="mt-4 h-10 w-80 max-w-full" />
        <div className="mt-8 grid overflow-hidden rounded-3xl border border-[#B6A58A]/30 bg-white shadow-sm md:grid-cols-2">
          <div className="hidden min-h-[30rem] bg-[#173B2F] p-8 md:block">
            <Skeleton className="pm-skeleton-dark h-12 w-40" />
            <Skeleton className="pm-skeleton-dark mt-24 h-8 w-3/4" />
            <Skeleton className="pm-skeleton-dark mt-4 h-5 w-full" />
            <Skeleton className="pm-skeleton-dark mt-3 h-5 w-4/5" />
          </div>
          <div className="p-6 sm:p-10">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="mt-8 h-7 w-48" />
            <Skeleton className="mt-3 h-4 w-64 max-w-full" />
            <Skeleton className="mt-8 h-12 w-full rounded-xl" />
            <Skeleton className="mt-5 h-12 w-full rounded-xl" />
            <Skeleton className="mt-7 h-12 w-full rounded-full" />
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}

export function TableSkeleton({
  label = "Loading products",
}: {
  label?: string;
}) {
  return (
    <SkeletonStatus label={label} className="mx-auto max-w-[1500px]">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-6 h-16 rounded-2xl" />
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#B6A58A]/30 bg-white p-4">
        <Skeleton className="h-10 rounded-lg" />
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="mt-3 h-14 rounded-lg" />
        ))}
      </div>
    </SkeletonStatus>
  );
}
