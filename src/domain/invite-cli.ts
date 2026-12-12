import { issueInvite } from "./beta-invite";

const email = process.argv[2]?.trim();
const key = process.env.TIDEGROVE_BETA_KEY;
if (!email || !key) throw new Error("Use npm run invite -- player@example.org with TIDEGROVE_BETA_KEY set.");
console.log(issueInvite(email, key, Date.now() + 7 * 86_400_000));
