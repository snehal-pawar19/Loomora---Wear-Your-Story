[CmdletBinding()]
param(
  [switch]$VerifyOnly
)

$ErrorActionPreference = 'Stop'
$repositorySlug = 'snehal-pawar19/Loomora---Wear-Your-Story'
$repositoryApi = "https://api.github.com/repos/$repositorySlug"

function Get-GitOutput {
  param([string[]]$GitArgs)

  $output = & git @GitArgs
  if ($LASTEXITCODE -ne 0) {
    throw "git $($GitArgs -join ' ') failed."
  }
  return @($output | ForEach-Object { "$_" })
}

function Invoke-CheckedCommand {
  param(
    [string]$Command,
    [string[]]$Arguments,
    [string]$Description
  )

  Write-Host "`n== $Description ==" -ForegroundColor Cyan
  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$Description failed with exit code $LASTEXITCODE."
  }
}

function Test-ProtectedPath {
  param([string]$Path)

  $normalizedPath = $Path.Replace('\', '/')
  if ($normalizedPath -match '(^|/)\.env(?:\.[^/]*)?$' -and $normalizedPath -notmatch '\.example$') {
    return $true
  }
  if ($normalizedPath -match '(?i)\.(sqlite(?:-[^/]*)?|db(?:-[^/]*)?|sqbpro|pem|key|p12|pfx|p8|ppk|jks|keystore|tfstate|bak)$') {
    return $true
  }
  if ($normalizedPath -match '(?i)(^|/)\.npmrc$') {
    return $true
  }
  return $normalizedPath -match '(?i)(^|/)(id_rsa|id_ed25519|credentials?[^/]*|service-account[^/]*\.json)$'
}

function Assert-NoSecretAdditions {
  param([string[]]$DiffLines)

  $secretPatterns = @(
    '-----BEGIN [A-Z ]*PRIVATE KEY-----',
    '\bgh[pousr]_[A-Za-z0-9_]{30,}\b',
    '\bgithub_pat_[A-Za-z0-9_]{30,}\b',
    '\bAKIA[0-9A-Z]{16}\b',
    '\brnd_[A-Za-z0-9_-]{20,}\b',
    '\bxox[baprs]-[A-Za-z0-9-]{20,}\b',
    '\bsk_live_[A-Za-z0-9]{20,}\b',
    '(?i)\b(?:JWT_SECRET|DATABASE_URL|DATABASE_CONNECTION_STRING|DB_URL|DB_PASSWORD|DATABASE_PASSWORD|CLIENT_SECRET|CLIENT_KEY|API_KEY|API_TOKEN|ACCESS_TOKEN|AUTH_TOKEN|GITHUB_TOKEN|GITHUB_PAT|VERCEL_TOKEN|RENDER_API_KEY|AWS_SECRET_ACCESS_KEY|PASSWORD|PRIVATE_KEY|SECRET_KEY)\b\s*[:=]\s*["'']?(?!replace|your[-_]|change[-_]?me|example|placeholder|dummy|test(?:[-_]|$)|loomora-[A-Za-z0-9-]*test(?:[-_]|$)|\$\{|process\.env|import\.meta\.env)([A-Za-z0-9_./+=:-]{24,})'
  )
  $currentFile = ''

  foreach ($line in $DiffLines) {
    if ($line.StartsWith('+++ b/')) {
      $currentFile = $line.Substring(6)
      continue
    }
    if (!$line.StartsWith('+') -or $line.StartsWith('+++')) {
      continue
    }

    $addedLine = $line.Substring(1)
    foreach ($pattern in $secretPatterns) {
      if ([regex]::IsMatch($addedLine, $pattern)) {
        throw "Possible secret detected in $currentFile. The matching value was not printed. Remove it and use an environment variable."
      }
    }
  }
}

function Invoke-ProjectChecks {
  Invoke-CheckedCommand -Command 'git' -Arguments @('diff', '--check') -Description 'Check unstaged whitespace'
  Invoke-CheckedCommand -Command 'git' -Arguments @('diff', '--cached', '--check') -Description 'Check staged whitespace'
  Invoke-CheckedCommand -Command 'npm' -Arguments @('run', 'lint') -Description 'Lint frontend'
  Invoke-CheckedCommand -Command 'npm' -Arguments @('--prefix', 'backend', 'test') -Description 'Test backend'

  $previousApiUrl = $env:VITE_API_URL
  try {
    $env:VITE_API_URL = 'https://loomora-wear-your-story.onrender.com/api'
    Invoke-CheckedCommand -Command 'npm' -Arguments @('run', 'build') -Description 'Build production frontend'
  } finally {
    if ($null -eq $previousApiUrl) {
      Remove-Item Env:\VITE_API_URL -ErrorAction SilentlyContinue
    } else {
      $env:VITE_API_URL = $previousApiUrl
    }
  }
}

function Watch-GitHubChecks {
  param([string]$CommitSha)

  $headers = @{
    Accept = 'application/vnd.github+json'
    'User-Agent' = 'loomora-vscode-publish'
  }
  $statusUri = "$repositoryApi/commits/$CommitSha/status"
  $checkRunsUri = "$repositoryApi/commits/$CommitSha/check-runs?per_page=100"
  $deadline = (Get-Date).AddMinutes(5)
  $lastPrinted = ''

  Write-Host 'Watching GitHub CI and deployment statuses for up to five minutes.'
  while ((Get-Date) -lt $deadline) {
    try {
      $combinedStatus = Invoke-RestMethod -Uri $statusUri -Headers $headers -TimeoutSec 15
      $checkRuns = Invoke-RestMethod -Uri $checkRunsUri -Headers $headers -TimeoutSec 15
    } catch {
      Write-Warning "Could not read GitHub status checks: $($_.Exception.Message)"
      return
    }

    $statuses = @($combinedStatus.statuses)
    $runs = @($checkRuns.check_runs)
    $failures = @($statuses | Where-Object { $_.state -in @('failure', 'error') })
    $failures += @($runs | Where-Object {
      $_.status -eq 'completed' -and $_.conclusion -in @('failure', 'cancelled', 'timed_out', 'action_required')
    })
    if ($failures.Count -gt 0) {
      foreach ($failure in $failures) {
        $name = if ($failure.context) { $failure.context } else { $failure.name }
        Write-Error "GitHub check failed: $name $($failure.target_url)$($failure.html_url)"
      }
      throw 'CI or deployment checks failed after push.'
    }

    $ciRun = $runs |
      Where-Object { $_.name -eq 'Validate frontend and backend' } |
      Sort-Object completed_at -Descending |
      Select-Object -First 1
    $vercelStatus = $statuses |
      Where-Object { $_.context -eq 'Vercel' } |
      Sort-Object created_at -Descending |
      Select-Object -First 1
    $renderStatus = $statuses |
      Where-Object { $_.context -match 'render' -or $_.target_url -match 'render\.com' } |
      Sort-Object created_at -Descending |
      Select-Object -First 1

    $snapshot = "CI=$($ciRun.status)/$($ciRun.conclusion); Vercel=$($vercelStatus.state); Render=$($renderStatus.state)"
    if ($snapshot -ne $lastPrinted) {
      Write-Host $snapshot
      $lastPrinted = $snapshot
    }

    $ciSucceeded = $ciRun.status -eq 'completed' -and $ciRun.conclusion -eq 'success'
    $vercelSucceeded = $vercelStatus.state -eq 'success'
    $renderSucceeded = $renderStatus.state -eq 'success'
    if ($ciSucceeded -and $vercelSucceeded -and $renderSucceeded) {
      Write-Host 'CI, Vercel, and Render report success.'
      return
    }
    if ($ciSucceeded -and $vercelSucceeded -and !$renderStatus) {
      Write-Warning 'CI and Vercel report success, but Render has not published a GitHub status. Check the Render service dashboard.'
      return
    }

    Start-Sleep -Seconds 10
  }

  Write-Warning "Status checks are still pending. Review the GitHub Actions page: https://github.com/$repositorySlug/actions"
}

$rootOutput = Get-GitOutput -GitArgs @('rev-parse', '--show-toplevel')
$repositoryRoot = ($rootOutput -join '').Trim()
if (!$repositoryRoot) {
  throw 'Run this task from inside the Loomora Git repository.'
}
Set-Location $repositoryRoot

$branchOutput = Get-GitOutput -GitArgs @('branch', '--show-current')
$currentBranch = ($branchOutput -join '').Trim()
if ($currentBranch -ne 'main') {
  throw "This task only publishes main. Current branch: $currentBranch"
}

$remoteOutput = Get-GitOutput -GitArgs @('remote', 'get-url', 'origin')
$remoteUrl = ($remoteOutput -join '').Trim().TrimEnd('/') -replace '\.git$', ''
if ($remoteUrl -notmatch 'github\.com[:/]snehal-pawar19/Loomora---Wear-Your-Story$') {
  throw 'origin does not point to the expected Loomora GitHub repository.'
}

$workingChanges = Get-GitOutput -GitArgs @('status', '--short')
if ($workingChanges.Count -eq 0) {
  throw 'There are no changed files to verify or publish.'
}

Write-Host "Branch: $currentBranch"
Write-Host "Remote: $remoteUrl"
Write-Host "`nChanged files:"
$workingChanges | ForEach-Object { Write-Host "  $_" }

if ($VerifyOnly) {
  $unstagedDiff = Get-GitOutput -GitArgs @('diff', '--no-ext-diff', '--unified=0', '--no-color')
  $stagedDiff = Get-GitOutput -GitArgs @('diff', '--cached', '--no-ext-diff', '--unified=0', '--no-color')
  Assert-NoSecretAdditions -DiffLines @($unstagedDiff + $stagedDiff)
  Write-Host "`nNo high-confidence secret patterns found in tracked diffs."
  Invoke-ProjectChecks
  Write-Host "`nVerification passed. No files were staged, committed, or pushed." -ForegroundColor Green
  exit 0
}

$selection = Read-Host "`nEnter exact paths to stage separated by semicolons, type ALL to stage all changes, or press Enter to use only already-staged changes"
if ($selection.Trim().ToUpperInvariant() -eq 'ALL') {
  Invoke-CheckedCommand -Command 'git' -Arguments @('add', '-A') -Description 'Stage all changes'
} elseif (!$selection.Trim()) {
  Write-Host 'Using the existing staged changes only.'
} else {
  $selectedPaths = @($selection -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  Invoke-CheckedCommand -Command 'git' -Arguments (@('add', '--') + $selectedPaths) -Description 'Stage selected paths'
}

$stagedPaths = Get-GitOutput -GitArgs @('diff', '--cached', '--name-only')
if ($stagedPaths.Count -eq 0) {
  throw 'No files are staged. Nothing will be committed.'
}

Write-Host "`nFiles staged for this commit:"
foreach ($path in $stagedPaths) {
  Write-Host "  $path"
  if (Test-ProtectedPath -Path $path) {
    throw "Protected file cannot be committed: $path"
  }
}

$stagedDiff = Get-GitOutput -GitArgs @('diff', '--cached', '--no-ext-diff', '--unified=0', '--no-color')
Assert-NoSecretAdditions -DiffLines $stagedDiff

Invoke-ProjectChecks

$unstagedPaths = Get-GitOutput -GitArgs @('diff', '--name-only')
$overlappingPaths = @($stagedPaths | Where-Object { $unstagedPaths -contains $_ })
if ($overlappingPaths.Count -gt 0) {
  throw "Files changed again after staging; stage and verify them again: $($overlappingPaths -join ', ')"
}

Invoke-CheckedCommand -Command 'git' -Arguments @('fetch', '--quiet', 'origin', 'main') -Description 'Fetch latest origin/main'
& git merge-base --is-ancestor origin/main HEAD
if ($LASTEXITCODE -ne 0) {
  throw 'Local main is behind or diverged from origin/main. Integrate the remote changes before publishing.'
}

Write-Host "`nStaged summary:"
Invoke-CheckedCommand -Command 'git' -Arguments @('diff', '--cached', '--stat') -Description 'Review staged summary'
$commitMessage = Read-Host 'Enter a meaningful commit subject'
if ($commitMessage.Trim().Length -lt 8) {
  throw 'Commit subject must be at least 8 characters.'
}

$commitApproval = Read-Host 'Type COMMIT to create this commit'
if ($commitApproval -cne 'COMMIT') {
  Write-Host 'Cancelled. No commit or push was made; staged changes remain staged.'
  exit 0
}

Invoke-CheckedCommand -Command 'git' -Arguments @(
  'commit',
  '-m',
  $commitMessage.Trim(),
  '-m',
  'Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>'
) -Description 'Create approved commit'

$pushApproval = Read-Host 'Type PUSH to push this tested commit to origin/main and trigger connected deployments'
if ($pushApproval -cne 'PUSH') {
  Write-Host 'Commit created locally; push cancelled.'
  exit 0
}

Invoke-CheckedCommand -Command 'git' -Arguments @('push', 'origin', 'HEAD:main') -Description 'Push commit to origin/main'
$commitShaOutput = Get-GitOutput -GitArgs @('rev-parse', 'HEAD')
$commitSha = ($commitShaOutput -join '').Trim()

$watchApproval = Read-Host 'Check GitHub CI and deployment status for up to five minutes? [Y/n]'
if ($watchApproval.Trim().ToLowerInvariant() -ne 'n') {
  Watch-GitHubChecks -CommitSha $commitSha
}

Write-Host "`nApproved, tested commit pushed to origin/main: $commitSha" -ForegroundColor Green
