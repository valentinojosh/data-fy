[CmdletBinding()]
param(
    [switch]$Prepare,
    [string]$Jar,
    [string]$Frontend,
    [ValidateRange(1024, 65535)][int]$Port = 8765,
    [string]$Java,
    [string]$Maven
)

$ErrorActionPreference = 'Stop'
$repo = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$artifactRoot = Join-Path $repo 'target/datafy-demo'
$jarName = 'DataFy-0.0.1-SNAPSHOT.jar'
. (Join-Path $PSScriptRoot 'demo-build.ps1')

try {
    $javaCommand = if ($Java) { $Java }
        elseif ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin/java.exe' }
        else { 'java.exe' }
    $javaPath = Get-DemoTool $javaCommand 'Java was not found. Install JDK 17 and set JAVA_HOME, or pass -Java.'
    if ($Prepare -or !$Jar -or !$Frontend) {
        $fingerprint = Get-SourceFingerprint
        $prepared = Join-Path $artifactRoot $fingerprint
    }
    if ($Prepare) {
        if ($Jar -or $Frontend) { throw 'Use -Prepare to build, or -Jar and -Frontend for a custom launch.' }
        Build-Demo $javaPath $fingerprint
        exit 0
    }

    if (!$Jar -or !$Frontend) {
        $manifest = Join-Path $prepared 'prepared.json'
        if (!(Test-Path -LiteralPath $manifest -PathType Leaf)) {
            throw 'There is no demo build for the current source. Run scripts\demo.cmd -Prepare first.'
        }
        $ready = Get-Content -Raw -LiteralPath $manifest | ConvertFrom-Json
        if ($ready.source -ne $fingerprint) { throw 'The demo build marker is stale. Run scripts\demo.cmd -Prepare.' }
    }
    if (!$Jar) {
        $Jar = Join-Path $prepared $jarName
        if (!(Test-Path -LiteralPath $Jar -PathType Leaf) -or (Get-DemoFileHash $Jar) -ne $ready.jar) {
            throw 'The prepared JAR is missing or changed. Run scripts\demo.cmd -Prepare.'
        }
    }
    if (!$Frontend) {
        $Frontend = Join-Path $prepared 'frontend'
        Assert-DemoFrontend $Frontend
        if ((Get-FrontendFingerprint $Frontend) -ne $ready.frontend) {
            throw 'The prepared frontend files changed. Run scripts\demo.cmd -Prepare.'
        }
    }

    $jarPath = (Resolve-Path -LiteralPath $Jar).ProviderPath
    $uiPath = (Resolve-Path -LiteralPath $Frontend).ProviderPath
    Assert-DemoJar $jarPath
    Assert-DemoFrontend $uiPath
    $probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $Port)
    try { $probe.Start() } catch { throw "Cannot listen on 127.0.0.1:$Port. Use an available -Port." }
    finally { $probe.Stop() }

    $staticLocation = [Uri]::new($uiPath + [IO.Path]::DirectorySeparatorChar).AbsoluteUri
    $jvm = @('-Dhttp.proxyHost=127.0.0.1','-Dhttp.proxyPort=1','-Dhttps.proxyHost=127.0.0.1',
        '-Dhttps.proxyPort=1','-Dhttp.nonProxyHosts=127.0.0.1|localhost')
    Write-Host "Datafy demonstration at http://127.0.0.1:$Port/"
    & $javaPath @jvm -jar $jarPath '--spring.profiles.active=demo' "--server.port=$Port" "--spring.web.resources.static-locations=$staticLocation"
    exit $LASTEXITCODE
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
