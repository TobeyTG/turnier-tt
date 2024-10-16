import { invokeWithErrorHandling } from "./invoke";

export default async function deleteAllData(): Promise<void> {
  return await invokeWithErrorHandling<void>("truncate_all_tables");
}
