<#
Builds the signed Dr.Derma installer (APK).

  powershell -ExecutionPolicy Bypass -File tools\build-installer.ps1

Native Android builds fail in folders with long paths or an apostrophe, so this script copies the app to a
short folder, builds it there and copies the finished APK back to `installer\`.

  -ForEmulator   Builds for PC emulators instead of phones
  -Clean         Regenerates the Android project from scratch
#>
param(
  [string]$BuildDir = $(if (Test-Path 'S:\') { 'S:\ddb' } else { 'C:\ddb' }),
  [string]$AndroidSdk = $(if (Test-Path 'S:\AndroidSdk') { 'S:\AndroidSdk' } elseif ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }),
  [string]$GradleHome = $(if (Test-Path 'S:\GradleHome') { 'S:\GradleHome' } else { "$env:USERPROFILE\.gradle" }),
  [switch]$ForEmulator,
  [switch]$Clean
)

$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $PSScriptRoot
$signing = Join-Path $app 'signing'
$installer = Join-Path $app 'installer'

function Assert-Ok([string]$what) {
  if ($LASTEXITCODE -ne 0) { throw "$what failed (exit code $LASTEXITCODE)." }
}

# --- Signing key: created once, then reused for every update ---
$keyStore = Join-Path $signing 'drderma-release.keystore'
$keyInfo = Join-Path $signing 'keystore.properties'
if (-not (Test-Path $keyStore)) {
  New-Item -ItemType Directory -Force $signing | Out-Null
  $bytes = New-Object byte[] 24
  $random = [Security.Cryptography.RandomNumberGenerator]::Create()
  $random.GetBytes($bytes)
  $password = [Convert]::ToBase64String($bytes) -replace '[^A-Za-z0-9]', 'x'
  $env:DRDERMA_NEW_PASSWORD = $password
  & keytool -genkeypair -keystore $keyStore -storetype PKCS12 -alias drderma -keyalg RSA -keysize 4096 -validity 10950 `
    -dname 'CN=Dr.Derma' -storepass:env DRDERMA_NEW_PASSWORD -keypass:env DRDERMA_NEW_PASSWORD
  Remove-Item Env:DRDERMA_NEW_PASSWORD
  Assert-Ok 'Creating the signing key'
  [IO.File]::WriteAllText($keyInfo, "alias=drderma`npassword=$password`n")
  Write-Host 'Created a new signing key in the signing folder. Back this folder up: updates are impossible without it.' -ForegroundColor Yellow
}
$key = @{}
Get-Content $keyInfo | Where-Object { $_ -match '=' } | ForEach-Object { $name, $value = $_ -split '=', 2; $key[$name] = $value }

# --- Copy the source to the short build folder ---
New-Item -ItemType Directory -Force $BuildDir, $installer | Out-Null
& robocopy $app $BuildDir /MIR /XD node_modules android ios .expo signing installer .git /XF expo-env.d.ts .installed-lock .prebuild-hash /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying the app failed (robocopy exit code $LASTEXITCODE)." }

$env:ANDROID_HOME = $AndroidSdk
$env:ANDROID_SDK_ROOT = $AndroidSdk
$env:GRADLE_USER_HOME = $GradleHome
$env:NODE_ENV = 'production'
$env:EXPO_NO_TELEMETRY = '1'
$env:DRDERMA_METRO_WORKERS = '2'
$env:DRDERMA_STORE_FILE = $keyStore
$env:DRDERMA_STORE_PASSWORD = $key['password']
$env:DRDERMA_KEY_ALIAS = $key['alias']

Push-Location $BuildDir
try {
  # --- Install packages only when the lock file changed ---
  $lockHash = (Get-FileHash package-lock.json).Hash
  $lockMark = Join-Path $BuildDir '.installed-lock'
  if (-not (Test-Path node_modules) -or -not (Test-Path $lockMark) -or (Get-Content $lockMark) -ne $lockHash) {
    $env:NODE_ENV = 'development'
    & npm.cmd ci --no-fund --no-audit
    Assert-Ok 'Installing packages'
    $env:NODE_ENV = 'production'
    Set-Content $lockMark $lockHash
  }

  # --- Regenerate the Android project only when its inputs changed ---
  $inputs = @('package-lock.json', 'app.json', 'tools\with-release-signing.js') + @(Get-ChildItem assets\brand, assets\fonts -File | ForEach-Object { $_.FullName })
  $hash = ($inputs | ForEach-Object { (Get-FileHash $_).Hash }) -join ''
  $hashMark = Join-Path $BuildDir '.prebuild-hash'
  if ($Clean -or -not (Test-Path android) -or -not (Test-Path $hashMark) -or (Get-Content $hashMark) -ne $hash) {
    & npx.cmd expo prebuild --platform android --clean --no-install
    Assert-Ok 'Generating the Android project'
    Set-Content $hashMark $hash
  }

  # --- Build ---
  $abis = if ($ForEmulator) { 'x86_64' } else { 'arm64-v8a,armeabi-v7a' }
  Push-Location android
  try {
    # 250 makes CMake shorten long file names itself, so Windows long path support is not needed
    $common = @("-PreactNativeArchitectures=$abis", '-Pexpo.android.cmakeObjectPathMax=250', '-I', (Join-Path $BuildDir 'tools\limit-compilers.gradle'),
      '-Pkotlin.compiler.execution.strategy=in-process', '-Dorg.gradle.workers.max=1', '--no-daemon', '--console=plain')
    # Bundling runs on its own first. Together with the packaging step it can use up the memory of a small PC.
    & .\gradlew.bat ':app:createBundleReleaseJsAndAssets' '-Dorg.gradle.jvmargs=-Xmx1g -XX:MaxMetaspaceSize=768m -XX:+UseSerialGC' @common
    Assert-Ok 'Bundling the app'
    & .\gradlew.bat ':app:assembleRelease' '-Dorg.gradle.jvmargs=-Xmx1700m -XX:MaxMetaspaceSize=768m -XX:+UseSerialGC' @common
    Assert-Ok 'The Android build'
  } finally { Pop-Location }

  $version = (Get-Content app.json -Raw | ConvertFrom-Json).expo.version
  $suffix = if ($ForEmulator) { '-emulator' } else { '' }
  $target = Join-Path $installer "DrDerma-$version$suffix.apk"
  Copy-Item 'android\app\build\outputs\apk\release\app-release.apk' $target -Force

  $tools = Get-ChildItem (Join-Path $AndroidSdk 'build-tools') -Directory | Sort-Object Name | Select-Object -Last 1
  & (Join-Path $tools.FullName 'apksigner.bat') verify $target
  Assert-Ok 'Checking the signature'
  Write-Host ("Ready: {0} ({1:N1} MB)" -f $target, ((Get-Item $target).Length / 1MB)) -ForegroundColor Green
} finally {
  Pop-Location
  Remove-Item Env:DRDERMA_STORE_PASSWORD -ErrorAction SilentlyContinue
}
