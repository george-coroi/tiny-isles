// Builds the Windows app and packs it into one installer to give to friends. Run with: node tools/make-app.mjs [folder for the installer]
// The app engine is Electron, borrowed from orbit-desktop, and the installer is built with the C# compiler inside Windows, so there is nothing to download.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  engine = process.env.ELECTRON_DIST || path.join(root, '../orbit-desktop/node_modules/electron/dist'),
  to = path.resolve(process.argv[2] || '.'),
  win = process.env.SystemRoot;
if (!fs.existsSync(path.join(engine, 'electron.exe'))) throw new Error('No app engine at ' + engine);
const run = (cmd, args, env) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, ...env } });
  if (r.status) throw new Error((r.stderr || '') + (r.stdout || '') + (r.error || ''));
};
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'isles-')),
  out = path.join(work, 'game'),
  exe = path.join(out, 'Tiny Isles.exe'),
  app = path.join(out, 'resources/app'),
  icon = path.join(root, 'app/icon.ico'),
  version = JSON.parse(fs.readFileSync(path.join(root, 'app/package.json'))).version + '.0';
try {
  fs.cpSync(engine, out, {
    recursive: true,
    filter: (f) => !/[\\/]locales[\\/](?!en-(GB|US)\.pak)/.test(f) && !f.endsWith('default_app.asar'),
  });
  fs.renameSync(path.join(out, 'electron.exe'), exe);
  fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
  fs.cpSync(path.join(root, 'app'), app, { recursive: true, filter: (f) => !f.endsWith('.cs') });
  for (const f of ['index.html', 'src', 'sounds', 'vendor']) fs.cpSync(path.join(root, f), path.join(app, 'game', f), { recursive: true });
  const code = path.join(work, 'Setup.cs');
  fs.writeFileSync(code, fs.readFileSync(path.join(root, 'app/Setup.cs'), 'utf8').replaceAll('VERSION', version));
  const build = (file, ...more) =>
    run(path.join(win, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'), [
      '/nologo',
      '/target:winexe',
      '/platform:anycpu',
      '/optimize',
      '/win32icon:' + icon,
      '/out:' + file,
      ...[
        'System.dll',
        'System.Core.dll',
        'System.Drawing.dll',
        'System.Windows.Forms.dll',
        'System.IO.Compression.dll',
        'Microsoft.CSharp.dll',
      ].map((r) => '/r:' + r),
      ...more,
      code,
    ]);
  build(path.join(out, 'Uninstall.exe'));
  // The game gets its own icon and name, written into the exe by Windows itself. The name is copied from the uninstaller.
  run(
    'powershell',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$ErrorActionPreference='Stop'; Add-Type -TypeDefinition @'
using System; using System.IO; using System.Runtime.InteropServices;
public static class Ico { const CharSet U=CharSet.Unicode; [DllImport("kernel32",CharSet=U,SetLastError=true)] static extern IntPtr BeginUpdateResource(string f,bool d); [DllImport("kernel32",SetLastError=true)] static extern bool UpdateResource(IntPtr h,IntPtr t,IntPtr n,ushort l,byte[] b,int s); [DllImport("kernel32",SetLastError=true)] static extern bool EndUpdateResource(IntPtr h,bool d);
[DllImport("kernel32",CharSet=U,SetLastError=true)] static extern IntPtr LoadLibraryEx(string f,IntPtr z,uint k); [DllImport("kernel32")] static extern IntPtr FindResource(IntPtr m,IntPtr n,IntPtr t); [DllImport("kernel32")] static extern IntPtr LoadResource(IntPtr m,IntPtr r); [DllImport("kernel32")] static extern int SizeofResource(IntPtr m,IntPtr r); [DllImport("kernel32")] static extern IntPtr LockResource(IntPtr r); [DllImport("kernel32")] static extern bool FreeLibrary(IntPtr m);
public static void Set(string exe,string ico,string from){ var m=LoadLibraryEx(from,IntPtr.Zero,2); var r=FindResource(m,(IntPtr)1,(IntPtr)16); if(r==IntPtr.Zero) throw new Exception("name"); var v=new byte[SizeofResource(m,r)]; Marshal.Copy(LockResource(LoadResource(m,r)),v,0,v.Length); FreeLibrary(m);
var d=File.ReadAllBytes(ico); int n=BitConverter.ToUInt16(d,4); var h=BeginUpdateResource(exe,false); if(h==IntPtr.Zero) throw new Exception("begin "+Marshal.GetLastWin32Error()); var g=new byte[6+14*n]; Array.Copy(d,g,6);
for(int i=0;i<n;i++){ int e=6+16*i,s=BitConverter.ToInt32(d,e+8),o=BitConverter.ToInt32(d,e+12); var b=new byte[s]; Array.Copy(d,o,b,0,s); if(!UpdateResource(h,(IntPtr)3,(IntPtr)(i+1),1033,b,s)) throw new Exception("icon"); Array.Copy(d,e,g,6+14*i,12); g[6+14*i+12]=(byte)(i+1); }
if(!UpdateResource(h,(IntPtr)14,(IntPtr)1,1033,g,g.Length)||!UpdateResource(h,(IntPtr)16,(IntPtr)1,1033,v,v.Length)) throw new Exception("group"); if(!EndUpdateResource(h,false)) throw new Exception("end "+Marshal.GetLastWin32Error()); } }
'@
[Ico]::Set($env:EXE,$env:ICO,$env:FROM)`,
    ],
    { EXE: exe, ICO: icon, FROM: path.join(out, 'Uninstall.exe') },
  );
  const zip = path.join(work, 'game.zip'),
    setup = path.join(to, 'Tiny-Isles-Setup.exe');
  run(path.join(win, 'System32/tar.exe'), ['-a', '-c', '-f', zip, '-C', out, ...fs.readdirSync(out)]);
  fs.mkdirSync(to, { recursive: true });
  build(setup, '/resource:' + zip + ',game.zip');
  console.log(`${setup} (${Math.round(fs.statSync(setup).size / 1e6)} MB, version ${version})`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
