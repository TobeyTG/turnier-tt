import { invokeWithErrorHandling } from "./invoke";

export async function createWindow(url: string, label: string, title: string) {
  await invokeWithErrorHandling("create_window", { url, label, title });
}
