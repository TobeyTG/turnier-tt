import { afterEach, expect, test } from "bun:test";
import { isAdmin, isSyncClient } from "../src/auth";

const basic = (user: string, pass: string) => `Basic ${btoa(`${user}:${pass}`)}`;

afterEach(() => {
  delete process.env.LIVE_SYNC_TOKEN;
  delete process.env.INTERN_AUTH_USER;
  delete process.env.INTERN_AUTH_PASS;
});

test("sync needs the configured bearer token", () => {
  expect(isSyncClient("Bearer anything")).toBe(false);
  process.env.LIVE_SYNC_TOKEN = "geheim";
  expect(isSyncClient(null)).toBe(false);
  expect(isSyncClient("Bearer falsch")).toBe(false);
  expect(isSyncClient("geheim")).toBe(false);
  expect(isSyncClient("Bearer geheim")).toBe(true);
});

test("admin needs both configured credentials", () => {
  expect(isAdmin(basic("admin", "password"))).toBe(false);
  process.env.INTERN_AUTH_USER = "admin";
  expect(isAdmin(basic("admin", ""))).toBe(false);
  process.env.INTERN_AUTH_PASS = "s3cret";
  expect(isAdmin(basic("admin", "wrong"))).toBe(false);
  expect(isAdmin(basic("admin", "s3cret"))).toBe(true);
});
