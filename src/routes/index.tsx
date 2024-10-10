import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { TrophyIcon } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-w-screen flex min-h-[calc(100vh-102px)] flex-col items-center bg-gray-50 p-8 pt-20"
    >
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="w-full max-w-md rounded-lg bg-white p-8 shadow-md"
      >
        <motion.img
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          src="/logo.svg"
          alt="TurnierTT Logo"
          className="mx-auto mb-4"
        />
        <div className="space-y-4">
          <motion.div
            className="flex w-full items-center justify-center gap-4"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            <TrophyIcon className="h-12 w-12 text-yellow-400" />
            <h1 className="header-font text-3xl font-semibold text-gray-800">TurnierTT</h1>
          </motion.div>

          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            <Link
              to="/division/create"
              className="block w-full rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
            >
              Spielklasse erstellen
            </Link>
          </motion.div>
          <motion.div
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            <Link
              to="/division/list"
              className="block w-full rounded bg-gray-200 px-4 py-2 text-center font-semibold text-gray-800 transition-colors duration-200 hover:bg-gray-300"
            >
              Spielklasse öffnen
            </Link>
          </motion.div>
        </div>
      </motion.div>
    </motion.main>
  );
}
