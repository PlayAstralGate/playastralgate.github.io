# Setup wizard and Microsoft Store package

A push to this branch builds both on Windows, then installs, updates and removes them to check that saves survive.
Reports and pictures land in the branches `installer-results-setup`, `installer-results-store` and `installer-results-clock` (old saves, edited saves, wrong clocks); the files are the run's `installers` artifact.
Nothing is published from here. `release.yml` on `main` puts the files of one tested run on a new release; a person starts it under Actions > Release > Run workflow.

- Saves from before 1.4 are refused since 1.4.2; the `clock` part checks that, and that saves from 1.4 (`PLAIN`) still carry over.
- New game version: put the changed files in `patch/` (they go over the game folder of the release named in `BEFORE`), change `BEFORE` and the version in `.github/workflows/installer.yml`, `setup.iss` and `build.ps1`, and push. When the tests pass, put the run's number, the tag, the notes and the checksums in `release.yml` on `main`. Keep `AppId` in `setup.iss` the same, or updates stop working.
- Store: `store/identity.json` must hold the three values from Partner Center, exactly as shown there. Until then the package only works for tests.
