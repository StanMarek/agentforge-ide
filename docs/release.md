# Release Process

## Versioning

AgentForge uses [Semantic Versioning](https://semver.org/) in the `0.x` range:

- **0.1.0-alpha.N** — Early development, expect breaking changes
- **0.1.0-beta.N** — Feature-complete for a milestone, stabilizing
- **0.1.0** — Stable milestone release

## Release Checklist

### 1. Bump Version

Update the version string in **all three** files:

| File | Field |
|------|-------|
| `package.json` | `"version"` |
| `src-tauri/tauri.conf.json` | `"version"` |
| `src-tauri/Cargo.toml` | `version` under `[package]` |

### 2. Update CHANGELOG.md

Move items from `[Unreleased]` to a new version section with today's date.

### 3. Commit the Version Bump

```bash
git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml CHANGELOG.md
git commit -m "Release vX.Y.Z-alpha.N"
```

### 4. Build

```bash
npm run tauri build
```

The built `.dmg` and `.app` will be in `src-tauri/target/release/bundle/`.

### 5. Tag and Push

```bash
git tag vX.Y.Z-alpha.N
git push origin master --tags
```

### 6. Create GitHub Release

1. Go to **Releases** > **Draft a new release**
2. Select the tag `vX.Y.Z-alpha.N`
3. Title: `AgentForge vX.Y.Z-alpha.N`
4. Body: Copy the relevant CHANGELOG.md section
5. Attach the `.dmg` file from `src-tauri/target/release/bundle/dmg/`
6. Check **"Set as a pre-release"** for alpha/beta tags
7. Publish

## macOS Notarization (Future)

Notarization is **deferred** for initial releases. Users will need to right-click > Open to bypass Gatekeeper.

Future steps:
1. Obtain an Apple Developer ID certificate
2. Configure `tauri.conf.json` signing settings
3. Add notarization to the CI/CD pipeline using `tauri-apps/tauri-action`
4. Move from `.dmg`-only to a signed + notarized `.dmg`

## Distribution

- **Current:** GitHub Releases (unsigned `.dmg`)
- **Future:** Signed + notarized `.dmg`, potential Homebrew cask
