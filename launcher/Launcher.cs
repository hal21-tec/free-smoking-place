using System;
using System.Diagnostics;
using System.IO;
using System.Threading;

namespace FreeSmokingPlace
{
    /// <summary>
    /// Double-click launcher: starts Next.js dev server and opens the browser.
    /// </summary>
    internal static class Program
    {
        private const string Url = "http://localhost:3000";

        private static int Main()
        {
            Console.Title = "Free smoking place";
            Console.OutputEncoding = System.Text.Encoding.UTF8;

            string root = FindProjectRoot();
            if (root == null)
            {
                Console.WriteLine("ERROR: package.json が見つかりません。");
                Console.WriteLine("FreeSmokingPlace.exe をプロジェクトフォルダに置いてください。");
                Pause();
                return 1;
            }

            Directory.SetCurrentDirectory(root);
            Console.WriteLine("Free smoking place");
            Console.WriteLine("------------------");
            Console.WriteLine("フォルダ: " + root);
            Console.WriteLine();

            if (!CommandExists("npm"))
            {
                Console.WriteLine("ERROR: npm / Node.js が見つかりません。");
                Console.WriteLine("https://nodejs.org/ からインストールしてください。");
                Pause();
                return 1;
            }

            if (!Directory.Exists(Path.Combine(root, "node_modules")))
            {
                Console.WriteLine("依存関係をインストール中 (npm install)...");
                int installCode = RunNpm("install", root, waitForExit: true);
                if (installCode != 0)
                {
                    Console.WriteLine("ERROR: npm install に失敗しました。");
                    Pause();
                    return installCode;
                }
                Console.WriteLine();
            }

            string dbPath = Path.Combine(root, "prisma", "dev.db");
            if (!File.Exists(dbPath))
            {
                Console.WriteLine("DB を初期化中...");
                RunNpm("run db:reset", root, waitForExit: true);
                Console.WriteLine();
            }

            Console.WriteLine("開発サーバーを起動します...");
            Console.WriteLine("ブラウザ: " + Url);
            Console.WriteLine("停止: このウィンドウで Ctrl+C");
            Console.WriteLine();

            Process server = StartNpm("run dev", root);
            Thread.Sleep(2500);
            TryOpenBrowser(Url);

            try
            {
                server.WaitForExit();
                return server.ExitCode;
            }
            catch (Exception ex)
            {
                Console.WriteLine("ERROR: " + ex.Message);
                Pause();
                return 1;
            }
        }

        private static string FindProjectRoot()
        {
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            for (int i = 0; i < 6; i++)
            {
                if (File.Exists(Path.Combine(dir, "package.json")))
                    return dir;
                DirectoryInfo parent = Directory.GetParent(dir);
                if (parent == null)
                    break;
                dir = parent.FullName;
            }
            return null;
        }

        private static bool CommandExists(string name)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo
                {
                    FileName = "where.exe",
                    Arguments = name,
                    UseShellExecute = false,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    CreateNoWindow = true,
                };
                using (Process p = Process.Start(psi))
                {
                    p.WaitForExit(5000);
                    return p.ExitCode == 0;
                }
            }
            catch
            {
                return false;
            }
        }

        private static ProcessStartInfo NpmStartInfo(string args, string workDir)
        {
            // Use cmd so npm.cmd resolves correctly on Windows
            return new ProcessStartInfo
            {
                FileName = "cmd.exe",
                Arguments = "/c npm " + args,
                WorkingDirectory = workDir,
                UseShellExecute = false,
            };
        }

        private static int RunNpm(string args, string workDir, bool waitForExit)
        {
            using (Process p = Process.Start(NpmStartInfo(args, workDir)))
            {
                if (p == null)
                    return 1;
                if (waitForExit)
                {
                    p.WaitForExit();
                    return p.ExitCode;
                }
                return 0;
            }
        }

        private static Process StartNpm(string args, string workDir)
        {
            ProcessStartInfo psi = NpmStartInfo(args, workDir);
            // Keep window attached to this console
            psi.UseShellExecute = false;
            return Process.Start(psi);
        }

        private static void TryOpenBrowser(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = url,
                    UseShellExecute = true,
                });
            }
            catch
            {
                Console.WriteLine("ブラウザを開けませんでした。手動で " + url + " を開いてください。");
            }
        }

        private static void Pause()
        {
            Console.WriteLine();
            Console.WriteLine("Enter キーで閉じます...");
            try { Console.ReadLine(); } catch { }
        }
    }
}
