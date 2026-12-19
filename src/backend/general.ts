import { commands } from "@/bindings";

export default async function deleteAllData(): Promise<void> {
  await commands.truncateAllTables();
}
