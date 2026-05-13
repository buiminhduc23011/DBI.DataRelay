# Release

This repository builds a private-source Windows installer for DBI DataRelay.

## Source privacy

GitHub source visibility is controlled by repository visibility, not by the workflow. Keep this repository private if the source code must not be public. The workflow publishes only installer assets to the release.

If the installer must be publicly downloadable while source stays private, publish the asset to a separate public binary-only repository or download host from this private build pipeline. For GitHub, create a public binary-only repository and configure `RELEASE_REPOSITORY` plus `RELEASE_GITHUB_TOKEN`; the source archives for that public release will contain only that binary repository's contents, not this source repository.

## Installer behavior

The installer is per-user and does not require administrator rights. It installs DBI DataRelay under:

```text
%LOCALAPPDATA%\Programs\DBI DataRelay
```

The installer launches `DBI.DataRelay.Tray.exe` after install. The tray app:

- starts the local Web UI host process in the background
- opens `http://localhost:5179`
- starts and stops the DataRelay runtime through the local API
- can toggle "Start with Windows" through the current user's Run registry key

## GitHub Actions release

Workflow: `.github/workflows/release-installer.yml`

Normal CI build:

```text
push to main
```

Release build:

```text
push tag vX.Y.Z
```

Manual release:

```text
Actions -> Release Installer -> Run workflow
version: X.Y.Z
publish_release: true
```

The workflow uploads:

- `DBI.DataRelay-Setup-X.Y.Z.exe`
- `DBI.DataRelay-Setup-X.Y.Z.exe.sha256.txt`

## DBI runtime packages

In GitHub Actions, this project restores DBI packages unless a sibling DBI source tree exists. Configure these repository secrets if the DBI packages live in a private NuGet feed:

```text
DBI_NUGET_SOURCE
DBI_NUGET_USERNAME
DBI_NUGET_TOKEN
```

`DBI_NUGET_USERNAME` is optional. If omitted, the workflow uses `github.actor`.

## Public binary-only release repository

Optional secrets for publishing the installer asset to a separate GitHub repository:

```text
RELEASE_REPOSITORY
RELEASE_GITHUB_TOKEN
```

`RELEASE_REPOSITORY` should be in `owner/repo` format. `RELEASE_GITHUB_TOKEN` must have permission to create releases and upload release assets in that target repository. If `RELEASE_REPOSITORY` is omitted, the workflow publishes the release in the current repository.
