# Changelog

Notable changes to the plugin are recorded here. Documentation-only changes do not increment the plugin version.

## 0.3.7

### Settings and usability

- Masked the Last.fm username and API key using the host's secret fields.
- Removed manual Discord account and application ID settings.
- Simplified settings labels and controls.
- Made desktop publishing automatic when publishing is enabled and authorization succeeds.
- Combined refresh and artwork-cache controls.

### Security and reliability

- Improved handling of authorization failures and stale activity.
- Retained automatic account binding, activity-sharing checks, request deadlines and retry limits.
- Expanded mocked regression coverage.

### Compatibility

- Preserved the existing artwork fallback, activity metadata and legacy button format.
- Live verification of this version is still pending. Mobile publishing is unsupported.
