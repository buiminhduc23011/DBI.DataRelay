using DBI.Runtime;

namespace DBI.DataRelay.Services;

public sealed class DataRelayCoordinator : IHostedService
{
    private readonly ProjectFileStore _projectStore;
    private readonly ProjectRuntime _runtime;
    private readonly DataTransferDefinitionManager _transferDefinitions;
    private readonly IConfiguration _configuration;
    private readonly ILogger<DataRelayCoordinator> _logger;

    public DataRelayCoordinator(
        ProjectFileStore projectStore,
        ProjectRuntime runtime,
        DataTransferDefinitionManager transferDefinitions,
        IConfiguration configuration,
        ILogger<DataRelayCoordinator> logger)
    {
        _projectStore = projectStore;
        _runtime = runtime;
        _transferDefinitions = transferDefinitions;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task StartAsync(CancellationToken cancellationToken)
    {
        LoadProject();

        if (_configuration.GetValue("Runtime:AutoStart", false))
            await StartRuntimeAsync(cancellationToken);
    }

    public async Task StopAsync(CancellationToken cancellationToken)
    {
        await StopRuntimeAsync(cancellationToken);
    }

    public bool LoadProject(string? filePath = null)
    {
        var loaded = _projectStore.LoadFromFile(filePath);
        if (loaded)
        {
            _transferDefinitions.Load(_projectStore.Project);
            _logger.LogInformation("Project loaded from {Path}", filePath ?? _projectStore.DefaultFilePath);
        }
        else
        {
            _transferDefinitions.Load(_projectStore.Project);
            _logger.LogInformation("No project file found at {Path}; using empty project", filePath ?? _projectStore.DefaultFilePath);
        }

        return loaded;
    }

    public string SaveProject(string? filePath = null)
    {
        var savedPath = _projectStore.SaveToFile(filePath);
        _transferDefinitions.Load(_projectStore.Project);
        return savedPath;
    }

    public async Task StartRuntimeAsync(CancellationToken cancellationToken = default)
    {
        _transferDefinitions.Load(_projectStore.Project);
        await _runtime.StartAsync(_projectStore.Project, cancellationToken: cancellationToken);
    }

    public async Task StopRuntimeAsync(CancellationToken cancellationToken = default)
    {
        await _runtime.StopAsync(cancellationToken);
    }
}
