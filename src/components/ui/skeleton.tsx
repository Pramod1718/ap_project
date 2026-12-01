import type { ReactNode } from "react";

type SkeletonProps = {
  className: string;
};

function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-[#E8E5DA] ${className}`}
    />
  );
}

function SkeletonStatus({
  label,
  children,
}: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <main
      role="status"
      aria-label={label}
      aria-busy="true"
      className="min-h-screen bg-[#F7F5EE] px-4 py-6 sm:px-7 sm:py-10"
    >
      <div className="mx-auto max-w-6xl">{children}</div>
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
      <Skeleton className="h-10 w-64" />
      <Skeleton className="mt-4 h-5 w-80 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </SkeletonStatus>
  );
}

export function CartSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading cart"
      aria-busy="true"
      className="space-y-4"
    >
      <Skeleton className="h-8 w-40" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-28 rounded-2xl" />
      ))}
      <Skeleton className="h-14 w-full rounded-full" />
    </div>
  );
}

export function TableSkeleton({
  label = "Loading products",
}: {
  label?: string;
}) {
  return (
    <SkeletonStatus label={label}>
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-6 h-16 rounded-2xl" />
      <div className="mt-4 overflow-hidden rounded-2xl bg-white p-4">
        <Skeleton className="h-10 rounded-lg" />
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="mt-3 h-14 rounded-lg" />
        ))}
      </div>
    </SkeletonStatus>
  );
}
