$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$tools = "$sdk\build-tools\36.0.0"
$api = "$sdk\platforms\android-36\android.jar"
function Invoke-BuildTool([string]$Tool) {
    & $Tool @args
    if ($LASTEXITCODE -ne 0) { throw "$Tool failed with code $LASTEXITCODE" }
}
Invoke-BuildTool npm.cmd run build
$work = Join-Path $env:TEMP ("carta-" + [guid]::NewGuid().ToString())
$assets = "$work\assets"
New-Item -ItemType Directory -Path "$work\classes",$assets | Out-Null
try {
    Copy-Item dist\* $assets -Recurse
    $html = [IO.File]::ReadAllText("$assets\index.html")
    $viewport = '<script>function fit(){const w=Math.max(960,Math.round(640*screen.width/screen.height));document.querySelector("meta[name=viewport]").content="width="+w}fit();window.addEventListener("orientationchange",()=>setTimeout(fit,250));</script>'
    [IO.File]::WriteAllText("$assets\index.html",$html.Replace('</head>',"$viewport</head>"),[Text.UTF8Encoding]::new($false))
    Invoke-BuildTool javac -encoding UTF-8 --release 11 -classpath $api -d "$work\classes" android/CartaActivity.java
    Invoke-BuildTool jar cf "$work\app.jar" -C "$work\classes" .
    Invoke-BuildTool "$tools\d8.bat" --min-api 26 --lib $api --output $work "$work\app.jar"
    Invoke-BuildTool "$tools\aapt.exe" package -f -M android/AndroidManifest.xml -S android/res -A $assets -I $api -F "$work\raw.apk"
    Invoke-BuildTool jar uf "$work\raw.apk" -C $work classes.dex
    Invoke-BuildTool "$tools\zipalign.exe" -f -p 4 "$work\raw.apk" "$work\aligned.apk"
    $key = "$HOME\.android\carta-release.p12"
    $secret = "$key.dpapi"
    if (!(Test-Path $key) -and !(Test-Path $secret)) {
        New-Item -ItemType Directory -Force "$HOME\.android" | Out-Null
        $bytes = New-Object byte[] 32
        [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        $env:CARTA_SIGN = [Convert]::ToBase64String($bytes)
        ConvertTo-SecureString $env:CARTA_SIGN -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $secret
    }
    $env:CARTA_SIGN = [Net.NetworkCredential]::new('',(Get-Content $secret | ConvertTo-SecureString)).Password
    if (!(Test-Path $key)) {
        Invoke-BuildTool keytool -genkeypair -keystore $key -storetype PKCS12 '-storepass:env' CARTA_SIGN -alias carta -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Carta"
    }
    Invoke-BuildTool "$tools\apksigner.bat" sign --ks $key --ks-pass env:CARTA_SIGN --v4-signing-enabled false --out Carta.apk "$work\aligned.apk"
    Invoke-BuildTool "$tools\apksigner.bat" verify --verbose Carta.apk
} finally {
    Remove-Item Env:CARTA_SIGN -ErrorAction SilentlyContinue
    if ((Resolve-Path $work).Path -eq $work -and (Split-Path $work) -eq $env:TEMP -and (Split-Path $work -Leaf) -match '^carta-[a-f0-9-]{36}$') {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
}
