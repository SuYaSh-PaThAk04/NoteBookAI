import { Cursor } from "@cursor/sdk";

const status = await Cursor.auth.status();
if (status.status === "logged-in") {
  console.log("Cursor SDK already logged in.");
  process.exit(0);
}

console.log("Opening Cursor login in the browser...");
const result = await Cursor.auth.login({
  apiKeyName: "NoteBookAI",
  onLoginUrl: (url) => {
    console.log("LOGIN_URL", url);
  },
});

console.log("Cursor SDK login complete.", result.email || "");
