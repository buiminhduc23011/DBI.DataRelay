using DBI.Core.Contracts;
using DBI.Core.Engine;
using DBI.Core.Models;
using DBI.Core.Services;
using DBI.DataRelay.Models;
using DBI.DataRelay.Services;
using DBI.Drivers;
using DBI.Runtime;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseWindowsService(options =>
{
    options.ServiceName = "DBI DataRelay";
});

builder.Services.AddSingleton(sp =>
{
    var configuredPath = sp.GetRequiredService<IConfiguration>()["Project:FilePath"];
    return new ProjectFileStore(string.IsNullOrWhiteSpace(configuredPath) ? null : configuredPath);
});

builder.Services.AddSingleton<TagEngine>();
builder.Services.AddOfficialDrivers();
builder.Services.AddSingleton<ISubscriptionTracker, AlwaysActiveSubscriptionTracker>();
builder.Services.AddSingleton<PollingScheduler>();
builder.Services.AddSingleton<ProjectRuntime>();
builder.Services.AddSingleton<ProjectTagPathIndex>();
builder.Services.AddSingleton<DataTransferEngine>(sp =>
{
    var tagEngine = sp.GetRequiredService<TagEngine>();
    var runtime = new Lazy<ProjectRuntime>(() => sp.GetRequiredService<ProjectRuntime>());
    return new DataTransferEngine(tagEngine, (tagId, value) => runtime.Value.WriteTagAsync(tagId, value));
});
builder.Services.AddSingleton<DataTransferDefinitionManager>();
builder.Services.AddSingleton<ProjectConfigurationService>();
builder.Services.AddSingleton<EventLogStore>();
builder.Services.AddSingleton<DataRelayCoordinator>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<DataRelayCoordinator>());

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

static IResult? EnsureConfigurationMutable(ProjectRuntime runtime)
{
    return runtime.GetStatus().IsRunning
        ? Results.Conflict(new { error = "Stop runtime before changing configuration." })
        : null;
}

static IResult HandleConfigurationError(Exception ex)
{
    return ex switch
    {
        KeyNotFoundException => Results.NotFound(new { error = ex.Message }),
        ArgumentException => Results.BadRequest(new { error = ex.Message }),
        InvalidOperationException => Results.BadRequest(new { error = ex.Message }),
        _ => Results.Problem(ex.Message),
    };
}

app.MapGet("/api/status", (
    ProjectRuntime runtime,
    ProjectConfigurationService projectConfig) =>
{
    var status = runtime.GetStatus();
    return Results.Ok(new RuntimeStatusDto(
        status.IsRunning,
        status.TotalTags,
        status.ConnectedDevices,
        projectConfig.DefaultFilePath));
});

app.MapGet("/api/project", (ProjectConfigurationService projectConfig) => Results.Ok(projectConfig.Project));

app.MapGet("/api/logs", (int? limit, EventLogStore eventLog) =>
    Results.Ok(eventLog.GetRecent(limit.GetValueOrDefault(200))));

app.MapDelete("/api/logs", (EventLogStore eventLog) =>
{
    eventLog.Clear();
    return Results.NoContent();
});

app.MapPut("/api/project", (
    UpdateProjectRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    try
    {
        var project = projectConfig.UpdateProject(request);
        eventLog.Info("Project", $"Project updated: {project.ProjectName}");
        return Results.Ok(project);
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapPost("/api/project/load", (
    ProjectConfigurationService projectConfig,
    DataRelayCoordinator coordinator,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    var loaded = coordinator.LoadProject();
    eventLog.Info("Project", loaded ? "Project loaded from disk" : "No project file found; using current project");
    return Results.Ok(new LoadProjectResponse(loaded, projectConfig.Project));
});

app.MapPost("/api/project/save", (ProjectConfigurationService projectConfig, EventLogStore eventLog) =>
{
    var path = projectConfig.SaveToFile();
    eventLog.Success("Project", $"Project saved to {path}");
    return Results.Ok(new SaveProjectResponse(path));
});

app.MapPost("/api/project/new", (ProjectConfigurationService projectConfig, ProjectRuntime runtime, EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    var project = projectConfig.ResetProject();
    eventLog.Info("Project", "New project created");
    return Results.Ok(project);
});

app.MapGet("/api/project/export", (ProjectConfigurationService projectConfig) =>
{
    var bytes = projectConfig.ExportProjectBytes();
    return Results.File(bytes, "application/json", ProjectFileStore.DefaultFileName);
});

app.MapPost("/api/project/import", async (
    HttpRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    var form = await request.ReadFormAsync();
    var file = form.Files["file"];
    if (file is null || file.Length == 0)
        return Results.BadRequest(new { error = "Project file is required." });

    try
    {
        await using var stream = file.OpenReadStream();
        var project = await System.Text.Json.JsonSerializer.DeserializeAsync<ProjectConfig>(stream);
        if (project is null)
            return Results.BadRequest(new { error = "Invalid project JSON." });

        var imported = projectConfig.ImportProject(project);
        eventLog.Success("Project", "Project imported from JSON file");
        return Results.Ok(imported);
    }
    catch (System.Text.Json.JsonException ex)
    {
        return Results.BadRequest(new { error = $"Invalid project JSON: {ex.Message}" });
    }
});

app.MapPost("/api/project", (
    ImportProjectRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    var imported = projectConfig.ImportProject(request.Project);
    eventLog.Success("Project", "Project imported from JSON payload");
    return Results.Ok(imported);
});

app.MapGet("/api/channels", (ProjectConfigurationService projectConfig) => Results.Ok(projectConfig.GetChannels()));

app.MapPost("/api/channels", (
    CreateChannelRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    try
    {
        var channel = projectConfig.AddChannel(request);
        eventLog.Info("Configuration", $"Channel added: {channel.Name}");
        return Results.Created($"/api/channels/{channel.Id}", channel);
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapPut("/api/channels/{id}", (
    string id,
    UpdateChannelRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    try
    {
        var channel = projectConfig.UpdateChannel(id, request);
        eventLog.Info("Configuration", $"Channel updated: {channel.Name}");
        return Results.Ok(channel);
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapDelete("/api/channels/{id}", (
    string id,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    if (!projectConfig.DeleteChannel(id))
        return Results.NotFound();

    eventLog.Warning("Configuration", $"Channel deleted: {id}");
    return Results.NoContent();
});

app.MapGet("/api/channels/{channelId}/devices", (string channelId, ProjectConfigurationService projectConfig) =>
{
    try
    {
        return Results.Ok(projectConfig.GetDevices(channelId));
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapPost("/api/channels/{channelId}/devices", (
    string channelId,
    CreateDeviceRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    try
    {
        var device = projectConfig.AddDevice(channelId, request);
        eventLog.Info("Configuration", $"Device added: {device.Name}");
        return Results.Created($"/api/channels/{channelId}/devices/{device.Id}", device);
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapPut("/api/channels/{channelId}/devices/{id}", (
    string channelId,
    string id,
    UpdateDeviceRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    try
    {
        var device = projectConfig.UpdateDevice(channelId, id, request);
        eventLog.Info("Configuration", $"Device updated: {device.Name}");
        return Results.Ok(device);
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapDelete("/api/channels/{channelId}/devices/{id}", (
    string channelId,
    string id,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    if (!projectConfig.DeleteDevice(channelId, id))
        return Results.NotFound();

    eventLog.Warning("Configuration", $"Device deleted: {id}");
    return Results.NoContent();
});

app.MapGet("/api/devices/{deviceId}/tags", (string deviceId, ProjectConfigurationService projectConfig) =>
{
    try
    {
        return Results.Ok(projectConfig.GetTags(deviceId));
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapPost("/api/devices/{deviceId}/tags", (
    string deviceId,
    CreateTagRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    try
    {
        var tag = projectConfig.AddTag(deviceId, request);
        eventLog.Info("Configuration", $"Tag added: {tag.Name}");
        return Results.Created($"/api/devices/{deviceId}/tags/{tag.Id}", tag);
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapPut("/api/devices/{deviceId}/tags/{id}", (
    string deviceId,
    string id,
    UpdateTagRequest request,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    try
    {
        var tag = projectConfig.UpdateTag(deviceId, id, request);
        eventLog.Info("Configuration", $"Tag updated: {tag.Name}");
        return Results.Ok(tag);
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapDelete("/api/devices/{deviceId}/tags/{id}", (
    string deviceId,
    string id,
    ProjectConfigurationService projectConfig,
    ProjectRuntime runtime,
    EventLogStore eventLog) =>
{
    if (EnsureConfigurationMutable(runtime) is { } guard)
        return guard;

    if (!projectConfig.DeleteTag(deviceId, id))
        return Results.NotFound();

    eventLog.Warning("Configuration", $"Tag deleted: {id}");
    return Results.NoContent();
});

app.MapGet("/api/tags", (
    ProjectConfigurationService projectConfig,
    ProjectTagPathIndex pathIndex) =>
{
    pathIndex.Rebuild(projectConfig.Project);
    return Results.Ok(pathIndex.Browse());
});

app.MapPost("/api/runtime/start", async (
    DataRelayCoordinator coordinator,
    EventLogStore eventLog,
    CancellationToken cancellationToken) =>
{
    await coordinator.StartRuntimeAsync(cancellationToken);
    eventLog.Success("Runtime", "Runtime started");
    return Results.Ok(new { started = true });
});

app.MapPost("/api/runtime/stop", async (
    DataRelayCoordinator coordinator,
    EventLogStore eventLog,
    CancellationToken cancellationToken) =>
{
    await coordinator.StopRuntimeAsync(cancellationToken);
    eventLog.Warning("Runtime", "Runtime stopped");
    return Results.Ok(new { stopped = true });
});

app.MapGet("/api/datatransfers", (
    DataTransferDefinitionManager manager,
    TagEngine tagEngine,
    EventLogStore eventLog) =>
{
    return Results.Ok(manager.GetRules().Select(rule => MapDataTransfer(rule, tagEngine)));
});

app.MapPost("/api/datatransfers", (
    DataTransferRuleCreate request,
    ProjectConfigurationService projectConfig,
    DataTransferDefinitionManager manager,
    TagEngine tagEngine,
    EventLogStore eventLog) =>
{
    try
    {
        var rule = manager.CreateRule(projectConfig.Project, request);
        projectConfig.SaveToFile();
        eventLog.Info("Data Transfer", $"Rule created: {rule.Name}");
        return Results.Created($"/api/datatransfers/{rule.Id}", MapDataTransfer(rule, tagEngine));
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapPut("/api/datatransfers/{id}", (
    string id,
    DataTransferRuleUpdate request,
    ProjectConfigurationService projectConfig,
    DataTransferDefinitionManager manager,
    TagEngine tagEngine,
    EventLogStore eventLog) =>
{
    try
    {
        var rule = manager.UpdateRule(projectConfig.Project, id, request);
        projectConfig.SaveToFile();
        eventLog.Info("Data Transfer", $"Rule updated: {rule.Name}");
        return Results.Ok(MapDataTransfer(rule, tagEngine));
    }
    catch (Exception ex)
    {
        return HandleConfigurationError(ex);
    }
});

app.MapDelete("/api/datatransfers/{id}", (
    string id,
    ProjectConfigurationService projectConfig,
    DataTransferDefinitionManager manager,
    EventLogStore eventLog) =>
{
    if (!manager.DeleteRule(projectConfig.Project, id))
        return Results.NotFound();

    projectConfig.SaveToFile();
    eventLog.Warning("Data Transfer", $"Rule deleted: {id}");
    return Results.NoContent();
});

app.MapFallbackToFile("index.html");

app.Run();

static DataTransferDto MapDataTransfer(DataTransferConfig config, TagEngine tagEngine)
{
    var status = "Disabled";
    if (config.Enabled)
    {
        var sourceValue = tagEngine.GetValue(config.SourceTagId);
        status = sourceValue?.Quality == TagQuality.Good ? "Active" : "SourceBad";
    }

    return new DataTransferDto(
        config.Id,
        config.Name,
        config.SourceTagId,
        config.TargetTagId,
        config.DisplaySourcePath,
        config.DisplayTargetPath,
        config.TransferMode,
        config.WriteOnlyWhenGood,
        config.Enabled,
        config.Description,
        status);
}
