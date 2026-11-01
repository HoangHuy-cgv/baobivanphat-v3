# check-docs.ps1 - deterministic checks for the v3 document set.
# No external tool, no network. Exit code 0 means every check passed.
param([string]$Repo = (Resolve-Path "$PSScriptRoot\..").Path)

$ErrorActionPreference = 'Stop'
$fail = @()

$docs = Get-ChildItem $Repo -Recurse -Include *.md | Where-Object { $_.FullName -notlike "*\.git\*" }
$rel = { param($f) $f.FullName.Replace("$Repo\", '') }
$exempt = { param($f) ("$($f.FullName)") -match '[\\/]migration[\\/]|[\\/]glossary\.md$' }

# 1. banned wording
$banned = @('Còn lại','Số dư nợ','Đã thanh toán','Credit khả dụng','cho_coc','quai_nhua','gan_quai_nhua','mang_nvl','tui_btp','tui_tp','tui_tron')
foreach ($f in $docs) {
  if (& $exempt $f) { continue }
  $lines = Get-Content $f.FullName
  for ($i = 0; $i -lt $lines.Count; $i++) {
    foreach ($b in $banned) {
      if ($lines[$i] -match [regex]::Escape($b)) { $fail += "BANNED   $(& $rel $f):$($i+1)  '$b'" }
    }
  }
}

# 2. obsolete v2 identifiers (word boundary, so die_cut does not match die_cut_handle)
$obsolete = @('mo_draft','standup_doypack','four_side_seal','die_cut','t_shirt','center_seal','fold_over_top','side_gusset_center_seal','side_gusset_standup','employee_roles','order_history','stock_movements','production_orders','production_steps','cash_transactions')
foreach ($f in $docs) {
  if (& $exempt $f) { continue }
  $lines = Get-Content $f.FullName
  for ($i = 0; $i -lt $lines.Count; $i++) {
    foreach ($o in $obsolete) {
      if ($lines[$i] -match "\b$o\b") { $fail += "OBSOLETE $(& $rel $f):$($i+1)  '$o'" }
    }
  }
}

# 3. every "file.md §N" reference must resolve to a heading
$map = @{}
foreach ($f in $docs) { $map[$f.Name] = (Get-Content $f.FullName -Raw) }
foreach ($f in $docs) {
  $text = Get-Content $f.FullName -Raw
  foreach ($m in [regex]::Matches($text, '`?([A-Za-z-]+\.md)`? §([0-9]+(?:\.[0-9]+)*)')) {
    $target = $m.Groups[1].Value; $sec = $m.Groups[2].Value
    if (-not $map.ContainsKey($target)) { $fail += "REF      $(& $rel $f)  $target not found"; continue }
    if ($map[$target] -notmatch "(?m)^#{2,4} $([regex]::Escape($sec))\b") { $fail += "REF      $(& $rel $f)  $target §$sec not found" }
  }
}

# 4. decisions.tsv shape: 3 columns, unique id, ISO date, no tab inside a field
$dec = Join-Path $Repo 'docs\decisions.tsv'
if (Test-Path $dec) {
  $lines = Get-Content $dec
  if ($lines[0] -notmatch "^decision`tdate_evidence`tresult$") { $fail += "DECISIONS header is wrong" }
  $ids = @{}
  for ($i = 1; $i -lt $lines.Count; $i++) {
    $parts = $lines[$i] -split "`t"
    if ($parts.Count -ne 3) { $fail += "DECISIONS line $($i+1): $($parts.Count) fields"; continue }
    if ($ids.ContainsKey($parts[0])) { $fail += "DECISIONS line $($i+1): duplicate id $($parts[0])" }
    $ids[$parts[0]] = 1
    if ($parts[1] -notmatch '^\d{4}-\d{2}-\d{2}') { $fail += "DECISIONS line $($i+1): date is not ISO" }
  }
}

# 5. every v2 column must appear in the v2 column map
$cols = Join-Path $Repo 'docs\migration\v2-columns.tsv'
if (Test-Path $cols) {
  $known = (Get-Content $cols | Select-Object -Skip 1 | ForEach-Object { ($_ -split "`t")[0] })
  $schema = 'C:\Workspace\repos\work\baobivanphat-v2\src\db\schema.ts'
  if (Test-Path $schema) {
    $text = Get-Content $schema -Raw
    foreach ($m in [regex]::Matches($text, '(?m)^\s{4}([a-z][A-Za-z0-9]*):\s')) {
      $c = ($m.Groups[1].Value -creplace '(?<!^)([A-Z])','_$1').ToLower()
      if ($known -notcontains $c) { $fail += "COLMAP   $c is in v2 schema but not in docs/migration/v2-columns.tsv" }
    }
  }
}

if ($fail.Count -eq 0) { "PASS  $($docs.Count) documents"; exit 0 }
$fail | Sort-Object | ForEach-Object { $_ }
"FAIL  $($fail.Count) findings"
exit 1
