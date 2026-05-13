using System.Diagnostics;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Win32;

namespace DBI.DataRelay.Tray;

internal static class Program
{
    private const string MutexName = "DBI.DataRelay.Tray.Mutex";

    [STAThread]
    private static void Main()
    {
        using var mutex = new Mutex(initiallyOwned: true, MutexName, out var createdNew);
        if (!createdNew)
        {
            MessageBox.Show(
                "DBI DataRelay is already running in the notification area.",
                "DBI DataRelay",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
            return;
        }

        ApplicationConfiguration.Initialize();
        Application.Run(new DataRelayTrayContext());
    }
}

internal sealed class DataRelayTrayContext : ApplicationContext
{
    private static readonly Uri BaseUri = new("http://localhost:5179");
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string RunValueName = "DBI DataRelay";

    private readonly NotifyIcon _notifyIcon;
    private readonly ToolStripMenuItem _statusItem;
    private readonly ToolStripMenuItem _openWebItem;
    private readonly ToolStripMenuItem _startRuntimeItem;
    private readonly ToolStripMenuItem _stopRuntimeItem;
    private readonly ToolStripMenuItem _startWithWindowsItem;
    private readonly System.Windows.Forms.Timer _statusTimer;
    private readonly HttpClient _httpClient;

    private Process? _webHostProcess;
    private bool _refreshingStatus;
    private bool _serverOnline;
    private bool _runtimeRunning;

    public DataRelayTrayContext()
    {
        _httpClient = new HttpClient
        {
            BaseAddress = BaseUri,
            Timeout = TimeSpan.FromSeconds(3)
        };

        _statusItem = new ToolStripMenuItem("Starting DBI DataRelay...")
        {
            Enabled = false
        };
        _openWebItem = new ToolStripMenuItem("Open Web UI", null, async (_, _) => await OpenWebUiAsync());
        _startRuntimeItem = new ToolStripMenuItem("Start Runtime", null, async (_, _) => await StartRuntimeAsync());
        _stopRuntimeItem = new ToolStripMenuItem("Stop Runtime", null, async (_, _) => await StopRuntimeAsync());
        _startWithWindowsItem = new ToolStripMenuItem("Start with Windows", null, (_, _) => ToggleStartWithWindows())
        {
            CheckOnClick = false,
            Checked = IsStartWithWindowsEnabled()
        };

        var exitItem = new ToolStripMenuItem("Exit", null, async (_, _) => await ExitAsync());
        var menu = new ContextMenuStrip();
        menu.Items.Add(_statusItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(_openWebItem);
        menu.Items.Add(_startRuntimeItem);
        menu.Items.Add(_stopRuntimeItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(_startWithWindowsItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(exitItem);

        _notifyIcon = new NotifyIcon
        {
            Icon = SystemIcons.Application,
            Text = "DBI DataRelay",
            ContextMenuStrip = menu,
            Visible = true
        };
        _notifyIcon.DoubleClick += async (_, _) => await OpenWebUiAsync();

        _statusTimer = new System.Windows.Forms.Timer
        {
            Interval = 5000
        };
        _statusTimer.Tick += async (_, _) => await RefreshStatusAsync();
        _statusTimer.Start();

        _ = InitializeAsync();
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _statusTimer.Dispose();
            _notifyIcon.Visible = false;
            _notifyIcon.Dispose();
            _httpClient.Dispose();
            DisposeWebHostProcess();
        }

        base.Dispose(disposing);
    }

    private async Task InitializeAsync()
    {
        await EnsureWebHostAsync();
        await RefreshStatusAsync();
    }

    private async Task OpenWebUiAsync()
    {
        if (!await EnsureWebHostAsync())
            return;

        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = BaseUri.ToString(),
                UseShellExecute = true
            });
        }
        catch (Exception ex)
        {
            ShowError("Could not open the Web UI.", ex);
        }
    }

    private async Task StartRuntimeAsync()
    {
        if (!await EnsureWebHostAsync())
            return;

        try
        {
            using var response = await _httpClient.PostAsync("/api/runtime/start", null);
            response.EnsureSuccessStatusCode();
            await RefreshStatusAsync();
            ShowInfo("Runtime started.");
        }
        catch (Exception ex)
        {
            ShowError("Could not start the runtime.", ex);
        }
    }

    private async Task StopRuntimeAsync()
    {
        if (!await EnsureWebHostAsync())
            return;

        try
        {
            using var response = await _httpClient.PostAsync("/api/runtime/stop", null);
            response.EnsureSuccessStatusCode();
            await RefreshStatusAsync();
            ShowInfo("Runtime stopped.");
        }
        catch (Exception ex)
        {
            ShowError("Could not stop the runtime.", ex);
        }
    }

    private async Task<bool> EnsureWebHostAsync()
    {
        if (await ProbeWebHostAsync())
            return true;

        if (_webHostProcess is { HasExited: false })
            return await WaitForWebHostAsync();

        var executablePath = Path.Combine(AppContext.BaseDirectory, "DBI.DataRelay.exe");
        if (!File.Exists(executablePath))
        {
            SetOfflineStatus();
            ShowError($"Could not find {executablePath}.");
            return false;
        }

        try
        {
            _webHostProcess = Process.Start(new ProcessStartInfo
            {
                FileName = executablePath,
                WorkingDirectory = AppContext.BaseDirectory,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            });
        }
        catch (Exception ex)
        {
            SetOfflineStatus();
            ShowError("Could not launch DBI DataRelay.", ex);
            return false;
        }

        return await WaitForWebHostAsync();
    }

    private async Task<bool> WaitForWebHostAsync()
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(20));
        while (!timeout.IsCancellationRequested)
        {
            if (await ProbeWebHostAsync())
                return true;

            await Task.Delay(500, timeout.Token).ContinueWith(_ => { }, TaskScheduler.Default);
        }

        SetOfflineStatus();
        ShowError("DBI DataRelay did not become ready before the startup timeout.");
        return false;
    }

    private async Task<bool> ProbeWebHostAsync()
    {
        try
        {
            using var response = await _httpClient.GetAsync("/api/status");
            _serverOnline = response.IsSuccessStatusCode;
            return _serverOnline;
        }
        catch
        {
            _serverOnline = false;
            return false;
        }
    }

    private async Task RefreshStatusAsync()
    {
        if (_refreshingStatus)
            return;

        _refreshingStatus = true;
        try
        {
            RuntimeStatus? status = null;
            try
            {
                status = await _httpClient.GetFromJsonAsync<RuntimeStatus>("/api/status", JsonOptions);
            }
            catch
            {
                _serverOnline = false;
            }

            if (status is null)
            {
                SetOfflineStatus();
                return;
            }

            _serverOnline = true;
            _runtimeRunning = status.IsRunning;
            _statusItem.Text = _runtimeRunning
                ? $"Runtime running | Tags: {status.TotalTags}"
                : "Runtime stopped";
            _notifyIcon.Text = _runtimeRunning
                ? "DBI DataRelay - Runtime running"
                : "DBI DataRelay - Runtime stopped";
            ApplyMenuState();
        }
        finally
        {
            _refreshingStatus = false;
        }
    }

    private void SetOfflineStatus()
    {
        _serverOnline = false;
        _runtimeRunning = false;
        _statusItem.Text = "Web host offline";
        _notifyIcon.Text = "DBI DataRelay - Offline";
        ApplyMenuState();
    }

    private void ApplyMenuState()
    {
        _openWebItem.Enabled = true;
        _startRuntimeItem.Enabled = !_runtimeRunning;
        _stopRuntimeItem.Enabled = _serverOnline && _runtimeRunning;
        _startWithWindowsItem.Checked = IsStartWithWindowsEnabled();
    }

    private void ToggleStartWithWindows()
    {
        try
        {
            if (IsStartWithWindowsEnabled())
            {
                using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, writable: true);
                key?.DeleteValue(RunValueName, throwOnMissingValue: false);
                _startWithWindowsItem.Checked = false;
                ShowInfo("Start with Windows disabled.");
            }
            else
            {
                using var key = Registry.CurrentUser.CreateSubKey(RunKeyPath, writable: true);
                key.SetValue(RunValueName, Quote(Application.ExecutablePath));
                _startWithWindowsItem.Checked = true;
                ShowInfo("Start with Windows enabled.");
            }
        }
        catch (Exception ex)
        {
            ShowError("Could not update Windows startup settings.", ex);
        }
    }

    private static bool IsStartWithWindowsEnabled()
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath);
        var value = key?.GetValue(RunValueName) as string;
        return string.Equals(value, Quote(Application.ExecutablePath), StringComparison.OrdinalIgnoreCase);
    }

    private async Task ExitAsync()
    {
        _statusTimer.Stop();

        if (_serverOnline && _runtimeRunning)
        {
            try
            {
                using var response = await _httpClient.PostAsync("/api/runtime/stop", null);
                response.EnsureSuccessStatusCode();
            }
            catch
            {
                // Exit should still close the tray app even if the runtime stop endpoint is unavailable.
            }
        }

        DisposeWebHostProcess();
        ExitThread();
    }

    private void DisposeWebHostProcess()
    {
        if (_webHostProcess is null)
            return;

        try
        {
            if (!_webHostProcess.HasExited)
            {
                _webHostProcess.Kill(entireProcessTree: true);
                _webHostProcess.WaitForExit(3000);
            }
        }
        catch
        {
            // Process cleanup is best-effort during tray shutdown.
        }
        finally
        {
            _webHostProcess.Dispose();
            _webHostProcess = null;
        }
    }

    private void ShowInfo(string message)
    {
        _notifyIcon.BalloonTipTitle = "DBI DataRelay";
        _notifyIcon.BalloonTipText = message;
        _notifyIcon.BalloonTipIcon = ToolTipIcon.Info;
        _notifyIcon.ShowBalloonTip(3000);
    }

    private void ShowError(string message, Exception? exception = null)
    {
        _notifyIcon.BalloonTipTitle = "DBI DataRelay";
        _notifyIcon.BalloonTipText = exception is null ? message : $"{message} {exception.Message}";
        _notifyIcon.BalloonTipIcon = ToolTipIcon.Error;
        _notifyIcon.ShowBalloonTip(5000);
    }

    private static string Quote(string value) => $"\"{value}\"";

    private sealed record RuntimeStatus(
        bool IsRunning,
        int TotalTags,
        int ConnectedDevices,
        string ProjectFilePath);
}
