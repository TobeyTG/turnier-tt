import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import SettingsSheet from "../Settings.tsx/SettingsSheet";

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
          <motion.img src="/logo.svg" alt="TurnierTT Logo" className="w-52" />
        </Link>
      </motion.div>
      <SettingsSheet />
    </motion.header>
  );
}
