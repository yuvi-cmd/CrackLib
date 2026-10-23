#!/usr/bin/env node
import process from "node:process";

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index !== -1 ? process.argv[index + 1] : undefined;
}

const base = String(arg("url") || process.env.ARC_BASE_URL || "").replace(/\/+$/, "");
const token = arg("token") || process.env.PROFESSOR_SETUP_TOKEN || "";
const username = arg("username") || process.env.PROFESSOR_USERNAME || "";
const password = arg("password") || process.env.PROFESSOR_PASSWORD || "";

if (!base || !token || !username || !password) {
  console.error(`Missing configuration.

Required:
  ARC_BASE_URL          e.g. https://arc.example.workers.dev
  PROFESSOR_SETUP_TOKEN the Worker secret PROFESSOR_SETUP_TOKEN
  PROFESSOR_USERNAME    desired professor username
  PROFESSOR_PASSWORD    desired professor password

Example:
  ARC_BASE_URL=https://arc.example.workers.dev \\
  PROFESSOR_SETUP_TOKEN=... \\
  PROFESSOR_USERNAME=professor \\
  PROFESSOR_PASSWORD='StrongPass123' \\
  npm run setup:professor`);
  process.exit(1);
}

let response;
try {
  response = await fetch(`${base}/api/setup/professor`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-setup-token": token,
    },
    body: JSON.stringify({ username, password }),
  });
} catch (error) {
  console.error(`Could not reach ${base}: ${error.message}`);
  process.exit(1);
}

const contentType = response.headers.get("content-type") || "";
const data = contentType.includes("application/json") ? await response.json() : null;

if (!response.ok) {
  console.error(`Setup failed (${response.status}): ${data?.message || "unknown error"}`);
  if (data?.error === "SETUP_CLOSED") {
    console.error("A professor account already exists. Sign in with those credentials instead.");
  }
  if (data?.error === "INVALID_SETUP_TOKEN") {
    console.error("The setup token does not match the Worker secret.");
  }
  process.exit(1);
}

console.log(`Professor account created: ${data.user.username} (id ${data.user.id})`);
console.log("Store the password safely. It is not shown again by this script.");
console.log("Rotate or remove PROFESSOR_SETUP_TOKEN after setup if you do not need it again.");
