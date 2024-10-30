"use client";
import { deleteAllData } from "@/backend/server";
import { useState } from "react";

export default function Admin() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [inputUsername, setInputUsername] = useState("");
  const [inputPassword, setInputPassword] = useState("");

  const USERNAME = "admin";
  const PASSWORD = "password123";

  const handleLogin = () => {
    if (inputUsername === USERNAME && inputPassword === PASSWORD) {
      setIsAuthenticated(true);
    } else {
      alert("Invalid credentials");
    }
  };

  if (!isAuthenticated) {
    return (
      <div>
        <h2>Login Required</h2>
        <input
          type="text"
          placeholder="Username"
          value={inputUsername}
          onChange={(e) => setInputUsername(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password"
          value={inputPassword}
          onChange={(e) => setInputPassword(e.target.value)}
        />
        <button onClick={handleLogin}>Login</button>
      </div>
    );
  }
  if (!isAuthenticated) {
    return (
      <div>
        <h2>Login Required</h2>
        <input
          type="text"
          placeholder="Username"
          value={inputUsername}
          onChange={(e) => setInputUsername(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password"
          value={inputPassword}
          onChange={(e) => setInputPassword(e.target.value)}
        />
        <button onClick={handleLogin}>Login</button>
      </div>
    );
  }

  return (
    <div>
      <h1>Division</h1>
      <button
        onClick={async () => {
          await deleteAllData();
        }}
      >Deltete all Data</button>
    </div>
  );
}
