# Local Docker Desktop drill. No Compose project, exposed port or persistent volume.
param(
    [Parameter(Mandatory)][string]$Previous,
    [Parameter(Mandatory)][string]$Candidate
)
$ErrorActionPreference = 'Stop'
if ($env:DOCKER_HOST -or $env:DOCKER_CONTEXT) { throw 'Use a local Docker Desktop context.' }
$endpoint = docker context inspect --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -or $endpoint -notmatch '^npipe://') { throw 'Windows local engine required.' }

function Invoke-DrillDocker {
    & docker @args
    if ($LASTEXITCODE) { throw "Docker $($args[0]) failed" }
}
function Get-DrillImage([string]$tag) {
    if ($tag -notmatch '^deeksha:[a-f0-9]{7,40}$') { throw 'Expected deeksha:COMMIT' }
    Invoke-DrillDocker image inspect --format '{{.Id}}' $tag
}
$good = Get-DrillImage $Previous
$next = Get-DrillImage $Candidate
if ($good -eq $next) { throw 'Use two different builds.' }
$net = 'deeksha-drill-' + [guid]::NewGuid().ToString('N')
$secret = [guid]::NewGuid().ToString('N')
$limits = @('--network', $net, '--cpus', '0.5', '--pull=never')
$probe = @'
const origin = process.env.ORIGIN;
const password = process.env.INVITE;
const path = process.argv[2];
const url = 'http://127.0.0.1:3000/';
for (let i = 0; i < 60; i++) {
  const r = await fetch(url, {signal: AbortSignal.timeout(1000)}).catch(() => null);
  if (r?.ok) break;
  await new Promise(resolve => setTimeout(resolve, 250));
}
const response = await fetch(url + path, {
  method: 'POST', headers: {origin, 'Content-Type':'application/json'},
  body: JSON.stringify({name:'drill', password, invite:password}),
  signal: AbortSignal.timeout(5000)
});
if (!response.ok || !response.headers.has('set-cookie')) throw Error(path + ' failed');
'@
function Start-DrillApp([string]$image) {
    Invoke-DrillDocker run -d @limits --memory 256m -e "INVITE=$secret" -e ORIGIN=https://drill.invalid -e "DATABASE_URL=postgres://deeksha:$secret@db/deeksha" $image
}
function Test-DrillLogin([string]$action) {
    $probe | docker exec -i $app node --input-type=module - $action
    if ($LASTEXITCODE) { throw "Application $action failed" }
}
$clock = [Diagnostics.Stopwatch]::StartNew()
$app = $null
$db = $null
$networkId = Invoke-DrillDocker network create --internal $net
try {
    $db = Invoke-DrillDocker run -d @limits --memory 384m --network-alias db --tmpfs /var/lib/postgresql/data -e POSTGRES_USER=deeksha -e "POSTGRES_PASSWORD=$secret" postgres:17-alpine
    $app = Start-DrillApp $good
    Test-DrillLogin join
    Write-Output 'Baseline created a synthetic account'
    Invoke-DrillDocker rm -f $app | Out-Null
    $app = Start-DrillApp $next
    Test-DrillLogin login
    Write-Output 'Candidate read the same account'
    # Inject a crash after startup so the previous app must tolerate the new schema.
    Invoke-DrillDocker kill $app | Out-Null
    if ((Invoke-DrillDocker inspect -f '{{.State.Running}}' $app) -ne 'false') { throw 'Crash not observed' }
    $start = $clock.ElapsedMilliseconds
    Invoke-DrillDocker rm $app | Out-Null
    $app = Start-DrillApp $good
    Test-DrillLogin login
    Write-Output "PASS previous image accepted the same account after rollback in $($clock.ElapsedMilliseconds - $start) ms"
} finally {
    foreach ($id in @($app,$db)) {
        if ($id -match '^[a-f0-9]{64}$') { docker rm -fv $id | Out-Null }
    }
    docker network rm $networkId | Out-Null
}
