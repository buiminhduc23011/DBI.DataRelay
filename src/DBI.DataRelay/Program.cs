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
builder.Services.AddSingleton<DataRelayCoordinator>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<DataRelayCoordinator>());

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/status", (
    ProjectRuntime runtime,
    ProjectFileStore store) =>
{
    var status = runtime.GetStatus();
    return Results.Ok(new RuntimeStatusDto(
        status.IsRunning,
        status.TotalTags,
        status.ConnectedDevices,
        store.DefaultFilePath));
});

app.MapPost("/api/project/load", (
    DataRelayCoordinator coordinator) =>
{
    var loaded = coordinator.LoadProject();
    return Results.Ok(new { loaded });
});

app.MapPost("/api/project/save", (
    DataRelayCoordinator coordinator) =>
{
    var path = coordinator.SaveProject();
    return Results.Ok(new SaveProjectResponse(path));
});

app.MapGet("/api/project", (ProjectFileStore store) => Results.Ok(store.Project));

app.MapPost("/api/project", (
    ImportProjectRequest request,
    ProjectFileStore store,
    DataTransferDefinitionManager transferDefinitions) =>
{
    store.ImportProject(request.Project);
    transferDefinitions.Load(store.Project);
    return Results.Ok(store.Project);
});

app.MapGet("/api/tags", (
    ProjectFileStore store,
    ProjectTagPathIndex pathIndex) =>
{
    pathIndex.Rebuild(store.Project);
    return Results.Ok(pathIndex.Browse());
});

app.MapPost("/api/runtime/start", async (
    DataRelayCoordinator coordinator,
    CancellationToken cancellationToken) =>
{
    await coordinator.StartRuntimeAsync(cancellationToken);
    return Results.Ok(new { started = true });
});

app.MapPost("/api/runtime/stop", async (
    DataRelayCoordinator coordinator,
    CancellationToken cancellationToken) =>
{
    await coordinator.StopRuntimeAsync(cancellationToken);
    return Results.Ok(new { stopped = true });
});

app.MapGet("/api/datatransfers", (
    DataTransferDefinitionManager manager,
    TagEngine tagEngine) =>
{
    return Results.Ok(manager.GetRules().Select(rule => MapDataTransfer(rule, tagEngine)));
});

app.MapPost("/api/datatransfers", (
    DataTransferRuleCreate request,
    ProjectFileStore store,
    DataTransferDefinitionManager manager,
    TagEngine tagEngine) =>
{
    try
    {
        var rule = manager.CreateRule(store.Project, request);
        store.SaveToFile();
        return Results.Created($"/api/datatransfers/{rule.Id}", MapDataTransfer(rule, tagEngine));
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

app.MapPut("/api/datatransfers/{id}", (
    string id,
    DataTransferRuleUpdate request,
    ProjectFileStore store,
    DataTransferDefinitionManager manager,
    TagEngine tagEngine) =>
{
    try
    {
        var rule = manager.UpdateRule(store.Project, id, request);
        store.SaveToFile();
        return Results.Ok(MapDataTransfer(rule, tagEngine));
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

app.MapDelete("/api/datatransfers/{id}", (
    string id,
    ProjectFileStore store,
    DataTransferDefinitionManager manager) =>
{
    if (!manager.DeleteRule(store.Project, id))
        return Results.NotFound();

    store.SaveToFile();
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
