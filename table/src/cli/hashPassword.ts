/**
 * Prints the Argon2id hash of a password, for REVIEW_ACCOUNT_PASSWORD_HASH (or any account made by hand).
 * The password is read from stdin, so it never lands in shell history or the process list:
 *
 *   npm run hash-password --prefix table            (type it, hidden, then Enter)
 *   printf %s "$PASSWORD" | npm run -s hash-password --prefix table
 */
import { createInterface } from "node:readline";
import { hashPassword, MAX_PASSWORD_LENGTH } from "../passwordHash.js";

async function readPassword() {
  if (!process.stdin.isTTY) {
    let input = "";
    for await (const chunk of process.stdin) input += chunk;
    return input.replace(/\r?\n$/, "");
  }
  process.stderr.write("Password: ");
  const rl = createInterface({ input: process.stdin, terminal: true });
  // Typed characters are not echoed.
  (rl as unknown as { _writeToOutput: () => void })._writeToOutput = () => {};
  const line = await new Promise<string>((resolve) => rl.once("line", resolve));
  rl.close();
  process.stderr.write("\n");
  return line;
}

const password = await readPassword();
if (password.length < 12 || password.length > MAX_PASSWORD_LENGTH) {
  console.error(`Use a password of 12 to ${MAX_PASSWORD_LENGTH} characters.`);
  process.exit(1);
}
console.log(await hashPassword(password));
