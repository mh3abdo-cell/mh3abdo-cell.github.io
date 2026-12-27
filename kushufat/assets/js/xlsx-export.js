/* كشوفات المواقع — Client-side .xlsx Excel generator matching Mostafa's exact template (zero external dependencies) */
(function(){
  function xmlEsc(s){
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function colLetter(n){
    var s = "";
    while(n > 0){
      var m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  /* CRC32 table for ZIP */
  var CRC_TABLE = (function(){
    var t = new Uint32Array(256);
    for(var i = 0; i < 256; i++){
      var c = i;
      for(var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes){
    var c = 0xFFFFFFFF;
    for(var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function strToUtf8(str){
    return new TextEncoder().encode(str);
  }

  function makeZip(files){
    var localParts = [];
    var centralParts = [];
    var offset = 0;

    files.forEach(function(f){
      var nameBytes = strToUtf8(f.name);
      var dataBytes = typeof f.data === "string" ? strToUtf8(f.data) : f.data;
      var crc = crc32(dataBytes);
      var len = dataBytes.length;

      var lh = new Uint8Array(30 + nameBytes.length);
      var lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);
      lhv.setUint16(6, 0x0800, true);
      lhv.setUint16(8, 0, true);
      lhv.setUint16(10, 0, true);
      lhv.setUint16(12, 0x5421, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, len, true);
      lhv.setUint32(22, len, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      var ch = new Uint8Array(46 + nameBytes.length);
      var chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0x0800, true);
      chv.setUint16(10, 0, true);
      chv.setUint16(12, 0, true);
      chv.setUint16(14, 0x5421, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, len, true);
      chv.setUint32(24, len, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      localParts.push(lh, dataBytes);
      centralParts.push(ch);
      offset += lh.length + dataBytes.length;
    });

    var centralSize = 0;
    centralParts.forEach(function(p){ centralSize += p.length; });

    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    var totalLen = offset + centralSize + 22;
    var out = new Uint8Array(totalLen);
    var pos = 0;
    localParts.forEach(function(p){ out.set(p, pos); pos += p.length; });
    centralParts.forEach(function(p){ out.set(p, pos); pos += p.length; });
    out.set(eocd, pos);
    return out;
  }

  /* Style indices:
     0: default
     1: header title box (bold 14pt, center, border)
     2: table header gray (bold 11pt, #D9D9D9, center, border)
     3: serial # (bold 11pt, white, center, border)
     4: employee name (bold 11pt, #9BC2E6, left/start, border)
     5: duty/ot label (bold italic 10pt, #D9D9D9, center, border)
     6: day cell value (bold 10pt, white, center, border)
     7: day cell absent/empty (10pt, #A6A6A6, center, border)
     8: total cell (bold 11pt, #9BC2E6, center, border)
     9: daily count footer (bold 10pt, white, center, no heavy fill)
    10: note label (bold 12pt, #D8D8D8, center, border)
    11: note text (11pt, #CCCCCC, left/start, border)
    12: zone badge (bold 11pt, white, center, border)
  */
  var STYLES_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="6">' +
      '<font><sz val="11"/><name val="Calibri"/></font>' +
      '<font><b/><sz val="14"/><name val="Calibri"/></font>' +
      '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
      '<font><b/><i/><sz val="10"/><name val="Calibri"/></font>' +
      '<font><b/><sz val="10"/><name val="Calibri"/></font>' +
      '<font><b/><sz val="12"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="7">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF9BC2E6"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFA6A6A6"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFD8D8D8"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFCCCCCC"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="3">' +
      '<border><left/><right/><top/><bottom/><diagonal/></border>' +
      '<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>' +
      '<border><left style="medium"><color auto="1"/></left><right style="medium"><color auto="1"/></right><top style="medium"><color auto="1"/></top><bottom style="medium"><color auto="1"/></bottom><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="13">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="5" fillId="5" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="6" borderId="2" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '</cellXfs>' +
    '</styleSheet>';

  function cellStr(ref, val, style){
    return '<c r="' + ref + '" t="inlineStr" s="' + style + '"><is><t>' + xmlEsc(val) + '</t></is></c>';
  }
  function cellNum(ref, val, style){
    return '<c r="' + ref + '" s="' + style + '"><v>' + val + '</v></c>';
  }
  function cellFormula(ref, formula, cachedVal, style){
    return '<c r="' + ref + '" s="' + style + '"><f>' + xmlEsc(formula) + '</f><v>' + cachedVal + '</v></c>';
  }
  function cellBlank(ref, style){
    return '<c r="' + ref + '" s="' + style + '"/>';
  }

  function buildWorkbookBytes(site, mk, dim, isGuards, lang, monthHeader, getWd, getTotals){
    var isAr = (lang === "ar");
    var lastDayColIdx = 3 + dim; /* D=4 .. AH=34 for 31 days */
    var lastDayCol = colLetter(lastDayColIdx);
    /* Hidden helper cols for workers (matching Excel AI..AN) */
    var colAI = colLetter(lastDayColIdx + 1);
    var colAJ = colLetter(lastDayColIdx + 2);
    var colAK = colLetter(lastDayColIdx + 3);
    var colAL = colLetter(lastDayColIdx + 4);
    var colAM = colLetter(lastDayColIdx + 5);
    var colAN = colLetter(lastDayColIdx + 6);
    var colTotalIdx = isGuards ? (lastDayColIdx + 1) : (lastDayColIdx + 7);
    var colTotal = colLetter(colTotalIdx);

    var merges = [];
    var rowsXml = [];

    /* Rows 1..4: Header banner G1:Y4 */
    var titleText = site.name + (site.zone ? ("  " + site.zone) : "") + "     " + monthHeader;
    merges.push("G1:Y4");
    for(var hr = 1; hr <= 4; hr++){
      var hCells = "";
      for(var hc = 7; hc <= 25; hc++){
        var href = colLetter(hc) + hr;
        hCells += (hr === 1 && hc === 7) ? cellStr(href, titleText, 1) : cellBlank(href, 1);
      }
      rowsXml.push('<row r="' + hr + '" ht="18" customHeight="1">' + hCells + '</row>');
    }

    /* Rows 6..7: Table Header (A6:C7 = Name, D6:AH7 = 1..dim, AO6:AO7 = Total) */
    merges.push("A6:C7");
    var r6 = cellStr("A6", isAr ? "الاسم" : "N  a  m  e", 2) + cellBlank("B6", 2) + cellBlank("C6", 2);
    var r7 = cellBlank("A7", 2) + cellBlank("B7", 2) + cellBlank("C7", 2);
    for(var d = 1; d <= dim; d++){
      var dc = colLetter(3 + d);
      merges.push(dc + "6:" + dc + "7");
      r6 += cellNum(dc + "6", d, 2);
      r7 += cellBlank(dc + "7", 2);
    }
    if(!isGuards){
      merges.push(colAI + "6:" + colAI + "7");
      merges.push(colAJ + "6:" + colAJ + "7");
      merges.push(colAK + "6:" + colAK + "7");
      merges.push(colAL + "6:" + colAL + "7");
      merges.push(colAM + "6:" + colAM + "7");
      merges.push(colAN + "6:" + colAN + "7");
      r6 += cellBlank(colAI + "6", 2) + cellStr(colAJ + "6", "count over", 2) + cellStr(colAK + "6", "duty days*4", 2) +
            cellBlank(colAL + "6", 2) + cellStr(colAM + "6", "duty days", 2) + cellBlank(colAN + "6", 2);
      r7 += cellBlank(colAI + "7", 2) + cellBlank(colAJ + "7", 2) + cellBlank(colAK + "7", 2) +
            cellBlank(colAL + "7", 2) + cellBlank(colAM + "7", 2) + cellBlank(colAN + "7", 2);
    }
    merges.push(colTotal + "6:" + colTotal + "7");
    r6 += cellStr(colTotal + "6", isAr ? "الإجمالي" : "Total", 2);
    r7 += cellBlank(colTotal + "7", 2);
    rowsXml.push('<row r="6" ht="18" customHeight="1">' + r6 + '</row>');
    rowsXml.push('<row r="7" ht="18" customHeight="1">' + r7 + '</row>');

    /* Employee rows starting at Row 8 */
    var curRow = 8;
    var firstDataRow = 8;
    var headcount = [];
    for(var hi = 0; hi <= dim; hi++) headcount[hi] = 0;

    site.workers.forEach(function(w, idx){
      var wd = getWd(site, mk, w.id, false);
      var t = getTotals(site, wd);
      for(var dd = 1; dd <= dim; dd++) if(wd.d[dd]) headcount[dd]++;

      if(isGuards){
        var gr = cellNum("A" + curRow, idx + 1, 3) +
                 cellStr("B" + curRow, w.name, 4) +
                 cellStr("C" + curRow, isAr ? "12 س" : "12h", 5);
        for(var dg = 1; dg <= dim; dg++){
          var gcol = colLetter(3 + dg);
          gr += wd.d[dg] ? cellNum(gcol + curRow, wd.d[dg], 6) : cellBlank(gcol + curRow, 7);
        }
        gr += cellFormula(colTotal + curRow, "COUNT(D" + curRow + ":" + lastDayCol + curRow + ")", t.worked, 8);
        rowsXml.push('<row r="' + curRow + '" ht="21" customHeight="1">' + gr + '</row>');
        curRow += 1;
      } else {
        var rDuty = curRow;
        var rOt = curRow + 1;
        merges.push("A" + rDuty + ":A" + rOt);
        merges.push("B" + rDuty + ":B" + rOt);
        merges.push(colAI + rDuty + ":" + colAI + rOt);
        merges.push(colAJ + rDuty + ":" + colAJ + rOt);
        merges.push(colAK + rDuty + ":" + colAK + rOt);
        merges.push(colAL + rDuty + ":" + colAL + rOt);
        merges.push(colAM + rDuty + ":" + colAM + rOt);
        merges.push(colAN + rDuty + ":" + colAN + rOt);

        var rowD = cellNum("A" + rDuty, idx + 1, 3) +
                   cellStr("B" + rDuty, w.name, 4) +
                   cellStr("C" + rDuty, isAr ? "دوام" : "duty", 5);
        var rowO = cellBlank("A" + rOt, 3) +
                   cellBlank("B" + rOt, 4) +
                   cellStr("C" + rOt, isAr ? "إضافي" : "o/t", 5);

        var oBig = 0;
        for(var d2 = 1; d2 <= dim; d2++){
          var colL = colLetter(3 + d2);
          var dv = wd.d[d2];
          var ov = wd.o[d2];
          if(ov && +ov >= 7) oBig++;
          rowD += dv ? cellNum(colL + rDuty, +dv, 6) : cellBlank(colL + rDuty, 7);
          rowO += ov ? cellNum(colL + rOt, +ov, 6) : cellBlank(colL + rOt, dv ? 6 : 7);
        }

        var blankCount = dim - t.duty;
        var akVal = t.otCount * 4;
        var anVal = oBig * 12;
        rowD += cellFormula(colAI + rDuty, "COUNTBLANK(D" + rDuty + ":" + lastDayCol + rDuty + ")", blankCount, 6);
        rowD += cellFormula(colAJ + rDuty, 'COUNTIFS(D' + rOt + ':' + lastDayCol + rOt + ',">=7")', oBig, 6);
        rowD += cellFormula(colAK + rDuty, colAL + rDuty + "*4", akVal, 6);
        rowD += cellFormula(colAL + rDuty, "COUNT(D" + rOt + ":" + lastDayCol + rOt + ")", t.otCount, 6);
        rowD += cellFormula(colAM + rDuty, "COUNT(D" + rDuty + ":" + lastDayCol + rDuty + ")", t.duty, 6);
        rowD += cellFormula(colAN + rDuty, colAJ + rDuty + "*12", anVal, 6);
        rowD += cellFormula(colTotal + rDuty, colAM + rDuty, t.duty, 8);

        rowO += cellBlank(colAI + rOt, 6) + cellBlank(colAJ + rOt, 6) + cellBlank(colAK + rOt, 6) +
                cellBlank(colAL + rOt, 6) + cellBlank(colAM + rOt, 6) + cellBlank(colAN + rOt, 6);
        rowO += cellFormula(colTotal + rOt, "(" + colAN + rDuty + "+" + colAK + rDuty + ")/8", t.otDays, 8);

        rowsXml.push('<row r="' + rDuty + '" ht="17" customHeight="1">' + rowD + '</row>');
        rowsXml.push('<row r="' + rOt + '" ht="17" customHeight="1">' + rowO + '</row>');
        curRow += 2;
      }
    });

    var lastDataRow = Math.max(firstDataRow, curRow - 1);

    /* Daily attendance count row (matching Row 57: =COUNTIF(D8:D56,8)) */
    var countRow = curRow;
    var countTarget = isGuards ? 12 : 8;
    var cRowXml = cellStr("B" + countRow, isAr ? (isGuards ? "عدد الحراس اليومي" : "عدد الدوتي اليومي") : (isGuards ? "Daily Guards" : "Daily Duty"), 9);
    for(var dc2 = 1; dc2 <= dim; dc2++){
      var cl = colLetter(3 + dc2);
      cRowXml += cellFormula(cl + countRow, "COUNTIF(" + cl + firstDataRow + ":" + cl + lastDataRow + "," + countTarget + ")", headcount[dc2], 9);
    }
    rowsXml.push('<row r="' + countRow + '" ht="18" customHeight="1">' + cRowXml + '</row>');

    /* Zone row (matching Row 59: E59:G59) */
    var zoneRow = countRow + 2;
    if(site.zone){
      merges.push("E" + zoneRow + ":G" + zoneRow);
      rowsXml.push('<row r="' + zoneRow + '" ht="18" customHeight="1">' +
        cellStr("E" + zoneRow, site.zone, 12) + cellBlank("F" + zoneRow, 12) + cellBlank("G" + zoneRow, 12) + '</row>');
    }

    /* Note box (matching Row 60: B60:B61 'N o t e' | D60:AH60 note text) */
    var noteRow = zoneRow + 1;
    var noteText = (site.notes && site.notes[mk]) ? String(site.notes[mk]) : "";
    merges.push("B" + noteRow + ":B" + (noteRow + 1));
    merges.push("D" + noteRow + ":" + lastDayCol + (noteRow + 1));
    var nr1 = cellStr("B" + noteRow, isAr ? "ملاحظات" : "N o t e", 10);
    var nr2 = cellBlank("B" + (noteRow + 1), 10);
    for(var nc = 4; nc <= lastDayColIdx; nc++){
      var ncl = colLetter(nc);
      nr1 += (nc === 4) ? cellStr(ncl + noteRow, noteText, 11) : cellBlank(ncl + noteRow, 11);
      nr2 += cellBlank(ncl + (noteRow + 1), 11);
    }
    rowsXml.push('<row r="' + noteRow + '" ht="18" customHeight="1">' + nr1 + '</row>');
    rowsXml.push('<row r="' + (noteRow + 1) + '" ht="18" customHeight="1">' + nr2 + '</row>');

    /* Column definitions */
    var colsXml = '<cols>' +
      '<col min="1" max="1" width="5.5" customWidth="1"/>' +
      '<col min="2" max="2" width="36" customWidth="1"/>' +
      '<col min="3" max="3" width="7" customWidth="1"/>' +
      '<col min="4" max="' + lastDayColIdx + '" width="4.2" customWidth="1"/>';
    if(!isGuards){
      colsXml += '<col min="' + (lastDayColIdx + 1) + '" max="' + (lastDayColIdx + 6) + '" width="0" hidden="1" customWidth="1"/>';
    }
    colsXml += '<col min="' + colTotalIdx + '" max="' + colTotalIdx + '" width="8.5" customWidth="1"/></cols>';

    var mergesXml = merges.length
      ? '<mergeCells count="' + merges.length + '">' + merges.map(function(m){ return '<mergeCell ref="' + m + '"/>'; }).join("") + '</mergeCells>'
      : '';

    var sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<sheetViews><sheetView tabSelected="1" workbookViewId="0"' + (isAr ? ' rightToLeft="1"' : '') + '/></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="17"/>' +
      colsXml +
      '<sheetData>' + rowsXml.join("") + '</sheetData>' +
      mergesXml +
      '<pageMargins left="0.25" right="0.25" top="0.35" bottom="0.35" header="0.2" footer="0.2"/>' +
      '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
      '</worksheet>';

    var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>';

    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    var wbXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="T sh" sheetId="1" r:id="rId1"/></sheets>' +
      '</workbook>';

    return makeZip([
      { name: "[Content_Types].xml", data: contentTypes },
      { name: "_rels/.rels", data: rootRels },
      { name: "xl/workbook.xml", data: wbXml },
      { name: "xl/_rels/workbook.xml.rels", data: wbRels },
      { name: "xl/styles.xml", data: STYLES_XML },
      { name: "xl/worksheets/sheet1.xml", data: sheetXml }
    ]);
  }

  window.KushufatXlsx = {
    buildWorkbookBytes: buildWorkbookBytes
  };
})();
