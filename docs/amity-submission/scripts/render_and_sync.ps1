$ErrorActionPreference = "Stop"
$baseDir = "D:\gramschool-flow\docs\amity-submission"
$docxPath = Join-Path $baseDir "Gram_School_Synopsis_Amity_AIIT.docx"
$docPdfPath = Join-Path $baseDir "Gram_School_Synopsis_Amity_AIIT.pdf"
$pptxPath = Join-Path $baseDir "Gram_School_Presentation_Amity_AIIT.pptx"
$pptPdfPath = Join-Path $baseDir "Gram_School_Presentation_Amity_AIIT.pdf"
$officialPptxPath = Join-Path $baseDir "Gram_School_Official_Amity_PPT.pptx"
$officialPptPdfPath = Join-Path $baseDir "Gram_School_Official_Amity_PPT.pdf"
$previewDir = Join-Path $baseDir "assets\ppt_preview"
$officialPreviewDir = Join-Path $baseDir "assets\ppt_preview_official"
$pageMapPath = Join-Path $baseDir "assets\page_map.json"

New-Item -ItemType Directory -Force -Path $previewDir | Out-Null
New-Item -ItemType Directory -Force -Path $officialPreviewDir | Out-Null

# 1. Measure exact page numbers in Word COM
$word = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $doc = $word.Documents.Open($docxPath, $false, $true)
    $doc.Repaginate()

    $targets = [ordered]@{
        "abstract" = "ABSTRACT"
        "lot"      = "LIST OF TABLES"
        "lof"      = "LIST OF FIGURES"
        "ch1"      = "CHAPTER 1"
        "ch2"      = "CHAPTER 2"
        "ch3"      = "CHAPTER 3"
        "ch4"      = "CHAPTER 4"
        "ch5"      = "CHAPTER 5"
        "ch6"      = "CHAPTER 6"
        "ch7"      = "CHAPTER 7"
        "ch8"      = "CHAPTER 8"
        "refs"     = "REFERENCES"
        "t1_1"     = "Table 1.1."
        "t2_1"     = "Table 2.1."
        "t3_1"     = "Table 3.1."
        "t4_1"     = "Table 4.1."
        "t4_2"     = "Table 4.2."
        "t5_1"     = "Table 5.1."
        "t5_2"     = "Table 5.2."
        "t6_1"     = "Table 6.1."
        "t6_2"     = "Table 6.2."
        "t7_1"     = "Table 7.1."
        "t8_1"     = "Table 8.1."
        "f1_1"     = "Fig. 1.1."
        "f4_1"     = "Fig. 4.1."
        "f4_2"     = "Fig. 4.2."
        "f4_3"     = "Fig. 4.3."
        "f4_4"     = "Fig. 4.4."
        "f4_5"     = "Fig. 4.5."
        "f7_1"     = "Fig. 7.1."
        "f7_2"     = "Fig. 7.2."
        "f7_3"     = "Fig. 7.3."
        "f7_4"     = "Fig. 7.4."
        "f7_5"     = "Fig. 7.5."
        "f7_6"     = "Fig. 7.6."
    }

    $found = @{}
    foreach ($p in $doc.Paragraphs) {
        $t = $p.Range.Text.Trim()
        if ($t -eq "") { continue }
        foreach ($kv in $targets.GetEnumerator()) {
            if (-not $found.ContainsKey($kv.Key)) {
                if ($t -eq $kv.Value -or $t.StartsWith($kv.Value)) {
                    # Skip TOC/LOT/LOF table rows (they sit inside tables, paragraphs in tables have Information(12) == true)
                    $inTable = $p.Range.Information(12)
                    if (-not $inTable) {
                        $pg = [int]$p.Range.Information(3) # wdActiveEndPageNumber = 3
                        $found[$kv.Key] = "$pg"
                    }
                }
            }
        }
    }

    $totalPages1 = $doc.ComputeStatistics(2) # wdStatisticPages = 2
    Write-Output "Pass 1 Total DOCX Pages: $totalPages1"
    $found | ConvertTo-Json | Set-Content -Path $pageMapPath -Encoding UTF8
    $doc.Close($false)
} finally {
    if ($word) { $word.Quit(); [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null }
}

# 2. Rebuild DOCX with 100% exact page numbers stamped into TOC / LOT / LOF
uv run --python 3.12 --with python-docx --with Pillow python "$baseDir\scripts\build_synopsis_docx.py"

# 3. Export final DOCX -> print-ready PDF via Word COM
$word2 = $null
try {
    $word2 = New-Object -ComObject Word.Application
    $word2.Visible = $false
    $word2.DisplayAlerts = 0
    $doc2 = $word2.Documents.Open($docxPath, $false, $true)
    $doc2.Repaginate()
    $finalPages = $doc2.ComputeStatistics(2)
    $doc2.ExportAsFixedFormat($docPdfPath, 17) # wdExportFormatPDF = 17
    Write-Output "Final DOCX/PDF Total Pages: $finalPages"
    $doc2.Close($false)
} finally {
    if ($word2) { $word2.Quit(); [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word2) | Out-Null }
}

# 4. Export PPTX -> PNG slides + PDF via PowerPoint COM
$pptApp = $null
try {
    $pptApp = New-Object -ComObject PowerPoint.Application
    if (Test-Path $pptxPath) {
        $pres = $pptApp.Presentations.Open($pptxPath, $true, $false, $false) # ReadOnly=true, Untitled=false, WithWindow=false
        $slideCount = $pres.Slides.Count
        for ($i = 1; $i -le $slideCount; $i++) {
            $outPng = Join-Path $previewDir ("slide_{0:D2}.png" -f $i)
            $pres.Slides.Item($i).Export($outPng, "PNG", 1600, 900)
        }
        $pres.SaveAs($pptPdfPath, 32) # ppSaveAsPDF = 32
        Write-Output "Exported $slideCount Presentation PPTX slides to PNG and PDF."
        $pres.Close()
    }
    if (Test-Path $officialPptxPath) {
        $pres2 = $pptApp.Presentations.Open($officialPptxPath, $true, $false, $false)
        $slideCount2 = $pres2.Slides.Count
        for ($i = 1; $i -le $slideCount2; $i++) {
            $outPng2 = Join-Path $officialPreviewDir ("slide_{0:D2}.png" -f $i)
            $pres2.Slides.Item($i).Export($outPng2, "PNG", 1600, 900)
        }
        $pres2.SaveAs($officialPptPdfPath, 32)
        Write-Output "Exported $slideCount2 Official Amity PPTX slides to PNG and PDF."
        $pres2.Close()
    }
} finally {
    if ($pptApp) { $pptApp.Quit(); [System.Runtime.InteropServices.Marshal]::ReleaseComObject($pptApp) | Out-Null }
}
