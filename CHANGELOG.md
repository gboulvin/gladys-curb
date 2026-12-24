# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-16

### Added

- First version of the Curb integration (Curb cloud): one device per location with consumption, production, net power and one power feature per circuit.
- `high_consumption` scene trigger, `refresh_readings` scene action and `curb_status` dashboard widget.
- `test_connection` configuration action; documentation and manifest texts in English, French, German and Spanish.

### Changed

- Cloud-only transport; demo devices, weather example and their tests removed from the template.
- Checked the SDK against its latest version (`@gladysassistant/integration-sdk` 0.16.1, no upgrade available).

[Unreleased]: https://github.com/gboulvin/gladys-curb/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-curb/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-curb/releases/tag/v1.1.0
