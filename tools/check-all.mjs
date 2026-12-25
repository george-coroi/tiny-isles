// Runs every check on every island, side by side. Run with: node tools/check-all.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const file = fileURLToPath(new URL('./check.mjs', import.meta.url)),
  quiet = !process.argv.includes('-v');
let bad = 0;
await Promise.all(
  ['home', 'castle', 'ring', 'fire', 'pine', 'blossom'].map(
    (isle) =>
      new Promise((done) => {
        const p = spawn(process.execPath, [file], { env: { ...process.env, ISLE: isle } });
        let out = '';
        p.stdout.on('data', (d) => {
          out += d;
        });
        p.stderr.on('data', (d) => {
          out += d;
        });
        p.on('close', (code) => {
          if (code) bad++;
          console.log(
            out
              .split('\n')
              .filter((l) => !quiet || !/^ok|^ {6}|^trees|^$/.test(l))
              .join('\n'),
          );
          done();
        });
      }),
  ),
);
console.log(bad ? 'SOMETHING FAILED' : 'every island passed');
process.exitCode = bad ? 1 : 0;
