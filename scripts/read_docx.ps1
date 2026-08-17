Add-Type -AssemblyName System.IO.Compression.FileSystem
$fs = [System.IO.File]::Open("Voyage_Vulnerability_Assessment_Report (1).docx", [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
$zip = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Read)
$entry = $zip.GetEntry("word/document.xml")
$reader = New-Object System.IO.StreamReader($entry.Open())
$text = $reader.ReadToEnd()
$reader.Close()
$zip.Dispose()
$fs.Dispose()

# Remove XML tags
$clean = [System.Text.RegularExpressions.Regex]::Replace($text, "<[^>]+>", " ")
$clean = [System.Text.RegularExpressions.Regex]::Replace($clean, "\s+", " ")
Write-Output $clean
