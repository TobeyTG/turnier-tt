"use client";
import { deleteAllData } from "@/backend/server";

export default function Admin() {
  return (
    <div>
      <h1>Division</h1>
      <button
        onClick={async () => {
          await deleteAllData();
        }}
      >
        Deltete all Data
      </button>
    </div>
  );
}
