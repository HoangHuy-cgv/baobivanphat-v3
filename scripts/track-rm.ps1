param(
  [Parameter(Mandatory = $true)][string]$Track,
  [switch]$DeleteBranch
)
$ErrorActionPreference = "Stop"
if ($Track -notmatch "^[a-z0-9][a-z0-9-]*$") { throw "Track slug must match ^[a-z0-9][a-z0-9-]*$, got '$Track'." }
$root = (git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0) { throw "Not inside a git repository." }
$repoName = Split-Path $root -Leaf
$parent = Split-Path $root -Parent
$path = Join-Path $parent "$repoName-$Track"
$branch = "track/$Track"
$modules = Join-Path $path "node_modules"
$link = Get-Item $modules -ErrorAction SilentlyContinue
if ($link -and $link.LinkType -eq "Junction") { Remove-Item $modules -Force }
if (Test-Path $path) {
  git worktree remove --force $path
  if ($LASTEXITCODE -ne 0) { throw "git worktree remove failed." }
}
git worktree prune
$listed = git worktree list --porcelain
if ($listed -match [regex]::Escape($path)) { throw "Stale worktree entry remains for $path." }
if (Test-Path $path) { throw "Orphan directory remains: $path" }
if ($DeleteBranch) {
  git show-ref --verify --quiet "refs/heads/$branch"
  if ($LASTEXITCODE -eq 0) { git branch -D $branch }
}
git worktree list
