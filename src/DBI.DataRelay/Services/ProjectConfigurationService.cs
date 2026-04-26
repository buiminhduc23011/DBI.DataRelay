using System.Text.Json;
using DBI.Core.Models;
using DBI.DataRelay.Models;
using DBI.Runtime;

namespace DBI.DataRelay.Services;

public sealed class ProjectConfigurationService
{
    private readonly ProjectFileStore _store;
    private readonly DataTransferDefinitionManager _transferDefinitions;

    public ProjectConfigurationService(
        ProjectFileStore store,
        DataTransferDefinitionManager transferDefinitions)
    {
        _store = store;
        _transferDefinitions = transferDefinitions;
        SyncIndexes();
    }

    public ProjectConfig Project => _store.Project;
    public string DefaultFilePath => _store.DefaultFilePath;

    public bool LoadFromFile(string? filePath = null)
    {
        var loaded = _store.LoadFromFile(filePath);
        SyncIndexes();
        return loaded;
    }

    public string SaveToFile(string? filePath = null)
    {
        var savedPath = _store.SaveToFile(filePath);
        SyncIndexes();
        return savedPath;
    }

    public ProjectConfig ResetProject()
    {
        _store.ResetProject(save: true);
        SyncIndexes();
        return Project;
    }

    public ProjectConfig ImportProject(ProjectConfig project, bool save = true)
    {
        _store.ImportProject(project, save);
        SyncIndexes();
        return Project;
    }

    public ProjectConfig UpdateProject(UpdateProjectRequest request)
    {
        if (!string.IsNullOrWhiteSpace(request.ProjectName))
            Project.ProjectName = request.ProjectName.Trim();

        PersistMutation();
        return Project;
    }

    public ChannelConfig AddChannel(CreateChannelRequest request)
    {
        var normalizedName = ValidateName(request.Name, Project.Channels.Select(c => c.Name), "Channel");

        var channel = new ChannelConfig
        {
            Name = normalizedName,
            Protocol = request.Protocol?.Trim() ?? string.Empty,
            IpAddress = request.IpAddress?.Trim() ?? string.Empty,
            Port = request.Port,
            SerialPort = request.SerialPort?.Trim() ?? string.Empty,
            BaudRate = request.BaudRate,
        };

        Project.Channels.Add(channel);
        PersistMutation();
        return channel;
    }

    public ChannelConfig UpdateChannel(string id, UpdateChannelRequest request)
    {
        var channel = GetChannel(id);

        if (request.Name is not null)
        {
            channel.Name = ValidateName(
                request.Name,
                Project.Channels.Where(c => c.Id != id).Select(c => c.Name),
                "Channel");
        }

        if (request.Protocol is not null) channel.Protocol = request.Protocol.Trim();
        if (request.IpAddress is not null) channel.IpAddress = request.IpAddress.Trim();
        if (request.Port.HasValue) channel.Port = request.Port.Value;
        if (request.SerialPort is not null) channel.SerialPort = request.SerialPort.Trim();
        if (request.BaudRate.HasValue) channel.BaudRate = request.BaudRate.Value;

        PersistMutation();
        return channel;
    }

    public bool DeleteChannel(string id)
    {
        var channel = Project.Channels.FirstOrDefault(c => c.Id == id);
        if (channel is null)
            return false;

        Project.Channels.Remove(channel);
        PersistMutation();
        return true;
    }

    public ChannelConfig GetChannel(string id)
        => Project.Channels.FirstOrDefault(c => c.Id == id)
           ?? throw new KeyNotFoundException($"Channel '{id}' was not found.");

    public IReadOnlyList<ChannelConfig> GetChannels() => Project.Channels;

    public IReadOnlyList<DeviceConfig> GetDevices(string channelId) => GetChannel(channelId).Devices;

    public DeviceConfig AddDevice(string channelId, CreateDeviceRequest request)
    {
        var channel = GetChannel(channelId);
        var normalizedName = ValidateName(request.Name, channel.Devices.Select(d => d.Name), "Device");

        var device = new DeviceConfig
        {
            Name = normalizedName,
            Manufacturer = request.Manufacturer?.Trim() ?? string.Empty,
            Model = request.Model?.Trim() ?? string.Empty,
            SlaveId = request.SlaveId,
            Rack = request.Rack,
            Slot = request.Slot,
            PlcModel = request.PlcModel?.Trim() ?? string.Empty,
        };

        channel.Devices.Add(device);
        PersistMutation();
        return device;
    }

    public DeviceConfig UpdateDevice(string channelId, string id, UpdateDeviceRequest request)
    {
        var channel = GetChannel(channelId);
        var device = channel.Devices.FirstOrDefault(d => d.Id == id)
                     ?? throw new KeyNotFoundException($"Device '{id}' was not found.");

        if (request.Name is not null)
        {
            device.Name = ValidateName(
                request.Name,
                channel.Devices.Where(d => d.Id != id).Select(d => d.Name),
                "Device");
        }

        if (request.Manufacturer is not null) device.Manufacturer = request.Manufacturer.Trim();
        if (request.Model is not null) device.Model = request.Model.Trim();
        if (request.SlaveId.HasValue) device.SlaveId = request.SlaveId.Value;
        if (request.Rack.HasValue) device.Rack = request.Rack.Value;
        if (request.Slot.HasValue) device.Slot = request.Slot.Value;
        if (request.PlcModel is not null) device.PlcModel = request.PlcModel.Trim();

        PersistMutation();
        return device;
    }

    public bool DeleteDevice(string channelId, string id)
    {
        var channel = GetChannel(channelId);
        var device = channel.Devices.FirstOrDefault(d => d.Id == id);
        if (device is null)
            return false;

        channel.Devices.Remove(device);
        PersistMutation();
        return true;
    }

    public IReadOnlyList<TagConfig> GetTags(string deviceId) => GetDevice(deviceId).Tags;

    public TagConfig AddTag(string deviceId, CreateTagRequest request)
    {
        var device = GetDevice(deviceId);
        var normalizedName = ValidateName(request.Name, device.Tags.Select(t => t.Name), "Tag");

        var tag = new TagConfig
        {
            Name = normalizedName,
            Address = request.Address?.Trim() ?? string.Empty,
            DataType = request.DataType?.Trim() ?? "Int16",
            PollingInterval = request.PollingInterval,
            ScalingType = request.ScalingType?.Trim() ?? "None",
            RawMin = request.RawMin,
            RawMax = request.RawMax,
            ScaledMin = request.ScaledMin,
            ScaledMax = request.ScaledMax,
            ClampLow = request.ClampLow,
            ClampHigh = request.ClampHigh,
            GroupId = request.GroupId,
        };

        device.Tags.Add(tag);
        PersistMutation();
        return tag;
    }

    public TagConfig UpdateTag(string deviceId, string id, UpdateTagRequest request)
    {
        var device = GetDevice(deviceId);
        var tag = device.Tags.FirstOrDefault(t => t.Id == id)
                  ?? throw new KeyNotFoundException($"Tag '{id}' was not found.");

        if (request.Name is not null)
        {
            tag.Name = ValidateName(
                request.Name,
                device.Tags.Where(t => t.Id != id).Select(t => t.Name),
                "Tag");
        }

        if (request.Address is not null) tag.Address = request.Address.Trim();
        if (request.DataType is not null) tag.DataType = request.DataType.Trim();
        if (request.PollingInterval.HasValue) tag.PollingInterval = request.PollingInterval.Value;
        if (request.ScalingType is not null) tag.ScalingType = request.ScalingType.Trim();
        if (request.RawMin.HasValue) tag.RawMin = request.RawMin.Value;
        if (request.RawMax.HasValue) tag.RawMax = request.RawMax.Value;
        if (request.ScaledMin.HasValue) tag.ScaledMin = request.ScaledMin.Value;
        if (request.ScaledMax.HasValue) tag.ScaledMax = request.ScaledMax.Value;
        if (request.ClampLow.HasValue) tag.ClampLow = request.ClampLow.Value;
        if (request.ClampHigh.HasValue) tag.ClampHigh = request.ClampHigh.Value;
        if (request.GroupId is not null) tag.GroupId = request.GroupId;

        PersistMutation();
        return tag;
    }

    public bool DeleteTag(string deviceId, string id)
    {
        var device = GetDevice(deviceId);
        var tag = device.Tags.FirstOrDefault(t => t.Id == id);
        if (tag is null)
            return false;

        device.Tags.Remove(tag);
        PersistMutation();
        return true;
    }

    public DeviceConfig GetDevice(string deviceId)
    {
        foreach (var channel in Project.Channels)
        {
            var device = channel.Devices.FirstOrDefault(d => d.Id == deviceId);
            if (device is not null)
                return device;
        }

        throw new KeyNotFoundException($"Device '{deviceId}' was not found.");
    }

    public byte[] ExportProjectBytes()
        => JsonSerializer.SerializeToUtf8Bytes(Project, new JsonSerializerOptions { WriteIndented = true });

    private void PersistMutation()
    {
        _store.SaveToFile();
        SyncIndexes();
    }

    private void SyncIndexes()
    {
        _transferDefinitions.Load(Project);
        _store.RaiseProjectChanged();
    }

    private static string ValidateName(string? name, IEnumerable<string> siblingNames, string scope)
    {
        var normalized = name?.Trim();
        if (string.IsNullOrWhiteSpace(normalized))
            throw new ArgumentException($"{scope} name is required.");
        if (normalized.Contains('.'))
            throw new ArgumentException($"{scope} name must not contain '.'.");
        if (siblingNames.Any(existing => existing.Equals(normalized, StringComparison.OrdinalIgnoreCase)))
            throw new ArgumentException($"{scope} name '{normalized}' already exists.");

        return normalized;
    }
}
