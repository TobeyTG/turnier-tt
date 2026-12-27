export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { deleteOldSubscriptions } = await import("@/backend/push");
  const clean = () =>
    deleteOldSubscriptions().catch((error) => console.error("Error deleting old subscriptions:", error));
  setInterval(clean, 60 * 60_000);
  void clean();
}
