import { commands } from "@/bindings";

export async function createWindow(url: string, label: string, title: string) {
  await commands.createWindow(url, label, title);
}
