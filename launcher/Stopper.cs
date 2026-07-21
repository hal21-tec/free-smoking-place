using System;
using System.Diagnostics;
using System.IO;

namespace FreeSmokingPlace
{
    internal static class StopProgram
    {
        private static int Main()
        {
            Console.Title = "Free smoking place - STOP";
            Console.OutputEncoding = System.Text.Encoding.UTF8;
            Console.WriteLine("Free smoking place - STOP demo");
            Console.WriteLine("------------------------------");

            string root = FindProjectRoot();
            if (root == null)
            {
                Console.WriteLine("ERROR: project folder not found.");
                Pause();
                return 1;
            }

            string script = Path.Combine(root, "scripts", "stop-demo.ps1");
            if (!File.Exists(script))
            {
                Console.WriteLine("ERROR: missing " + script);
                Pause();
                return 1;
            }

            ProcessStartInfo psi = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + script + "\"",
                WorkingDirectory = root,
                UseShellExecute = false,
            };

            using (Process p = Process.Start(psi))
            {
                if (p == null)
                {
                    Console.WriteLine("ERROR: could not start stopper.");
                    Pause();
                    return 1;
                }
                p.WaitForExit();
                Console.WriteLine();
                Pause();
                return p.ExitCode;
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

        private static void Pause()
        {
            Console.WriteLine("Press Enter to close...");
            try { Console.ReadLine(); } catch { }
        }
    }
}
