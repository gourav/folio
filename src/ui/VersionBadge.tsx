/** The package.json version, pinned to the lower right corner of every page. */
export function VersionBadge() {
  return <small className="version-badge">v{__APP_VERSION__}</small>
}
