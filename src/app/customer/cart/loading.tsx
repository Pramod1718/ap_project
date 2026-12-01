import { CartSkeleton } from "@/components/ui/skeleton";

export default function CustomerCartLoading() {
  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 sm:px-7 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <CartSkeleton />
      </div>
    </main>
  );
}
