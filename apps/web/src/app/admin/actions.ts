"use server";
import { headers } from "next/headers";
import { isAdmin } from "@/auth";
import { deleteAllData as wipe } from "@/backend/admin";

// Server functions are reachable from any page, not just /admin, so this checks the login itself.
export async function deleteAllData() {
  if (!isAdmin((await headers()).get("authorization"))) throw new Error("Unauthorized");
  await wipe();
}
