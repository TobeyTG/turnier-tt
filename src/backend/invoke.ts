import { invoke, InvokeArgs } from "@tauri-apps/api/core";

export async function invokeWithErrorHandling<T>(command: string, args: InvokeArgs = {}): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    console.error(`Error invoking ${command}:`, error);
    throw error;
  }
}
