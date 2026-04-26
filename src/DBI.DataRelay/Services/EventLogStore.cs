using System.Collections.Concurrent;
using DBI.DataRelay.Models;

namespace DBI.DataRelay.Services;

public sealed class EventLogStore
{
    private const int MaxEntries = 1000;
    private readonly ConcurrentQueue<LogEntryDto> _entries = new();

    public void Info(string source, string message) => Add("Info", source, message);
    public void Success(string source, string message) => Add("Success", source, message);
    public void Warning(string source, string message) => Add("Warning", source, message);
    public void Error(string source, string message) => Add("Error", source, message);

    public IReadOnlyList<LogEntryDto> GetRecent(int limit = 200)
        => _entries.TakeLast(limit).Reverse().ToArray();

    public void Clear() => _entries.Clear();

    private void Add(string type, string source, string message)
    {
        _entries.Enqueue(new LogEntryDto(
            DateTimeOffset.Now.ToString("HH:mm:ss.fff"),
            type,
            source,
            message));

        while (_entries.Count > MaxEntries)
            _entries.TryDequeue(out _);
    }
}
