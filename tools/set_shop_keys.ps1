# Opens checkout on the Open Hangar and Only Farms shops by giving their Cloudflare Workers the Stripe and Printful keys.
# Run it in PowerShell from anywhere:  powershell -ExecutionPolicy Bypass -File <path>\open-hangar\tools\set_shop_keys.ps1
# Keys are typed hidden, written to a BOM-free temp file for `wrangler secret bulk` (piping into `secret put` adds a hidden
# BOM that breaks the key), and the file is deleted straight after. Nothing is saved anywhere else.
#
# Before running: in Stripe (Developers > Webhooks) add one endpoint per shop, events checkout.session.completed,
# checkout.session.async_payment_succeeded, checkout.session.async_payment_failed:
#   https://openhangar-shop.jcali0351.workers.dev/store/stripe
#   https://onlyfarms-shop.jcali0351.workers.dev/store/stripe
# and copy each endpoint's signing secret (whsec_...).
$ErrorActionPreference = "Stop"
$gh = Split-Path (Split-Path $PSScriptRoot)
function Read-Secret($prompt) {
  $s = Read-Host $prompt -AsSecureString
  $v = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
  if (-not $v.Trim()) { throw "$prompt was empty" }
  return $v.Trim()
}
function New-Token { -join ((1..40) | ForEach-Object { "abcdefghijkmnpqrstuvwxyz23456789"[(Get-Random -Maximum 32)] }) }

$stripe = Read-Secret "Stripe secret key (sk_live_... or sk_test_...)"
$printful = Read-Secret "Printful API token"
$shops = @(
  @{ name = "Open Hangar"; dir = "$gh\open-hangar\tools\shop-worker"; url = "https://openhangar-shop.jcali0351.workers.dev" },
  @{ name = "Only Farms";  dir = "$gh\onlyfarms\tools\shop-worker";   url = "https://onlyfarms-shop.jcali0351.workers.dev" }
)
foreach ($shop in $shops) {
  $whsec = Read-Secret "$($shop.name): Stripe webhook signing secret (whsec_...)"
  $mod = New-Token
  $data = @{ STRIPE_KEY = $stripe; PRINTFUL_KEY = $printful; STRIPE_WEBHOOK_SECRET = $whsec; PRINTFUL_HOOK = (New-Token); MODKEY = $mod } | ConvertTo-Json
  $tmp = Join-Path $env:TEMP ("shopkeys-" + [guid]::NewGuid() + ".json")
  [IO.File]::WriteAllText($tmp, $data, (New-Object Text.UTF8Encoding $false))
  try { Push-Location $shop.dir; npx.cmd wrangler secret bulk $tmp } finally { Pop-Location; Remove-Item $tmp -Force }
  Write-Host "$($shop.name): keys set. Officer key for its order admin (keep it somewhere safe): $mod" -ForegroundColor Green
  # The Printful shipping webhook is left alone: Printful keeps one webhook address per store, so registering it here
  # would take it away from any other shop on the same Printful store. Orders still work; only tracking emails wait on it.
  Write-Host "$($shop.name) checkout: $((Invoke-RestMethod "$($shop.url)/store/config").open)"
}
