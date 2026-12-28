# RustGrid Scoop bucket

[Scoop](https://scoop.sh/) bucket for [RustGrid](https://github.com/yisier/rustgrid), a
Navicat-style SQL, Redis and MongoDB GUI built in Rust.

## Install

```powershell
scoop bucket add rustgrid https://github.com/yisier/scoop-rustgrid
scoop install rustgrid
```

Update with `scoop update rustgrid` (or `scoop update *`). The x64 and arm64 Windows archives
are both listed in the manifest, and Scoop picks the one matching the machine.

## Maintenance

`bucket/rustgrid.json` is regenerated from the latest [RustGrid release](https://github.com/yisier/rustgrid/releases)
by the **Update manifest** workflow, which runs hourly and can be dispatched manually.
