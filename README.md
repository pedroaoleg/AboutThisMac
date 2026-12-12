# About This Mac — Unified Edition

A unified Electron version combining the original iMac Pro and Mac Pro builds.

## Features
- Switch between the built-in iMac Pro (2017) and Mac Pro (2019) base templates.
- Edit model identity, hardware details, serial number, macOS version, and image.
- Save up to **15 custom templates** and load or delete them from the editor.
- Custom templates preserve the full configuration, including appearance settings.
- Changes to the active configuration apply live to the About This Mac window.

## Development
- Install Node.js (LTS).
- Run `npm install`.
- Run `npm start` for the About This Mac window.
- Run `npm run editor` for the editor.
- Run `npm run dist` to build the Windows installer (requires the build dependencies).

## User data
Settings and custom templates are stored in `%APPDATA%\AboutThisMac\`:
- `aboutmac.json`
- `templates.json`

The unified build intentionally uses the original `AboutThisMac` data directory so existing iMac Pro settings are retained. The original Mac Pro standalone build used a separate `AboutThisMac-MacPro` directory.
