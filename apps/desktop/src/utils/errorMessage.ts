/** Tauri's refusal of a call the window's capabilities don't allow, e.g. "event.listen not allowed on window …". */
const PERMISSION_DENIED = /^([\w:.-]+) not allowed on window "([^"]+)"/;

export function errorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : String(error);
  const denied = PERMISSION_DENIED.exec(message);
  if (!denied) return message;
  console.error(message);
  return `Dieses Fenster („${denied[2]}“) darf „${denied[1]}“ nicht ausführen. Das ist ein Fehler in Turnier-TT – bitte melden.`;
}
