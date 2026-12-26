using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace CartaDesktop;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        ApplicationConfiguration.Initialize();

        string? distDir = ResolveDistDirectory() ?? ExtractEmbeddedDist();
        if (distDir is null)
        {
            MessageBox.Show(
                "Не найдена папка сборки интерфейса (dist).",
                "Carta — Клуб карточных игр",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
            return;
        }

        using var server = new LocalStaticServer(distDir);
        server.Start();

        Application.Run(new CartaMainForm(server.BaseUrl, distDir));
    }

    private static string? ExtractEmbeddedDist()
    {
        try
        {
            using Stream? resStream = Assembly
                .GetExecutingAssembly()
                .GetManifestResourceStream("CartaDesktop.dist.zip");
            if (resStream is null) return null;

            using var ms = new MemoryStream();
            resStream.CopyTo(ms);
            byte[] zipBytes = ms.ToArray();
            string hashHex = Convert.ToHexString(SHA256.HashData(zipBytes))[..12].ToLowerInvariant();

            string cacheDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "CartaClub",
                $"bundle-{hashHex}"
            );

            if (!File.Exists(Path.Combine(cacheDir, "index.html")))
            {
                if (Directory.Exists(cacheDir))
                {
                    Directory.Delete(cacheDir, true);
                }
                Directory.CreateDirectory(cacheDir);
                ms.Position = 0;
                using var archive = new ZipArchive(ms, ZipArchiveMode.Read);
                archive.ExtractToDirectory(cacheDir, overwriteFiles: true);
            }

            return cacheDir;
        }
        catch
        {
            return null;
        }
    }

    private static string? ResolveDistDirectory()
    {
        var candidates = new List<string>();

        string? exePath = Environment.ProcessPath;
        if (!string.IsNullOrWhiteSpace(exePath))
        {
            string? exeDir = Path.GetDirectoryName(exePath);
            if (!string.IsNullOrWhiteSpace(exeDir))
            {
                candidates.Add(Path.Combine(exeDir, "dist"));
                candidates.Add(Path.GetFullPath(Path.Combine(exeDir, "..", "dist")));
                candidates.Add(Path.GetFullPath(Path.Combine(exeDir, "..", "..", "dist")));
                candidates.Add(Path.GetFullPath(Path.Combine(exeDir, "..", "..", "..", "dist")));
            }
        }

        string baseDir = AppContext.BaseDirectory;
        if (!string.IsNullOrWhiteSpace(baseDir))
        {
            candidates.Add(Path.Combine(baseDir, "dist"));
        }

        candidates.Add(Path.Combine(Directory.GetCurrentDirectory(), "dist"));

        foreach (string dir in candidates)
        {
            if (Directory.Exists(dir) && File.Exists(Path.Combine(dir, "index.html")))
            {
                return dir;
            }
        }

        return null;
    }
}

internal sealed class CartaMainForm : Form
{
    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

    private const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20;
    private const int DWMWA_CAPTION_COLOR = 35;
    private const int DWMWA_TEXT_COLOR = 36;

    private readonly string _serverUrl;
    private readonly string _distDir;
    private readonly WebView2 _webView;
    private bool _isFullscreen;
    private FormWindowState _prevWindowState;
    private FormBorderStyle _prevBorderStyle;
    private Rectangle _prevBounds;

    public CartaMainForm(string serverUrl, string distDir)
    {
        _serverUrl = serverUrl;
        _distDir = distDir;

        Text = "Carta — Клуб карточных игр";
        BackColor = Color.FromArgb(12, 24, 19); // #0C1813 Deep Pine
        ForeColor = Color.FromArgb(250, 246, 238);
        MinimumSize = new Size(960, 640);
        AutoScaleMode = AutoScaleMode.Dpi;

        Rectangle workArea = Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1440, 920);
        int targetW = (int)Math.Round(workArea.Width * 0.9);
        int targetH = (int)Math.Round(workArea.Height * 0.9);
        Size = new Size(Math.Max(1024, targetW), Math.Max(680, targetH));
        StartPosition = FormStartPosition.CenterScreen;
        // Open maximized so the card table fills the user's monitor natively
        WindowState = FormWindowState.Maximized;

        try
        {
            string? exePath = Environment.ProcessPath;
            if (!string.IsNullOrEmpty(exePath) && File.Exists(exePath))
            {
                Icon? extracted = Icon.ExtractAssociatedIcon(exePath);
                if (extracted is not null)
                {
                    Icon = extracted;
                }
            }
            string icoCandidate = Path.Combine(Path.GetDirectoryName(_distDir) ?? "", "Carta.ico");
            if (Icon is null && File.Exists(icoCandidate))
            {
                Icon = new Icon(icoCandidate);
            }
        }
        catch
        {
            // Ignore icon extraction errors
        }

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(255, 12, 24, 19),
        };
        Controls.Add(_webView);

        KeyPreview = true;
        KeyDown += (_, e) =>
        {
            if (e.KeyCode == Keys.F11)
            {
                ToggleFullscreen();
                e.Handled = true;
            }
        };

        Load += async (_, _) => await InitializeWebViewAsync();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        ApplyDarkTitleBar();
    }

    private void ApplyDarkTitleBar()
    {
        try
        {
            int dark = 1;
            _ = DwmSetWindowAttribute(Handle, DWMWA_USE_IMMERSIVE_DARK_MODE, ref dark, sizeof(int));

            // COLORREF is 0x00BBGGRR -> #0C1813 = R:0x0C, G:0x18, B:0x13 -> 0x0013180C
            int captionColor = 0x0013180C;
            _ = DwmSetWindowAttribute(Handle, DWMWA_CAPTION_COLOR, ref captionColor, sizeof(int));

            // Warm Ivory #FAF6EE -> R:0xFA, G:0xF6, B:0xEE -> 0x00EEF6FA
            int textColor = 0x00EEF6FA;
            _ = DwmSetWindowAttribute(Handle, DWMWA_TEXT_COLOR, ref textColor, sizeof(int));
        }
        catch
        {
            // Older Windows builds without DWM caption color support safely ignore this
        }
    }

    private void ToggleFullscreen()
    {
        if (!_isFullscreen)
        {
            _prevWindowState = WindowState;
            _prevBorderStyle = FormBorderStyle;
            _prevBounds = Bounds;

            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = Screen.FromControl(this).Bounds;
            _isFullscreen = true;
        }
        else
        {
            FormBorderStyle = _prevBorderStyle;
            WindowState = _prevWindowState;
            if (WindowState == FormWindowState.Normal)
            {
                Bounds = _prevBounds;
            }
            _isFullscreen = false;
        }
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            string userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "CartaClub",
                "WebView2"
            );
            Directory.CreateDirectory(userDataDir);

            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            await _webView.EnsureCoreWebView2Async(env);

            var settings = _webView.CoreWebView2.Settings;
            settings.AreDefaultContextMenusEnabled = false;
            settings.AreDevToolsEnabled = false;
            settings.IsStatusBarEnabled = false;
            settings.IsZoomControlEnabled = true;

            _webView.CoreWebView2.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
            };

            _webView.KeyDown += (_, e) =>
            {
                if (e.KeyCode == Keys.F11)
                {
                    ToggleFullscreen();
                    e.Handled = true;
                }
            };

            // Keep the same storage origin across restarts. The loopback server is only for Edge fallback.
            _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "carta.example", _distDir, CoreWebView2HostResourceAccessKind.Deny);
            _webView.Source = new Uri("https://carta.example/index.html");
        }
        catch
        {
            // Fallback to Edge App Window if WebView2 runtime is missing
            LaunchEdgeAppFallback();
        }
    }

    private void LaunchEdgeAppFallback()
    {
        try
        {
            Hide();
            var psi = new ProcessStartInfo
            {
                FileName = "msedge.exe",
                Arguments = $"--app={_serverUrl} --window-size=1440,920",
                UseShellExecute = true,
            };
            Process? proc = Process.Start(psi);
            if (proc is not null)
            {
                proc.EnableRaisingEvents = true;
                proc.Exited += (_, _) => BeginInvoke(Close);
            }
            else
            {
                Process.Start(new ProcessStartInfo(_serverUrl) { UseShellExecute = true });
            }
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Не удалось открыть окно приложения: {ex.Message}",
                "Carta — Клуб карточных игр",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
            Close();
        }
    }
}

internal sealed class LocalStaticServer : IDisposable
{
    private readonly string _rootDir;
    private readonly TcpListener _listener;
    private readonly CancellationTokenSource _cts = new();

    public string BaseUrl { get; private set; } = "";

    public LocalStaticServer(string rootDir)
    {
        _rootDir = Path.GetFullPath(rootDir);
        _listener = new TcpListener(IPAddress.Loopback, 0);
    }

    public void Start()
    {
        _listener.Start();
        int port = ((IPEndPoint)_listener.LocalEndpoint).Port;
        BaseUrl = $"http://127.0.0.1:{port}/";
        _ = Task.Run(() => AcceptLoopAsync(_cts.Token));
    }

    private async Task AcceptLoopAsync(CancellationToken token)
    {
        while (!token.IsCancellationRequested)
        {
            try
            {
                TcpClient client = await _listener.AcceptTcpClientAsync(token);
                _ = Task.Run(() => HandleClientAsync(client), token);
            }
            catch
            {
                if (token.IsCancellationRequested) break;
            }
        }
    }

    private async Task HandleClientAsync(TcpClient client)
    {
        using (client)
        await using (NetworkStream stream = client.GetStream())
        {
            try
            {
                using var reader = new StreamReader(stream, Encoding.UTF8, false, 4096, leaveOpen: true);
                string? requestLine = await reader.ReadLineAsync();
                if (string.IsNullOrEmpty(requestLine)) return;

                // Drain remaining headers
                while (true)
                {
                    string? header = await reader.ReadLineAsync();
                    if (string.IsNullOrEmpty(header)) break;
                }

                string[] parts = requestLine.Split(' ');
                if (parts.Length < 2) return;

                string rawPath = Uri.UnescapeDataString(parts[1].Split('?')[0]);
                if (rawPath == "/" || string.IsNullOrEmpty(rawPath))
                {
                    rawPath = "/index.html";
                }

                string relative = rawPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                string fullPath = Path.GetFullPath(Path.Combine(_rootDir, relative));

                if (!fullPath.StartsWith(_rootDir, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
                {
                    byte[] notFound = Encoding.UTF8.GetBytes("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    await stream.WriteAsync(notFound);
                    return;
                }

                byte[] body = await File.ReadAllBytesAsync(fullPath);
                string mime = GetMimeType(Path.GetExtension(fullPath));
                string headers =
                    $"HTTP/1.1 200 OK\r\n" +
                    $"Content-Type: {mime}\r\n" +
                    $"Content-Length: {body.Length}\r\n" +
                    $"Cache-Control: no-cache\r\n" +
                    $"Connection: close\r\n\r\n";

                byte[] headerBytes = Encoding.ASCII.GetBytes(headers);
                await stream.WriteAsync(headerBytes);
                await stream.WriteAsync(body);
            }
            catch
            {
                // Client disconnected
            }
        }
    }

    private static string GetMimeType(string ext) => ext.ToLowerInvariant() switch
    {
        ".html" => "text/html; charset=utf-8",
        ".js" or ".mjs" => "application/javascript; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".json" => "application/json; charset=utf-8",
        ".jpg" or ".jpeg" => "image/jpeg",
        ".png" => "image/png",
        ".webp" => "image/webp",
        ".svg" => "image/svg+xml",
        ".ico" => "image/x-icon",
        ".woff" => "font/woff",
        ".woff2" => "font/woff2",
        ".ttf" => "font/ttf",
        _ => "application/octet-stream",
    };

    public void Dispose()
    {
        _cts.Cancel();
        try { _listener.Stop(); } catch { }
        _cts.Dispose();
    }
}
