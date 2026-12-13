param(
  [int]$Port = 8787
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Web.Extensions

$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$dataDir = Join-Path $root 'data'
$dbPath = Join-Path $dataDir 'guias.db.json'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$jsonSerializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$jsonSerializer.MaxJsonLength = 10485760

if (-not (Test-Path -LiteralPath $dataDir)) {
  New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
}

if (-not (Test-Path -LiteralPath $dbPath)) {
  [System.IO.File]::WriteAllText($dbPath, '[]', $utf8NoBom)
}

$mimeTypes = @{
  '.html'        = 'text/html; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.png'         = 'image/png'
  '.svg'         = 'image/svg+xml'
  '.ico'         = 'image/x-icon'
}

function Read-Database {
  $list = New-Object System.Collections.ArrayList
  if (-not (Test-Path -LiteralPath $dbPath)) {
    return ,$list
  }
  $raw = [System.IO.File]::ReadAllText($dbPath, $utf8NoBom).Trim()
  if ([string]::IsNullOrWhiteSpace($raw)) {
    return ,$list
  }
  try {
    $parsed = $jsonSerializer.DeserializeObject($raw)
    if ($null -ne $parsed) {
      foreach ($item in @($parsed)) {
        if ($null -ne $item -and ($item['number'] -match '^\d{10}$')) {
          [void]$list.Add(@{
            id        = [string]$item['id']
            number    = [string]$item['number']
            createdAt = [string]$item['createdAt']
            copied    = [bool]$item['copied']
            copiedAt  = if ($null -ne $item['copiedAt']) { [string]$item['copiedAt'] } else { $null }
          })
        }
      }
    }
  } catch {
    return ,(New-Object System.Collections.ArrayList)
  }
  return ,$list
}

function Save-Database {
  param([System.Collections.ArrayList]$List)

  $tmpPath = "$dbPath.tmp"
  $json = $jsonSerializer.Serialize($List.ToArray())
  [System.IO.File]::WriteAllText($tmpPath, $json, $utf8NoBom)
  Move-Item -LiteralPath $tmpPath -Destination $dbPath -Force
}

function Send-JsonResponse {
  param(
    [System.Net.HttpListenerResponse]$Response,
    [int]$StatusCode,
    [object]$Payload
  )
  $Response.StatusCode = $StatusCode
  $Response.ContentType = 'application/json; charset=utf-8'
  $Response.Headers.Add('Cache-Control', 'no-store')
  $json = $jsonSerializer.Serialize($Payload)
  $bytes = $utf8NoBom.GetBytes($json)
  $Response.ContentLength64 = $bytes.Length
  $Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $Response.Close()
}

function Read-JsonBody {
  param([System.Net.HttpListenerRequest]$Request)
  if (-not $Request.HasEntityBody) {
    return $null
  }
  $reader = New-Object System.IO.StreamReader($Request.InputStream, $utf8NoBom)
  try {
    $text = $reader.ReadToEnd()
  } finally {
    $reader.Close()
  }
  if ([string]::IsNullOrWhiteSpace($text)) {
    return $null
  }
  return $jsonSerializer.DeserializeObject($text)
}

function Handle-ApiRequest {
  param(
    [System.Net.HttpListenerRequest]$Request,
    [System.Net.HttpListenerResponse]$Response
  )

  $Response.Headers.Add('Access-Control-Allow-Origin', '*')
  $Response.Headers.Add('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
  $Response.Headers.Add('Access-Control-Allow-Headers', 'Content-Type, apikey, Authorization')

  $method = $Request.HttpMethod.ToUpperInvariant()
  if ($method -eq 'OPTIONS') {
    $Response.StatusCode = 204
    $Response.Close()
    return
  }

  $path = $Request.Url.AbsolutePath.TrimEnd('/')

  if ($path -eq '/api/health' -and $method -eq 'GET') {
    $items = Read-Database
    Send-JsonResponse -Response $Response -StatusCode 200 -Payload @{
      ok     = $true
      engine = 'local-json-db'
      total  = $items.Count
    }
    return
  }

  if ($path -eq '/api/guias') {
    if ($method -eq 'GET') {
      $items = Read-Database
      Send-JsonResponse -Response $Response -StatusCode 200 -Payload @{
        ok    = $true
        items = $items.ToArray()
      }
      return
    }

    if ($method -eq 'POST') {
      try {
        $body = Read-JsonBody -Request $Request
      } catch {
        Send-JsonResponse -Response $Response -StatusCode 400 -Payload @{ ok = $false; error = 'JSON inválido.' }
        return
      }

      $number = if ($null -ne $body -and $body.ContainsKey('number') -and $null -ne $body['number']) {
        ([string]$body['number']).Trim()
      } else {
        ''
      }

      if (-not ($number -match '^\d{10}$')) {
        Send-JsonResponse -Response $Response -StatusCode 400 -Payload @{ ok = $false; error = 'La guía debe tener exactamente 10 dígitos numéricos.' }
        return
      }

      $items = Read-Database
      foreach ($existing in $items) {
        if ($existing['number'] -eq $number) {
          Send-JsonResponse -Response $Response -StatusCode 409 -Payload @{ ok = $false; error = "La guía $number ya está registrada en la base de datos." }
          return
        }
      }

      $id = if ($body.ContainsKey('id') -and -not [string]::IsNullOrWhiteSpace([string]$body['id'])) {
        [string]$body['id']
      } else {
        ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds().ToString()) + '-' + ([Guid]::NewGuid().ToString('N').Substring(0, 6))
      }

      $createdAt = if ($body.ContainsKey('createdAt') -and -not [string]::IsNullOrWhiteSpace([string]$body['createdAt'])) {
        [string]$body['createdAt']
      } else {
        [DateTime]::UtcNow.ToString('o')
      }

      $copied = if ($body.ContainsKey('copied') -and $null -ne $body['copied']) { [bool]$body['copied'] } else { $false }
      $copiedAt = if ($body.ContainsKey('copiedAt') -and $null -ne $body['copiedAt']) { [string]$body['copiedAt'] } else { $null }

      $newItem = @{
        id        = $id
        number    = $number
        createdAt = $createdAt
        copied    = $copied
        copiedAt  = $copiedAt
      }

      $items.Insert(0, $newItem)
      Save-Database -List $items

      Send-JsonResponse -Response $Response -StatusCode 201 -Payload @{
        ok   = $true
        item = $newItem
      }
      return
    }

    if ($method -eq 'DELETE') {
      $empty = New-Object System.Collections.ArrayList
      Save-Database -List $empty
      Send-JsonResponse -Response $Response -StatusCode 200 -Payload @{ ok = $true }
      return
    }

    Send-JsonResponse -Response $Response -StatusCode 405 -Payload @{ ok = $false; error = 'Método no permitido.' }
    return
  }

  if ($path -match '^/api/guias/([^/]+)$') {
    $targetKey = [Uri]::UnescapeDataString($Matches[1])
    $items = Read-Database

    if ($method -eq 'PATCH') {
      $found = $null
      foreach ($item in $items) {
        if ($item['number'] -eq $targetKey -or $item['id'] -eq $targetKey) {
          $found = $item
          break
        }
      }

      if ($null -eq $found) {
        Send-JsonResponse -Response $Response -StatusCode 404 -Payload @{ ok = $false; error = 'Guía no encontrada.' }
        return
      }

      $body = $null
      try { $body = Read-JsonBody -Request $Request } catch { $body = $null }
      $found['copied'] = if ($null -ne $body -and $body.ContainsKey('copied') -and $null -ne $body['copied']) { [bool]$body['copied'] } else { $true }
      $found['copiedAt'] = if ($null -ne $body -and $body.ContainsKey('copiedAt') -and -not [string]::IsNullOrWhiteSpace([string]$body['copiedAt'])) {
        [string]$body['copiedAt']
      } else {
        [DateTime]::UtcNow.ToString('o')
      }

      Save-Database -List $items
      Send-JsonResponse -Response $Response -StatusCode 200 -Payload @{ ok = $true; item = $found }
      return
    }

    if ($method -eq 'DELETE') {
      $remaining = New-Object System.Collections.ArrayList
      $removed = $false
      foreach ($item in $items) {
        if (-not $removed -and ($item['id'] -eq $targetKey -or $item['number'] -eq $targetKey)) {
          $removed = $true
          continue
        }
        [void]$remaining.Add($item)
      }

      if (-not $removed) {
        Send-JsonResponse -Response $Response -StatusCode 404 -Payload @{ ok = $false; error = 'Guía no encontrada.' }
        return
      }

      Save-Database -List $remaining
      Send-JsonResponse -Response $Response -StatusCode 200 -Payload @{ ok = $true }
      return
    }
  }

  Send-JsonResponse -Response $Response -StatusCode 404 -Payload @{ ok = $false; error = 'Endpoint no encontrado.' }
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "Servidor y Base de Datos Guías Zoom activos en $prefix"
Write-Host "Archivo de base de datos: $dbPath"
Write-Host "Presiona Ctrl+C para detener."

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $request = $context.Request
    $response = $context.Response

    if ($request.Url.AbsolutePath.StartsWith('/api/', [System.StringComparison]::OrdinalIgnoreCase)) {
      try {
        Handle-ApiRequest -Request $request -Response $response
      } catch {
        try {
          Send-JsonResponse -Response $response -StatusCode 500 -Payload @{ ok = $false; error = $_.Exception.Message }
        } catch {}
      }
      continue
    }

    $rawPath = $request.Url.AbsolutePath.TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($rawPath)) {
      $rawPath = 'index.html'
    }

    $safeRelative = $rawPath.Replace('/', [System.IO.Path]::DirectorySeparatorChar)
    $candidatePath = [System.IO.Path]::GetFullPath((Join-Path $root $safeRelative))

    if (-not $candidatePath.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $candidatePath -PathType Leaf)) {
      $response.StatusCode = 404
      $bytes = $utf8NoBom.GetBytes('404 Not Found')
      $response.OutputStream.Write($bytes, 0, $bytes.Length)
      $response.Close()
      continue
    }

    $ext = [System.IO.Path]::GetExtension($candidatePath).ToLowerInvariant()
    $response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
    $response.Headers.Add('Cache-Control', 'no-cache')

    $bytes = [System.IO.File]::ReadAllBytes($candidatePath)
    $response.ContentLength64 = $bytes.Length
    $response.OutputStream.Write($bytes, 0, $bytes.Length)
    $response.Close()
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
