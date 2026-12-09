function Get-DemoTool($Name, $Help) {
    $tool = Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (!$tool) { throw $Help }
    return $tool.Source
}

function Get-DemoFileHash($Path) {
    $hasher = [Security.Cryptography.SHA256]::Create()
    $file = [IO.File]::OpenRead($Path)
    try {
        return [BitConverter]::ToString($hasher.ComputeHash($file)).Replace('-', '')
    } finally {
        $file.Dispose()
        $hasher.Dispose()
    }
}

function Get-Fingerprint($Root, [string[]]$Files) {
    [Array]::Sort($Files, [StringComparer]::Ordinal)
    $rows = foreach ($path in $Files) {
        $hash = Get-DemoFileHash (Join-Path $Root $path)
        "$path $hash"
    }
    $hasher = [Security.Cryptography.SHA256]::Create()
    try {
        $bytes = $hasher.ComputeHash([Text.Encoding]::UTF8.GetBytes(($rows -join [char]10)))
        return [BitConverter]::ToString($bytes).Replace('-', '')
    } finally { $hasher.Dispose() }
}

function Get-RelativeFiles($Root, $Folders) {
    foreach ($folder in $Folders) {
        Get-ChildItem -LiteralPath (Join-Path $Root $folder) -Recurse -Force -File |
            ForEach-Object { $_.FullName.Substring($Root.Length + 1) }
    }
}

function Get-SourceFingerprint {
    $files = @('pom.xml','mvnw.cmd','.mvn/wrapper/maven-wrapper.properties','scripts/demo.ps1',
        'scripts/demo-build.ps1','src/main/ui/package.json','src/main/ui/package-lock.json')
    if (Test-Path -LiteralPath (Join-Path $repo '.mvn/wrapper/maven-wrapper.jar')) {
        $files += '.mvn/wrapper/maven-wrapper.jar'
    }
    $files += @(Get-RelativeFiles $repo @('src/main/java','src/main/resources','src/test',
        'src/main/ui/public','src/main/ui/src'))
    return Get-Fingerprint $repo $files
}

function Get-FrontendFingerprint($Root) {
    return Get-Fingerprint $Root @(Get-RelativeFiles $Root @('.'))
}

function Assert-DemoFrontend($Directory) {
    $index = Join-Path $Directory 'index.html'
    if (!(Test-Path -LiteralPath $index -PathType Leaf) -or
        (Get-Content -Raw -LiteralPath $index) -notmatch '<meta\s+name="?datafy-demo"?\s+content="?true"?\s*/?>') {
        throw 'The frontend is missing the synthetic build marker. Run scripts\demo.cmd -Prepare.'
    }
}

function Assert-DemoJar($Path) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead($Path)
    try {
        if (!$archive.GetEntry('BOOT-INF/classes/application-demo.properties') -or
            !$archive.GetEntry('BOOT-INF/classes/com/github/valentinojosh/datafy/demo/DemoController.class')) {
            throw 'The JAR does not contain the packaged demo backend. Run scripts\demo.cmd -Prepare.'
        }
    } finally { $archive.Dispose() }
}

function Remove-GeneratedDirectory($Path, $Parent) {
    if (!(Test-Path -LiteralPath $Path)) { return }
    $item = Get-Item -LiteralPath $Path -Force
    $parentItem = Get-Item -LiteralPath $Parent -Force
    if (!$item.PSIsContainer -or $item.Parent.FullName.TrimEnd([char]92) -ne $parentItem.FullName.TrimEnd([char]92) -or
        ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Refusing to remove an unexpected directory $Path"
    }
    Remove-Item -LiteralPath $item.FullName -Recurse -Force
}

function Get-DemoJdk($JavaPath) {
    # Resolve the real Java home even when PATH points to a Windows launcher shim.
    $ErrorActionPreference = 'Continue'
    $settings = (& $JavaPath -XshowSettings:properties -version 2>&1 | ForEach-Object { $_.ToString() }) -join [char]10
    $homeSetting = [regex]::Match($settings, '(?m)^\s*java\.home\s*=\s*(.+)$')
    if (!$homeSetting.Success -or $settings -notmatch '(?m)^\s*java\.specification\.version\s*=\s*17\s*$') {
        throw 'Preparing the demo requires JDK 17. Set JAVA_HOME or pass -Java.'
    }
    $jdk = $homeSetting.Groups[1].Value.Trim()
    if (!(Test-Path -LiteralPath (Join-Path $jdk 'bin/javac.exe'))) {
        throw 'Java 17 was found without javac. Set JAVA_HOME to a JDK 17 installation.'
    }
    return $jdk
}

function Build-Demo($JavaPath, $Fingerprint) {
    $jdk = Get-DemoJdk $JavaPath
    $node = Get-DemoTool 'node.exe' 'Install Node.js 22 or 24 with npm and reopen the terminal.'
    $npm = Get-DemoTool 'npm.cmd' 'npm.cmd was not found. Install Node.js with npm and reopen the terminal.'
    if ((& $node --version) -notmatch '^v(22|24)\.') {
        throw 'Use Node.js 22 or 24 to prepare the demonstration.'
    }
    $tempRoot = (Get-Item -LiteralPath ([IO.Path]::GetTempPath())).FullName
    $work = Join-Path $tempRoot ("datafy-" + [guid]::NewGuid().ToString('N').Substring(0,8))
    $backend = Join-Path $work 'server'
    $ui = Join-Path $work 'ui'
    $publish = $null

    try {
        [IO.Directory]::CreateDirectory((Join-Path $backend 'src/main')) | Out-Null
        [IO.Directory]::CreateDirectory($ui) | Out-Null
        [IO.Directory]::CreateDirectory((Join-Path $backend '.mvn/wrapper')) | Out-Null
        Copy-Item -LiteralPath (Join-Path $repo 'pom.xml'),(Join-Path $repo 'mvnw.cmd') -Destination $backend
        foreach ($file in @('maven-wrapper.properties','maven-wrapper.jar')) {
            $path = Join-Path $repo ".mvn/wrapper/$file"
            if (Test-Path -LiteralPath $path) {
                Copy-Item -LiteralPath $path -Destination (Join-Path $backend '.mvn/wrapper')
            }
        }
        Copy-Item -Recurse -LiteralPath (Join-Path $repo 'src/main/java'),(Join-Path $repo 'src/main/resources') -Destination (Join-Path $backend 'src/main')
        Copy-Item -Recurse -LiteralPath (Join-Path $repo 'src/test') -Destination (Join-Path $backend 'src')
        foreach ($item in @('src','public','package.json','package-lock.json')) {
            Copy-Item -Recurse -LiteralPath (Join-Path $repo "src/main/ui/$item") -Destination $ui
        }

        $env:JAVA_HOME = $jdk
        $mavenCommand = if ($Maven) {
            Get-DemoTool $Maven 'The supplied Maven executable could not be found.'
        } else { Join-Path $backend 'mvnw.cmd' }
        Push-Location -LiteralPath $backend
        try {
            & $mavenCommand --batch-mode verify
            if ($LASTEXITCODE -ne 0) { throw 'Maven verify failed. Check the test or dependency error above.' }
        } finally { Pop-Location }

        $env:REACT_APP_DEMO = 'true'
        $env:INLINE_RUNTIME_CHUNK = 'false'
        $env:GENERATE_SOURCEMAP = 'false'
        $env:BUILD_PATH = 'build'
        Push-Location -LiteralPath $ui
        try {
            & $npm ci --ignore-scripts --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { throw 'npm ci failed in the isolated build directory. Check the error above.' }
            & $npm run build
            if ($LASTEXITCODE -ne 0) { throw 'The synthetic React build failed. Check the error above.' }
        } finally { Pop-Location }

        $builtJar = Join-Path $backend "target/$jarName"
        $builtFrontend = Join-Path $ui 'build'
        Assert-DemoJar $builtJar
        Assert-DemoFrontend $builtFrontend
        if ((Get-SourceFingerprint) -ne $Fingerprint) { throw 'Source changed during preparation. Run preparation again.' }

        [IO.Directory]::CreateDirectory($artifactRoot) | Out-Null
        foreach ($path in @((Join-Path $repo 'target'), $artifactRoot)) {
            if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw "The demo output directory must be inside this checkout ($path)."
            }
        }
        $publish = Join-Path $artifactRoot ("prepare-" + [guid]::NewGuid().ToString('N'))
        [IO.Directory]::CreateDirectory($publish) | Out-Null
        Copy-Item -LiteralPath $builtJar -Destination $publish
        Copy-Item -Recurse -LiteralPath $builtFrontend -Destination (Join-Path $publish 'frontend')

        @{
            source = $Fingerprint
            jar = Get-DemoFileHash $builtJar
            frontend = Get-FrontendFingerprint $builtFrontend
        } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $publish 'prepared.json') -Encoding UTF8

        $output = Join-Path $artifactRoot $Fingerprint
        Remove-GeneratedDirectory $output $artifactRoot
        [IO.Directory]::Move($publish, $output)
        Write-Host "Prepared the demo in $output"
        Write-Host 'Run scripts\demo.cmd to launch it.'
    } finally {
        if ($publish) { Remove-GeneratedDirectory $publish $artifactRoot }
        Remove-GeneratedDirectory $work $tempRoot
    }
}
