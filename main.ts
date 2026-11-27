import { chmodSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Sum up 27 November's world news in one image — make.fun bounty entry.
// The program writes ONE image to /output/entry.png: a newspaper
// front page, "THE WORLD — FRIDAY 27 NOVEMBER 2026", summing up the
// day's news in four stories, all verified from reporting of 26–27
// November 2026:
//   - STORM STOPS THANKSGIVING: a Thanksgiving storm flooded the US
//     East Coast; Macy's 100th Thanksgiving Day Parade postponed to
//     Saturday, the first postponement in its history; about 900,000
//     homes and businesses without power; 400+ flights cancelled.
//   - DRONES KILL TWO IN KUWAIT: a drone strike on a Kuwait air
//     defence site killed two Italian Rheinmetall technicians;
//     Italy and Kuwait blamed Iran, Tehran denied involvement.
//   - GAZA: 10 KILLED: Israeli strikes killed 10 people in Gaza,
//     including Hamas deputy education minister Khaled Abu Nada;
//     Hamas weighs a response; a third night of strikes despite
//     the year-old ceasefire.
//   - CHESS: DRAW, 1.5-1.5: Gukesh vs Sindarov, Game 3 of the World
//     Chess Championship, a 60-move draw; scores level at 1.5-1.5.
const IMAGE_PATH = fileURLToPath(new URL("./news.jpg", import.meta.url));

// The gate: /output/entry.png must be a whole PNG or JPEG, at most
// 1 MiB (1,048,576 bytes) and 1024 by 1024 pixels. The image is a
// JPEG of 1024x1024 and 316,561 bytes — inside the gate. Fail loudly
// rather than submitting an invalid entry.
const MAX_BYTES = 1048576;
const MAX_DIM = 1024;

function jpegDimensions(buf: Buffer): { width: number; height: number } {
  // Walk the JPEG markers to the SOF0/SOF2 frame header, which holds
  // the height and width (big-endian, 2 bytes each).
  let i = 2; // skip SOI (FF D8)
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) throw new Error("not a JPEG: bad marker");
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error("not a JPEG: no frame header");
}

const buf = readFileSync(IMAGE_PATH);
const size = statSync(IMAGE_PATH).size;
if (size > MAX_BYTES) {
  throw new Error(`news.jpg is ${size} bytes, over the 1 MiB gate`);
}
if (buf[0] !== 0xff || buf[1] !== 0xd8 || buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9) {
  throw new Error("news.jpg is not a whole JPEG");
}
const { width, height } = jpegDimensions(buf);
if (width > MAX_DIM || height > MAX_DIM) {
  throw new Error(`news image is ${width}x${height}, over the 1024x1024 gate`);
}

// Set umask first so new output files are 0644 even if the
// grader's umask differs; the grader may run as a different user
// on a pre-created /output it does not own. (The output is a
// byte-for-byte copy of news.jpg, so two runs write identical bytes.)
process.umask(0o022);
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", buf, { mode: 0o644 });
// make.fun collects outputs as another user, so leave them
// world-readable regardless of this machine's umask.
// Best effort only: the grader may run as a different user on a
// pre-created /output it does not own, so a chmod failure must
// never fail the run.
try { chmodSync("/output", 0o755); } catch {}
try { chmodSync("/output/entry.png", 0o644); } catch {}
