// The installer: one file to double-click. It unpacks the game, adds icons to the Desktop and Start menu, and starts it.
// The same code, built without the game inside, is the uninstaller. Saved games live elsewhere and are never touched.
using System; using System.Diagnostics; using System.Drawing; using System.IO; using System.IO.Compression; using System.Linq; using System.Reflection; using System.Runtime.InteropServices; using System.Threading; using System.Windows.Forms; using Microsoft.Win32;
[assembly: AssemblyTitle("Tiny Isles")] [assembly: AssemblyProduct("Tiny Isles")] [assembly: AssemblyDescription("Tiny Isles")] [assembly: AssemblyVersion("VERSION")] [assembly: AssemblyFileVersion("VERSION")]
static class Setup {
  const string Name = "Tiny Isles", Key = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\TinyIsles";
  static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Name), Exe = Path.Combine(Home, Name + ".exe");
  static readonly string[] Links = { Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Environment.GetFolderPath(Environment.SpecialFolder.Programs) };
  static bool quiet;
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  static DialogResult Say(string text, MessageBoxButtons b, MessageBoxIcon i) { if (quiet) { Console.Error.WriteLine(text); return DialogResult.Cancel; } return MessageBox.Show(text, Name, b, i); }

  [STAThread] static int Main(string[] args) {
    SetProcessDPIAware(); Application.EnableVisualStyles(); quiet = args.Contains("/quiet");
    try {
      if (Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains("game.zip")) return Install();
      return Remove(args);
    } catch (Exception e) { Say("Something went wrong, sorry:\n\n" + e.Message, MessageBoxButtons.OK, MessageBoxIcon.Error); return 1; }
  }

  // Only ever replaces or deletes a folder that really holds this game.
  static bool Ours(string dir) { return File.Exists(Path.Combine(dir, @"resources\app\main.cjs")) && File.Exists(Path.Combine(dir, Name + ".exe")); }
  // Windows refuses to delete anything marked read-only, so the marks come off first.
  static void Wipe(string dir) { foreach (var e in new DirectoryInfo(dir).EnumerateFileSystemInfos("*", SearchOption.AllDirectories)) e.Attributes = FileAttributes.Normal; new DirectoryInfo(dir).Attributes = FileAttributes.Normal; Directory.Delete(dir, true); }
  static bool Running() { return Process.GetProcessesByName(Name).Any(p => { try { return string.Equals(p.MainModule.FileName, Exe, StringComparison.OrdinalIgnoreCase); } catch { return false; } }); }
  static bool WaitForClose() { while (Running()) if (Say("Tiny Isles is open. Close it, then press Retry.", MessageBoxButtons.RetryCancel, MessageBoxIcon.Information) != DialogResult.Retry) return false; return true; }

  static int Install() {
    if (Directory.Exists(Home) && Directory.EnumerateFileSystemEntries(Home).Any() && !Ours(Home)) throw new Exception(Home + " has something else in it, so nothing was changed.");
    if (!WaitForClose()) return 2; Exception bad = null;
    var bar = new ProgressBar { Dock = DockStyle.Bottom, Height = 26, Maximum = 1000 }; var words = new Label { Text = "Getting the islands ready...", Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Font = new Font("Consolas", 13, FontStyle.Bold), ForeColor = Color.FromArgb(242, 198, 90) };
    var f = new Form { Text = Name, ClientSize = new Size(440, 150), FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, ControlBox = false, StartPosition = FormStartPosition.CenterScreen, BackColor = Color.FromArgb(29, 42, 53), Padding = new Padding(20), Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) }; f.Controls.Add(words); f.Controls.Add(bar);
    Action<double> show = v => { if (!quiet) f.BeginInvoke((Action)(() => bar.Value = Math.Min(1000, (int)(v * 1000)))); };
    Action work = () => { try { Unpack(show); } catch (Exception e) { bad = e; } };
    if (quiet) work(); else { f.Shown += (s, e) => new Thread(() => { work(); f.BeginInvoke((Action)f.Close); }) { IsBackground = true }.Start(); Application.Run(f); }
    if (bad != null) throw bad; if (!quiet) Process.Start(new ProcessStartInfo(Exe) { WorkingDirectory = Home }); return 0;
  }

  static void Unpack(Action<double> show) {
    string fresh = Home + ".new", old = Home + ".old"; if (Directory.Exists(fresh)) Wipe(fresh); Directory.CreateDirectory(fresh);
    using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("game.zip")) using (var z = new ZipArchive(s)) {
      double total = z.Entries.Sum(e => (double)e.Length), done = 0;
      foreach (var e in z.Entries) { var to = Path.Combine(fresh, e.FullName.Replace('/', '\\')); if (e.Name == "") { Directory.CreateDirectory(to); continue; } Directory.CreateDirectory(Path.GetDirectoryName(to)); using (var i = e.Open()) using (var o = File.Create(to)) { var b = new byte[1 << 20]; int n; while ((n = i.Read(b, 0, b.Length)) > 0) { o.Write(b, 0, n); done += n; show(done / total); } } }
    }
    // The old copy is only thrown away once the new one is in place.
    if (Directory.Exists(old)) Wipe(old); if (Directory.Exists(Home)) Directory.Move(Home, old);
    try { Directory.Move(fresh, Home); } catch { if (Directory.Exists(old)) Directory.Move(old, Home); throw; }
    try { if (Directory.Exists(old)) Wipe(old); } catch { }
    foreach (var d in Links) Shortcut(Path.Combine(d, Name + ".lnk"));
    using (var k = Registry.CurrentUser.CreateSubKey(Key)) { k.SetValue("DisplayName", Name); k.SetValue("DisplayVersion", Application.ProductVersion); k.SetValue("DisplayIcon", Exe); k.SetValue("InstallLocation", Home); k.SetValue("UninstallString", "\"" + Path.Combine(Home, "Uninstall.exe") + "\""); k.SetValue("NoModify", 1); k.SetValue("NoRepair", 1); k.SetValue("EstimatedSize", (int)(new DirectoryInfo(Home).EnumerateFiles("*", SearchOption.AllDirectories).Sum(x => x.Length) / 1024)); }
  }
  static void Shortcut(string file) { var t = Type.GetTypeFromProgID("WScript.Shell"); dynamic shell = Activator.CreateInstance(t), l = shell.CreateShortcut(file); l.TargetPath = Exe; l.WorkingDirectory = Home; l.Description = Name; l.Save(); }

  // Windows will not delete a program that is running, so the uninstaller works from a copy in the temporary folder.
  static int Remove(string[] args) {
    if (!args.Contains("/go")) {
      if (!quiet && Say("Remove Tiny Isles from this computer?\n\nYour saved game is kept.", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return 2;
      var copy = Path.Combine(Path.GetTempPath(), "TinyIslesUninstall.exe"); File.Copy(Application.ExecutablePath, copy, true); Process.Start(new ProcessStartInfo(copy, "/go" + (quiet ? " /quiet" : "")) { WorkingDirectory = Path.GetTempPath(), UseShellExecute = false }); return 0;
    }
    if (!WaitForClose()) return 2; Thread.Sleep(1200); if (Ours(Home)) Wipe(Home);
    foreach (var d in Links) File.Delete(Path.Combine(d, Name + ".lnk")); Registry.CurrentUser.DeleteSubKeyTree(Key, false);
    Say("Tiny Isles has been removed.", MessageBoxButtons.OK, MessageBoxIcon.Information); return 0;
  }
}
