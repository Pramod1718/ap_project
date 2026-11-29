export default function AdminDashboardLoading() {
  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-6 md:pl-[302px] sm:px-7">
      <div
        role="status"
        aria-label="Loading admin dashboard"
        className="mx-auto max-w-[1600px] animate-pulse"
      >
        <div className="h-10 w-64 rounded-xl bg-[#E9E7DE]" />
        <div className="mt-8 h-8 w-56 rounded-lg bg-[#E9E7DE]" />
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-32 rounded-2xl bg-white shadow-sm" />
          ))}
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <div className="h-72 rounded-2xl bg-white shadow-sm" />
          <div className="h-72 rounded-2xl bg-white shadow-sm" />
        </div>
      </div>
    </main>
  );
}
