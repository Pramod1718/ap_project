export default function Loading() {
  return (
    <main
      className="pm-public-page"
      aria-busy="true"
      aria-label="Loading PocketMart"
    >
      <div className="pm-public-content">
        <p role="status">Loading your PocketMart page…</p>
      </div>
    </main>
  );
}
