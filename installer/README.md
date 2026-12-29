# Setup wizard and Microsoft Store package

A push to this branch builds both on Windows, then installs, updates and removes them to check that saves survive.
Reports and pictures land in the branches `installer-results-setup` and `installer-results-store`; the files are the run's `installers` artifact.
Put `[publish]` in the commit message to also add `Astral-Gate-Setup.exe` to the release.

- New game version: publish a release with `Astral-Gate-Windows.zip`, then change `v1.4` in `.github/workflows/installer.yml` and the version in `setup.iss` and `build.ps1`. Keep `AppId` in `setup.iss` the same, or updates stop working. `main.cjs` replaces the one in the zip; drop it once the zip has the same file.
- Store: `store/identity.json` must hold the three values from Partner Center, exactly as shown there. Until then the package only works for tests.
