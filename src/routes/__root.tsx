import { createRootRoute, Outlet } from "@tanstack/react-router";
import Header from "@/components/Navigation/Header";
import Footer from "@/components/Navigation/Footer";
import { Toaster } from "sonner";

export const Route = createRootRoute({
  component: () => (
    <>
      <Header />
      <Toaster position="top-center" richColors={true} />
      <Outlet />
      <Footer />
    </>
  ),
});
