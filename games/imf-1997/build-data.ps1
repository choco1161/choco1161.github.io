# data.js 다시 만들기 (분기말 기준, 1996년 4분기 ~ 2026년 4분기)
# 사용법: powershell -File build-data.ps1 <받은파일폴더>
#  Yahoo 월봉 json: y_%5EKS11.json, y_%5EGSPC.json, y_GC%3DF.json, y_KRW%3DX.json
#   (query1.finance.yahoo.com/v8/finance/chart/SYM?interval=1mo&period1=852076800&period2=1797000000)
#  서울 아파트: 저장소의 data/realestate/kb.json (KB 매매가격지수, 2000-01부터 월별)
#  금리·물가: macro/rates-30y/data.js 의 연말 기준금리(krRate, usRate)와 IMF 물가(IMF_CPI.KOR)
#  Yahoo·KB에 없는 앞부분(환율 2003년 3분기까지, 금 2000년 6월까지, 서울 아파트 1999년까지)과
#  1997~1999년 예금 금리는 아래 HAND 표의 분기말 근사치를 씁니다.
param([string]$dl = (Join-Path $PSScriptRoot "dl"))
$root = Split-Path (Split-Path $PSScriptRoot)
$ci = [Globalization.CultureInfo]::InvariantCulture

function YahooM($sym) {
  $j = Get-Content (Join-Path $dl "y_$sym.json") -Raw | ConvertFrom-Json
  $r = $j.chart.result[0]; $h = @{}
  for ($i = 0; $i -lt $r.timestamp.Count; $i++) {
    $c = $r.indicators.quote[0].close[$i]; if ($c -eq $null) { continue }
    $dt = [DateTimeOffset]::FromUnixTimeSeconds([long]$r.timestamp[$i]).UtcDateTime.AddHours(12)
    $h[$dt.ToString('yyyy-MM')] = [double]$c
  }
  return $h
}
# 월봉이 빠진 달은 앞뒤 가장 가까운 달 값으로 채움
function Pick($h, $y, $mo) { foreach ($off in 0,-1,1,-2,2) { $dt = (Get-Date -Year $y -Month $mo -Day 15).AddMonths($off); $k = $dt.ToString('yyyy-MM'); if ($h.ContainsKey($k)) { return $h[$k] } }; return $null }
$kospi = YahooM '%5EKS11'; $spx = YahooM '%5EGSPC'; $gold = YahooM 'GC%3DF'; $krw = YahooM 'KRW%3DX'
# 2025년부터는 저장소의 일별 종가(data/markets, data/fx)로 분기말 값을 덮어씀
$mk = (Get-Content (Join-Path $root "data\markets\markets.json") -Raw -Encoding utf8 | ConvertFrom-Json).series
$fxd = (Get-Content (Join-Path $root "data\fx\fx.json") -Raw -Encoding utf8 | ConvertFrom-Json).series.USD
function DailyQE($d, $c, $key) { $v = $null; for ($i = 0; $i -lt $d.Count; $i++) { if ($d[$i].Substring(0,7) -le $key -and $c[$i] -ne $null) { $v = [double]$c[$i] } }; return $v }
$kb = (Get-Content (Join-Path $root "data\realestate\kb.json") -Raw -Encoding utf8 | ConvertFrom-Json).px.'서울'

# rates-30y/data.js 에서 연말 금리와 물가 읽기
$md = Get-Content (Join-Path $root "macro\rates-30y\data.js") -Raw -Encoding utf8
function Arr($name) { $m = [regex]::Match($md, "$name\s*:\s*\[([^\]]*)\]"); return $m.Groups[1].Value.Split(',') | ForEach-Object { [double]::Parse($_.Trim(), $ci) } }
$years = [regex]::Match($md, 'MACRO_YEARS\s*=\s*\[([^\]]*)\]').Groups[1].Value.Split(',') | ForEach-Object { [int]$_ }
$krRate = Arr 'krRate'; $usRate = Arr 'usRate'
$cpiJson = [regex]::Match($md, 'KOR:\s*(\{[^}]*\})').Groups[1].Value | ConvertFrom-Json

# 분기말 근사치 (Yahoo·KB 이전 구간)
$HAND = @{
  fx   = @{ '1996-12'=844; '1997-03'=897; '1997-06'=888; '1997-09'=914; '1997-12'=1695; '1998-03'=1383; '1998-06'=1373; '1998-09'=1373; '1998-12'=1206;
            '1999-03'=1230; '1999-06'=1157; '1999-09'=1198; '1999-12'=1136; '2000-03'=1106; '2000-06'=1115; '2000-09'=1115; '2000-12'=1267;
            '2001-03'=1327; '2001-06'=1300; '2001-09'=1300; '2001-12'=1313; '2002-03'=1326; '2002-06'=1200; '2002-09'=1225; '2002-12'=1186;
            '2003-03'=1254; '2003-06'=1193; '2003-09'=1150 }
  gold = @{ '1996-12'=369; '1997-03'=351; '1997-06'=334; '1997-09'=332; '1997-12'=290; '1998-03'=301; '1998-06'=296; '1998-09'=294; '1998-12'=288;
            '1999-03'=280; '1999-06'=262; '1999-09'=299; '1999-12'=290; '2000-03'=278; '2000-06'=288 }
  apt  = @{ '1996-12'=99.5; '1997-03'=100; '1997-06'=101; '1997-09'=102; '1997-12'=101; '1998-03'=96; '1998-06'=90; '1998-09'=87; '1998-12'=86;
            '1999-03'=89; '1999-06'=92; '1999-09'=95; '1999-12'=97 }
  # 정기예금 연 금리(%) 근사치: 그 분기 동안 받는 이자
  dep  = @{ '1997-03'=11.5; '1997-06'=11.5; '1997-09'=11.8; '1997-12'=13; '1998-03'=20; '1998-06'=17; '1998-09'=12; '1998-12'=9;
            '1999-03'=7; '1999-06'=6.5; '1999-09'=6.5; '1999-12'=6.5 }
}
function YearEnd($arr, $y) { $i = [Array]::IndexOf($years, $y); if ($i -lt 0) { return $arr[0] }; return $arr[$i] }
function Interp($arr, $y, $q) { $a = YearEnd $arr ($y - 1); $b = YearEnd $arr $y; return $a + ($b - $a) * $q / 4 }

$rows = New-Object System.Collections.ArrayList; $aptScale = $null
for ($y = 1996; $y -le 2026; $y++) {
  foreach ($q in 1..4) {
    if ($y -eq 1996 -and $q -lt 4) { continue }
    $mo = $q * 3; $key = '{0}-{1:00}' -f $y, $mo
    $fx = if ($HAND.fx.ContainsKey($key)) { $HAND.fx[$key] } else { Pick $krw $y $mo }
    $g = if ($HAND.gold.ContainsKey($key)) { $HAND.gold[$key] } else { Pick $gold $y $mo }
    $kosV = [double](Pick $kospi $y $mo); $spxV = [double](Pick $spx $y $mo)
    if ($y -ge 2025) { $kosV = DailyQE $mk.KOSPI.d $mk.KOSPI.c $key; $spxV = DailyQE $mk.SP500.d $mk.SP500.c $key; $g = DailyQE $mk.GOLD.d $mk.GOLD.c $key; $fx = DailyQE $fxd.d $fxd.c $key }
    $kbIdx = ($y - 2000) * 12 + $mo - 1
    if ($HAND.apt.ContainsKey($key)) { $apt = $HAND.apt[$key] }
    else {
      if ($aptScale -eq $null) { $aptScale = $HAND.apt['1999-12'] / $kb[0] }   # 1999년 말 = 2000년 1월 KB로 잇기
      $apt = $kb[[Math]::Min($kbIdx, $kb.Count - 1)] * $aptScale
    }
    $dep = if ($HAND.dep.ContainsKey($key)) { $HAND.dep[$key] } elseif ($y -ge 2000) { (Interp $krRate $y $q) + 1.2 } else { 0 }
    $usd = if ($y -ge 1997) { [Math]::Max(0.05, (Interp $usRate $y $q) - 0.5) } else { 0 }
    [void]$rows.Add([pscustomobject]@{ k = "$y" + "Q$q"; fx = [Math]::Round($fx, 1); kospi = [Math]::Round($kosV, 2); spx = [Math]::Round($spxV, 2)
      gold = [Math]::Round($g, 1); apt = [Math]::Round($apt, 2); dep = [Math]::Round($dep, 2); usd = [Math]::Round($usd, 2); cpi = [double]$cpiJson."$y" })
  }
}
# 1996년 4분기 S&P는 1997년 1월 값으로 채움(2007년 전에는 잠겨 있어 쓰이지 않음)
if (-not $rows[0].spx) { $rows[0].spx = [Math]::Round($spx['1997-01'], 2) }
$bad = $rows | Where-Object { -not $_.fx -or -not $_.kospi -or -not $_.gold -or -not $_.apt }
if ($bad) { Write-Error ("빈 값: " + (($bad | ForEach-Object k) -join ',')); exit 1 }

$cols = 'k','fx','kospi','spx','gold','apt','dep','usd','cpi'
$sb = New-Object Text.StringBuilder
[void]$sb.AppendLine("// 자동 생성(build-data.ps1). 분기말 기준 1996Q4~2026Q4. 출처: Yahoo Finance 월봉(코스피·S&P500·금·원달러, 2025년부터는 data/markets·data/fx 일별 종가), KB 서울 아파트 매매가격지수, rates-30y 기준금리·IMF 물가")
[void]$sb.AppendLine("// 1997~2003년 일부 환율·금값·1999년 이전 서울 아파트·1997~1999년 예금 금리는 분기말 근사치. apt는 1997Q1=100 기준 지수, dep·usd는 그 분기 동안의 연 이자율(%)")
[void]$sb.AppendLine("const IMF_COLS = " + (($cols | ForEach-Object { "'$_'" }) -join ',' | ForEach-Object { "[$_]" }) + ";")
[void]$sb.AppendLine("const IMF_ROWS = [")
foreach ($r in $rows) {
  $vals = $cols | ForEach-Object { if ($_ -eq 'k') { "'" + $r.k + "'" } else { ([double]$r.$_).ToString($ci) } }
  [void]$sb.AppendLine("  [" + ($vals -join ',') + "],")
}
[void]$sb.AppendLine("];")
[IO.File]::WriteAllText((Join-Path $PSScriptRoot "data.js"), $sb.ToString(), (New-Object Text.UTF8Encoding($false)))
"rows: $($rows.Count)  first: $($rows[0].k)  last: $($rows[$rows.Count-1].k)"
