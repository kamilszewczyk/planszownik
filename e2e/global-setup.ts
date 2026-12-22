import { execSync } from "node:child_process";

/** Fresh sample data for every run (local database only, enforced by the script). */
export default function globalSetup() {
  execSync("npm run dev:setup", { stdio: "inherit" });
}
