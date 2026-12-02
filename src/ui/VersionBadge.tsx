/** The running build, pinned to the lower right corner of every page. */
export function VersionBadge() {
  return <small className="version-badge">{__APP_VERSION__}</small>
}
