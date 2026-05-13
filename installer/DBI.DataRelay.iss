#ifndef AppVersion
#define AppVersion "0.1.0"
#endif

#ifndef SourceDir
#define SourceDir "..\artifacts\app"
#endif

#ifndef OutputDir
#define OutputDir "..\artifacts\installer"
#endif

[Setup]
AppId={{E2D7BE20-C21B-4C5E-B09D-4BD76DC7F65C}
AppName=DBI DataRelay
AppVersion={#AppVersion}
AppPublisher=DBI
DefaultDirName={localappdata}\Programs\DBI DataRelay
DefaultGroupName=DBI DataRelay
OutputDir={#OutputDir}
OutputBaseFilename=DBI.DataRelay-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\DBI.DataRelay.Tray.exe
AppMutex=DBI.DataRelay.Tray.Mutex
CloseApplications=yes
CloseApplicationsFilter=DBI.DataRelay.Tray.exe,DBI.DataRelay.exe

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"; Flags: unchecked
Name: "startup"; Description: "Start DBI DataRelay with Windows"; GroupDescription: "Startup:"; Flags: unchecked

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\DBI DataRelay"; Filename: "{app}\DBI.DataRelay.Tray.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\DBI DataRelay"; Filename: "{app}\DBI.DataRelay.Tray.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "DBI DataRelay"; ValueData: """{app}\DBI.DataRelay.Tray.exe"""; Flags: uninsdeletevalue; Tasks: startup

[Run]
Filename: "{app}\DBI.DataRelay.Tray.exe"; Description: "Launch DBI DataRelay"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{cmd}"; Parameters: "/C taskkill /IM DBI.DataRelay.Tray.exe /F /T >nul 2>&1"; Flags: runhidden; RunOnceId: "StopTray"
Filename: "{cmd}"; Parameters: "/C taskkill /IM DBI.DataRelay.exe /F /T >nul 2>&1"; Flags: runhidden; RunOnceId: "StopWebHost"
