import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/division/")({
  component: () => <div>Hello /division/!</div>,
});
