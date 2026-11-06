param(
  [Parameter(Mandatory = $true)][string]$Track,
  [string]$Base = "HEAD"
)
$ErrorActionPreference = "Stop"
if ($Track -notmatch "^[a-z0-9][a-z0-9-]*$") { throw "Track slug must match ^[a-z0-9][a-z0-9-]*$, got '$Track'." }
$root = (git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0) { throw "Not inside a git repository." }
$repoName = Split-Path $root -Leaf
$parent = Split-Path $root -Parent
$path = Join-Path $parent "$repoName-$Track"
$branch = "track/$Track"
git show-ref --verify --quiet "refs/heads/$branch"
$branchExists = ($LASTEXITCODE -eq 0)
if (Test-Path $path) { throw "Target path already exists: $path" }
if ($branchExists) {
  git worktree add $path $branch
} else {
  git worktree add -b $branch $path $Base
}
if ($LASTEXITCODE -ne 0) { throw "git worktree add failed." }
$modules = Join-Path $path "node_modules"
$source = Join-Path $root "node_modules"
if ((-not (Test-Path $modules)) -and (Test-Path $source)) {
  New-Item -ItemType Junction -Path $modules -Target $source | Out-Null
}
git worktree list
