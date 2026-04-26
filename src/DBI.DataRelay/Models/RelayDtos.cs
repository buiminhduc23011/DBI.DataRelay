using DBI.Core.Models;

namespace DBI.DataRelay.Models;

public sealed record RuntimeStatusDto(
    bool IsRunning,
    int TotalTags,
    int ConnectedDevices,
    string ProjectFilePath
);

public sealed record DataTransferDto(
    string Id,
    string Name,
    string SourceTagId,
    string TargetTagId,
    string DisplaySourcePath,
    string DisplayTargetPath,
    string TransferMode,
    bool WriteOnlyWhenGood,
    bool Enabled,
    string? Description,
    string Status
);

public sealed record SaveProjectResponse(string FilePath);

public sealed record ImportProjectRequest(ProjectConfig Project);

public sealed record LogEntryDto(
    string Timestamp,
    string Type,
    string Source,
    string Message
);
