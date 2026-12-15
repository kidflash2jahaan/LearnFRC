import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  UNLOCK_TTL_SECONDS,
  isOwnerId,
  originMatchesHost,
  signUnlockToken,
  verifyUnlockToken,
} from "./owner-agent-token.ts";

const SECRET = "a".repeat(32) + "-test-secret-for-the-unlock-cookie";
const OWNER = "2f9d05c8-6ec2-4d12-b7d6-ebf8a3cc20fb";
const OTHER = "11111111-2222-3333-4444-555555555555";
const NOW = 1_800_000_000;

test("a fresh token verifies for its user", () => {
  const t = signUnlockToken(OWNER, SECRET, NOW);
  assert.ok(t);
  assert.match(t, /^\d+\.[A-Za-z0-9_-]{43}$/);
  assert.equal(verifyUnlockToken(t, OWNER, SECRET, NOW), true);
  assert.equal(verifyUnlockToken(t, OWNER, SECRET, NOW + UNLOCK_TTL_SECONDS - 1), true);
});

test("the token is <expiry>.<hmac of user.expiry>", () => {
  const t = signUnlockToken(OWNER, SECRET, NOW)!;
  const expiry = NOW + UNLOCK_TTL_SECONDS;
  const mac = createHmac("sha256", SECRET).update(`${OWNER}.${expiry}`).digest("base64url");
  assert.equal(t, `${expiry}.${mac}`);
  assert.equal(UNLOCK_TTL_SECONDS, 12 * 60 * 60);
});

test("it stops working at 12 hours", () => {
  const t = signUnlockToken(OWNER, SECRET, NOW)!;
  assert.equal(verifyUnlockToken(t, OWNER, SECRET, NOW + UNLOCK_TTL_SECONDS), false);
  assert.equal(verifyUnlockToken(t, OWNER, SECRET, NOW + UNLOCK_TTL_SECONDS + 3600), false);
});

test("an expiry further out than we ever issue is refused", () => {
  const expiry = NOW + UNLOCK_TTL_SECONDS * 10;
  const mac = createHmac("sha256", SECRET).update(`${OWNER}.${expiry}`).digest("base64url");
  assert.equal(verifyUnlockToken(`${expiry}.${mac}`, OWNER, SECRET, NOW), false);
});

test("another user, another secret or an edited token fails", () => {
  const t = signUnlockToken(OWNER, SECRET, NOW)!;
  assert.equal(verifyUnlockToken(t, OTHER, SECRET, NOW), false);
  assert.equal(verifyUnlockToken(t, OWNER, SECRET + "x", NOW), false);
  const [exp, mac] = t.split(".");
  assert.equal(verifyUnlockToken(`${Number(exp) + 60}.${mac}`, OWNER, SECRET, NOW), false);
  const flipped = (mac[0] === "A" ? "B" : "A") + mac.slice(1);
  assert.equal(verifyUnlockToken(`${exp}.${flipped}`, OWNER, SECRET, NOW), false);
});

test("junk never verifies", () => {
  for (const v of [null, undefined, "", ".", "abc", "123", "123.", ".abc", "1.2.3", "-5.abc", " 1.x"]) {
    assert.equal(verifyUnlockToken(v, OWNER, SECRET, NOW), false, JSON.stringify(v));
  }
});

test("a missing or short secret fails closed", () => {
  assert.equal(signUnlockToken(OWNER, undefined, NOW), null);
  assert.equal(signUnlockToken(OWNER, "short", NOW), null);
  assert.equal(signUnlockToken("", SECRET, NOW), null);
  const t = signUnlockToken(OWNER, SECRET, NOW)!;
  assert.equal(verifyUnlockToken(t, OWNER, undefined, NOW), false);
  assert.equal(verifyUnlockToken(t, OWNER, "", NOW), false);
});

test("only the configured owner id counts", () => {
  assert.equal(isOwnerId(OWNER, OWNER), true);
  assert.equal(isOwnerId(OWNER.toUpperCase(), ` ${OWNER} `), true);
  assert.equal(isOwnerId(OTHER, OWNER), false);
  assert.equal(isOwnerId(OWNER, undefined), false);
  assert.equal(isOwnerId(OWNER, ""), false);
  assert.equal(isOwnerId(null, OWNER), false);
});

test("the Origin has to name the host", () => {
  assert.equal(originMatchesHost("https://learnfrc.com", "learnfrc.com"), true);
  assert.equal(originMatchesHost("http://localhost:3000", "localhost:3000"), true);
  assert.equal(originMatchesHost("https://evil.example", "learnfrc.com"), false);
  assert.equal(originMatchesHost("https://learnfrc.com.evil.example", "learnfrc.com"), false);
  assert.equal(originMatchesHost("null", "learnfrc.com"), false);
  assert.equal(originMatchesHost(null, "learnfrc.com"), false);
  assert.equal(originMatchesHost("https://learnfrc.com", null), false);
  assert.equal(originMatchesHost("javascript:alert(1)", "learnfrc.com"), false);
});
