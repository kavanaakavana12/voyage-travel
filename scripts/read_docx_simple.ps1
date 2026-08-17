Copy-Item 'Voyage_Vulnerability_Assessment_Report (1).docx' 'temp_doc.zip' -Force
Expand-Archive 'temp_doc.zip' 'temp_doc_dir' -Force
$content = Get-Content 'temp_doc_dir/word/document.xml' -Raw
$clean = $content -replace '<[^>]+>', ' ' -replace '\s+', ' '
$clean | Out-File 'temp_doc_text.txt' -Encoding utf8
Write-Output "Done! Output written to temp_doc_text.txt"
