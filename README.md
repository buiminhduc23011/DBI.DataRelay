# DBI.DataRelay

DBI.DataRelay is a standalone host for DBI data transfer rules. It is intended to live in its own public repository and consume shared DBI runtime/driver packages instead of copying code from DBI.Server.

## Architecture

```text
DBI.DataRelay
  -> DBI.Runtime
  -> DBI.Core
  -> DBI.Drivers
```

By default the project references NuGet packages:

```xml
<PackageReference Include="DBI.Runtime" Version="..." />
<PackageReference Include="DBI.Core" Version="..." />
<PackageReference Include="DBI.Drivers" Version="..." />
```

For local development before packages are published, build with:

```powershell
dotnet build DBI.DataRelay.sln -p:UseLocalDbiRuntime=true
```

That switch references sibling local source from `..\DBI\...` but does not include DBI.Server source in this repository.

## Run

```powershell
dotnet run --project src/DBI.DataRelay/DBI.DataRelay.csproj -p:UseLocalDbiRuntime=true
```

## Web UI

The Web UI is a separate Vite/React app under `src/DBI.DataRelay.WebUI`.

```powershell
cd src/DBI.DataRelay.WebUI
npm install
npm run build
```

The build output is written to `src/DBI.DataRelay/wwwroot`, so the backend serves the UI and API from the same origin:

```text
http://localhost:5179
```

Default endpoints:

```text
GET  /api/status
POST /api/project/load
POST /api/project/save
GET  /api/tags
POST /api/runtime/start
POST /api/runtime/stop
GET  /api/datatransfers
POST /api/datatransfers
PUT  /api/datatransfers/{id}
DELETE /api/datatransfers/{id}
```

## Configuration

`Project:FilePath` points to the DBI project JSON file. If omitted, DBI.DataRelay uses `%ProgramData%\DBI DataRelay\DBI_Project.json`.

`Runtime:AutoStart=true` loads the project file and starts polling automatically when the service starts.

## Release

Windows installer releases are built by GitHub Actions. See [`docs/release.md`](docs/release.md) for the tray app, installer, and private-source release workflow.
