"use client";
import { motion } from "framer-motion";
import Tournaments from "@/components/Tournaments";

export default function Intro() {
  return (
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex flex-col items-center bg-gray-50 p-8 pt-20 text-black"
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
          src="/logo-live.svg"
          alt="TurnierTT-Live Logo"
          className="mx-auto mb-4"
        />
        <div className="space-y-4">
          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          ></motion.div>
          <motion.div
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          ></motion.div>
        </div>
        <h1 className="text-1xl font-bold text-center mb-4">Laufende Spielklassen:</h1>
        <Tournaments />
      </motion.div>
    </motion.main>
  );
}
