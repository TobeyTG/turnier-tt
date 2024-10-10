import { IconSettings } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";

export default function Header() {
  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative z-40 flex w-full items-center justify-between bg-gray-50 p-4 shadow-md backdrop:p-4"
    >
      <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="flex items-center space-x-2">
        <Link to="/">
          <motion.img src="/logo.svg" alt="TurnierTT Logo" />
        </Link>
      </motion.div>

      <motion.div whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }} className="text-gray-700">
        <IconSettings className="h-8 w-8 transition-colors duration-200 hover:cursor-pointer hover:text-gray-900" />
      </motion.div>
    </motion.header>
  );
}
