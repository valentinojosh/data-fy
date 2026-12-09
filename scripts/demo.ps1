[CmdletBinding()]
param(
    [string]$Jar = (Join-Path $PSScriptRoot '../target/DataFy-0.0.1-SNAPSHOT.jar'),
    [string]$Frontend = (Join-Path $PSScriptRoot '../src/main/ui/build'),
    [ValidateRange(1024, 65535)][int]$Port = 8765,
    [string]$Java = 'java'
)

$ErrorActionPreference = 'Stop'
$jarPath = (Resolve-Path -LiteralPath $Jar).ProviderPath
$uiPath = (Resolve-Path -LiteralPath $Frontend).ProviderPath
if (-not (Test-Path -LiteralPath (Join-Path $uiPath 'index.html') -PathType Leaf)) {
    throw 'Build the demo frontend before launching Datafy.'
}

$staticLocation = [Uri]::new($uiPath + [IO.Path]::DirectorySeparatorChar).AbsoluteUri
$jvm = @(
    '-Dhttp.proxyHost=127.0.0.1', '-Dhttp.proxyPort=1', '-Dhttps.proxyHost=127.0.0.1',
    '-Dhttps.proxyPort=1', '-Dhttp.nonProxyHosts=127.0.0.1|localhost'
)
Write-Host "Datafy demonstration at http://127.0.0.1:$Port/"
& $Java @jvm -jar $jarPath '--spring.profiles.active=demo' "--server.port=$Port" "--spring.web.resources.static-locations=$staticLocation"
exit $LASTEXITCODE
