// Builds the Windows app from the game files, and a zip to give to friends. Run with: node tools/make-app.mjs [folder for the app] [folder for the zip]
// The app engine is Electron, borrowed from orbit-desktop so there is nothing to download.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), engine = process.env.ELECTRON_DIST || path.join(root, '../orbit-desktop/node_modules/electron/dist');
const out = process.argv[2] || path.join(process.env.LOCALAPPDATA, 'Programs', 'Tiny Isles'), zipTo = process.argv[3], mark = path.join(out, 'resources/app/main.cjs');
if (!fs.existsSync(path.join(engine, 'electron.exe'))) throw new Error('No app engine at ' + engine);
if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(mark)) throw new Error(out + ' has something else in it, so I left it alone.');
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(engine, out, { recursive: true, filter: f => !/[\\/]locales[\\/](?!en-(GB|US)\.pak)/.test(f) && !f.endsWith('default_app.asar') });
const exe = path.join(out, 'Tiny Isles.exe'), app = path.join(out, 'resources/app'); fs.renameSync(path.join(out, 'electron.exe'), exe); fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
fs.cpSync(path.join(root, 'app'), app, { recursive: true }); for (const f of ['index.html', 'src', 'sounds', 'vendor']) fs.cpSync(path.join(root, f), path.join(app, 'game', f), { recursive: true });
// Its own icon, written into the exe by Windows itself.
const ps = `$ErrorActionPreference='Stop'; Add-Type -TypeDefinition @'
using System; using System.IO; using System.Runtime.InteropServices;
public static class Ico { [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr BeginUpdateResource(string f,bool d); [DllImport("kernel32",SetLastError=true)] static extern bool UpdateResource(IntPtr h,IntPtr t,IntPtr n,ushort l,byte[] b,int s); [DllImport("kernel32",SetLastError=true)] static extern bool EndUpdateResource(IntPtr h,bool d);
public static void Set(string exe,string ico){ var d=File.ReadAllBytes(ico); int n=BitConverter.ToUInt16(d,4); var h=BeginUpdateResource(exe,false); if(h==IntPtr.Zero) throw new Exception("begin "+Marshal.GetLastWin32Error()); var g=new byte[6+14*n]; Array.Copy(d,g,6);
for(int i=0;i<n;i++){ int e=6+16*i,s=BitConverter.ToInt32(d,e+8),o=BitConverter.ToInt32(d,e+12); var b=new byte[s]; Array.Copy(d,o,b,0,s); if(!UpdateResource(h,(IntPtr)3,(IntPtr)(i+1),1033,b,s)) throw new Exception("icon"); Array.Copy(d,e,g,6+14*i,12); g[6+14*i+12]=(byte)(i+1); }
if(!UpdateResource(h,(IntPtr)14,(IntPtr)1,1033,g,g.Length)) throw new Exception("group"); if(!EndUpdateResource(h,false)) throw new Exception("end "+Marshal.GetLastWin32Error()); } }
'@
[Ico]::Set($env:EXE,$env:ICO)`;
const run = (cmd, env) => { const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8', env: { ...process.env, ...env } }); if (r.status) throw new Error(r.stderr || r.stdout); return r.stdout; };
run(ps, { EXE: exe, ICO: path.join(root, 'app/icon.ico') });
console.log('App: ' + exe);
if (zipTo) { const zip = path.join(zipTo, 'Tiny-Isles.zip'), note = path.join(out, 'READ ME.txt'); fs.writeFileSync(note, 'TINY ISLES\r\n\r\n1. Right-click the zip and choose Extract All. The game will not run from inside the zip.\r\n2. Open the new folder and double-click "Tiny Isles".\r\n3. Windows may say it protected your PC, because the game is home-made and not signed. If you trust who sent it, choose More info, then Run anyway.\r\n\r\nNeeds 64-bit Windows 10 or 11. F11 is full screen. H shows the controls. Your game saves itself on your own computer.\r\n'); fs.rmSync(zip, { force: true });
  const r = spawnSync(path.join(process.env.SystemRoot, 'System32/tar.exe'), ['-a', '-c', '-f', zip, '-C', path.dirname(out), path.basename(out)], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); console.log(`Zip: ${zip} (${Math.round(fs.statSync(zip).size / 1e6)} MB)`); }
