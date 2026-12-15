<#
.SYNOPSIS
  Quét toàn bộ các file HTML bản dịch (có class="book-sheet") trong thư mục dự án
  và cập nhật tự động tệp data/stories.json.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\generate-manifest.ps1
#>

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$storiesRoot = Join-Path $root 'stories'
$manifestPath = Join-Path $root 'data\stories.json'

function ConvertTo-Slug([string]$text) {
  $normalized = $text.Normalize([Text.NormalizationForm]::FormD)
  $sb = New-Object System.Text.StringBuilder
  foreach ($ch in $normalized.ToCharArray()) {
    $cat = [Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch)
    if ($cat -ne [Globalization.UnicodeCategory]::NonSpacingMark) {
      [void]$sb.Append($ch)
    }
  }
  $clean = $sb.ToString().Replace('đ', 'd').Replace('Đ', 'D').ToLowerInvariant()
  $clean = [regex]::Replace($clean, '[^a-z0-9]+', '-').Trim('-')
  return $clean
}

$existingByPath = @{}
$siteConfig = [ordered]@{
  title = 'Văn Khố'
  subtitle = 'Tủ truyện chữ & bản dịch tuyển chọn'
  wordsPerMinute = 230
}

if (Test-Path $manifestPath) {
  $existing = Get-Content $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($existing.site) { $siteConfig = $existing.site }
  foreach ($item in $existing.stories) {
    $existingByPath[$item.path] = $item
  }
}

$stories = @()
$htmlFiles = Get-ChildItem -Path $storiesRoot -Recurse -Filter '*.html' | Sort-Object FullName

foreach ($file in $htmlFiles) {
  $c = Get-Content $file.FullName -Raw -Encoding UTF8
  if ($c -notmatch 'class="book-sheet"') { continue }

  $relPath = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
  $prev = $existingByPath[$relPath]

  $viTitle = if ($c -match '<h1[^>]*class="vi-title"[^>]*>([\s\S]*?)</h1>') {
    [System.Net.WebUtility]::HtmlDecode(($matches[1] -replace '<[^>]+>', '' -replace '\s+', ' ').Trim())
  } else {
    $file.BaseName
  }
  $jpTitle = if ($c -match '<div[^>]*class="jp-title"[^>]*>([\s\S]*?)</div>') {
    [System.Net.WebUtility]::HtmlDecode(($matches[1] -replace '<[^>]+>', '' -replace '\s+', ' ').Trim())
  } else { '' }

  $metaRaw = if ($c -match '<div class="meta-line">([\s\S]*?)</div>') {
    [System.Net.WebUtility]::HtmlDecode(($matches[1] -replace '<span class="dot">[^<]*</span>', '|' -replace '<[^>]+>', '' -replace '\s+', ' ').Trim())
  } else { '' }
  $metaParts = @($metaRaw -split '\|' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })

  $author = if ($metaParts.Count -ge 1) { ($metaParts[0] -replace '^Nguyên tác:\s*', '').Trim() } else { $file.Directory.Name }
  $fandom = if ($prev -and $prev.fandom -and $prev.fandom -ne 'Khác') {
    [System.Net.WebUtility]::HtmlDecode($prev.fandom)
  } elseif ($metaParts.Count -ge 2 -and $metaParts[1] -notmatch 'Bản dịch') {
    $metaParts[1]
  } else { 'Khác' }
  $pairing = if ($prev -and $prev.pairing) {
    [System.Net.WebUtility]::HtmlDecode($prev.pairing)
  } elseif ($metaParts.Count -ge 3) {
    $metaParts[2]
  } else { '' }

  $vibe = if ($c -match 'data-vibe="([^"]+)"') { $matches[1] } else { 'bell-mist' }
  $accent = if ($c -match '--accent(?:-bell)?:\s*(#[0-9a-fA-F]+)') { $matches[1] } else { '#7d93ad' }
  $accentDark = if ($c -match '\[data-theme="dark"\][\s\S]*?--accent(?:-bell)?:\s*(#[0-9a-fA-F]+)') { $matches[1] } else { $accent }
  $opening = if ($c -match '<p class="opening">([\s\S]*?)</p>') {
    [System.Net.WebUtility]::HtmlDecode(($matches[1] -replace '<[^>]+>', '' -replace '\s+', ' ').Trim())
  } elseif ($c -match '<article[^>]*class="story"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)</p>') {
    [System.Net.WebUtility]::HtmlDecode(($matches[1] -replace '<[^>]+>', '' -replace '\s+', ' ').Trim())
  } else { '' }
  if ($opening.Length -gt 190) { $opening = $opening.Substring(0, 187).TrimEnd() + '...' }

  $words = (($c -replace '<style[\s\S]*?</style>|<script[\s\S]*?</script>|<[^>]+>', ' ') -split '\s+' | Where-Object { $_ -ne '' }).Count

  $entry = [ordered]@{
    id = if ($prev -and $prev.id) { $prev.id } else { ConvertTo-Slug $viTitle }
    title = $viTitle
    originalTitle = $jpTitle
    author = $author
    fandom = $fandom
    pairing = $pairing
    path = $relPath
    vibe = $vibe
    accent = $accent
    accentDark = $accentDark
    words = $words
    excerpt = $opening
  }

  if ($prev -and $prev.originalPath) { $entry.originalPath = $prev.originalPath }
  if ($prev -and $prev.originalImages) {
    $entry.originalImages = $prev.originalImages
  } else {
    $imgs = Get-ChildItem -Path $file.DirectoryName -File | Where-Object { $_.Extension -match '^\.(jpg|jpeg|png|webp)$' } | Sort-Object Name
    if ($imgs.Count -gt 0) {
      $entry.originalImages = @($imgs | ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace('\', '/') })
    }
  }

  $stories += [PSCustomObject]$entry
}

$output = [ordered]@{
  site = $siteConfig
  stories = $stories
}

$json = $output | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($manifestPath, $json, [System.Text.UTF8Encoding]::new($false))
Write-Host "Updated $manifestPath with $($stories.Count) stories."
