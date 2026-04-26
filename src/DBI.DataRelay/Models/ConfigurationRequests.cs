using DBI.Core.Models;

namespace DBI.DataRelay.Models;

public sealed class UpdateProjectRequest
{
    public string? ProjectName { get; set; }
}

public sealed class CreateChannelRequest
{
    public string Name { get; set; } = string.Empty;
    public string Protocol { get; set; } = string.Empty;
    public string IpAddress { get; set; } = string.Empty;
    public int Port { get; set; } = 502;
    public string SerialPort { get; set; } = string.Empty;
    public int BaudRate { get; set; } = 9600;
}

public sealed class UpdateChannelRequest
{
    public string? Name { get; set; }
    public string? Protocol { get; set; }
    public string? IpAddress { get; set; }
    public int? Port { get; set; }
    public string? SerialPort { get; set; }
    public int? BaudRate { get; set; }
}

public sealed class CreateDeviceRequest
{
    public string Name { get; set; } = string.Empty;
    public string Manufacturer { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public byte SlaveId { get; set; } = 1;
    public int Rack { get; set; }
    public int Slot { get; set; } = 1;
    public string PlcModel { get; set; } = string.Empty;
}

public sealed class UpdateDeviceRequest
{
    public string? Name { get; set; }
    public string? Manufacturer { get; set; }
    public string? Model { get; set; }
    public byte? SlaveId { get; set; }
    public int? Rack { get; set; }
    public int? Slot { get; set; }
    public string? PlcModel { get; set; }
}

public sealed class CreateTagRequest
{
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string DataType { get; set; } = "Int16";
    public int PollingInterval { get; set; } = 1000;
    public string ScalingType { get; set; } = "None";
    public double RawMin { get; set; }
    public double RawMax { get; set; } = 100;
    public double ScaledMin { get; set; }
    public double ScaledMax { get; set; } = 100;
    public bool ClampLow { get; set; }
    public bool ClampHigh { get; set; }
    public string? GroupId { get; set; }
}

public sealed class UpdateTagRequest
{
    public string? Name { get; set; }
    public string? Address { get; set; }
    public string? DataType { get; set; }
    public int? PollingInterval { get; set; }
    public string? ScalingType { get; set; }
    public double? RawMin { get; set; }
    public double? RawMax { get; set; }
    public double? ScaledMin { get; set; }
    public double? ScaledMax { get; set; }
    public bool? ClampLow { get; set; }
    public bool? ClampHigh { get; set; }
    public string? GroupId { get; set; }
}

public sealed record LoadProjectResponse(bool Loaded, ProjectConfig Project);
