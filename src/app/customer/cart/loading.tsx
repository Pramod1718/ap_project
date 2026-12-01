import { CartSkeleton } from "@/components/ui/skeleton";

export default function CustomerCartLoading() {
  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 sm:px-7 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="pm-skeleton h-5 w-36 rounded-lg" />
          <div className="pm-skeleton h-10 w-32 rounded-full" />
        </div>
        <CartSkeleton />
      </div>
    </main>
  );
}
