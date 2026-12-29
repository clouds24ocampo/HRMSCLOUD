# Uses Microsoft PowerPoint to make the PDF from the .pptx.
$ErrorActionPreference = "Stop"
$dir = Join-Path (Split-Path $PSScriptRoot -Parent) "public\presentation"
$app = New-Object -ComObject PowerPoint.Application
$wasOpen = $app.Presentations.Count
$deck = $app.Presentations.Open((Join-Path $dir "Quantum-Cloud-HRMS-Presentation.pptx"), $true, $false, $false)
try {
  $deck.SaveAs((Join-Path $dir "Quantum-Cloud-HRMS-Presentation.pdf"), 32)
} finally {
  $deck.Close()
  if ($wasOpen -eq 0) { $app.Quit() }
}
