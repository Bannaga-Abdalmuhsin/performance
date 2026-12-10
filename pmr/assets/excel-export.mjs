const encoder = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let i = 0; i < 8; i++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function checksum(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(files) {
  const parts = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const [path, content] of files) {
    const name = encoder.encode(path), data = encoder.encode(content), crc = checksum(data);
    const header = new Uint8Array(30 + name.length), local = new DataView(header.buffer);
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    header.set(name, 30);
    const entry = new Uint8Array(46 + name.length), central = new DataView(entry.buffer);
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(14, 33, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, data.length, true);
    central.setUint32(24, data.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    entry.set(name, 46);
    parts.push(header, data);
    directory.push(entry);
    offset += header.length + data.length;
    directorySize += entry.length;
  }
  const end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, directorySize, true);
  e.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xml = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNs = 'http://schemas.openxmlformats.org/package/2006';
const column = index => {
  let result = '';
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + (n - 1) % 26) + result;
  return result;
};
function sheetXml({ headers, rows, widths = [], percentages = [], chart }) {
  const lines = [headers, ...rows].map((row, i) => '<row r="' + (i + 1) + '">' + row.map((value, j) => {
    if (value == null) return '';
    const address = column(j) + (i + 1);
    if (typeof value === 'number' && Number.isFinite(value)) {
      return '<c r="' + address + '"' + (percentages.includes(j) ? ' s="2"' : '') + '><v>' + value + '</v></c>';
    }
    return '<c r="' + address + '" t="inlineStr"' + (i === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + xml(String(value).slice(0, 32767)) + '</t></is></c>';
  }).join('') + '</row>').join('');
  return '<worksheet xmlns="' + main + '" xmlns:r="' + office + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
    headers.map((name, i) => '<col min="' + (i+1) + '" max="' + (i+1) + '" width="' + (widths[i] || Math.max(14, name.length + 2)) + '" customWidth="1"/>').join('') +
    '</cols><sheetData>' + lines + '</sheetData><autoFilter ref="A1:' + column(headers.length - 1) + (rows.length + 1) + '"/>' + (chart ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
}
const styles = '<styleSheet xmlns="' + main + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F008C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
const drawingNs = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const sheetDrawingNs = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const chartNs = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
function makeChart(sheet) {
  const name = "'" + sheet.name.replaceAll("'", "''") + "'!", last = sheet.rows.length + 1;
  const categories = sheet.rows.map((r,i)=>'<c:pt idx="'+i+'"><c:v>'+xml(r[0])+'</c:v></c:pt>').join('');
  const series = sheet.headers.slice(1).map((header,i)=>{
    const key=column(i+1), values=sheet.rows.map((r,j)=>'<c:pt idx="'+j+'"><c:v>'+Number(r[i+1])+'</c:v></c:pt>').join('');
    const points='<c:ptCount val="'+sheet.rows.length+'"/>';
    const fill=['4F008C','009C83','FF375E'][i%3];
    return '<c:ser><c:idx val="'+i+'"/><c:order val="'+i+'"/><c:tx><c:v>'+xml(header)+'</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="'+fill+'"/></a:solidFill></c:spPr>'+
      '<c:cat><c:strRef><c:f>'+xml(name+'$A$2:$A$'+last)+'</c:f><c:strCache>'+points+categories+'</c:strCache></c:strRef></c:cat>'+
      '<c:val><c:numRef><c:f>'+xml(name+'$'+key+'$2:$'+key+'$'+last)+'</c:f><c:numCache><c:formatCode>0</c:formatCode>'+points+values+'</c:numCache></c:numRef></c:val></c:ser>';
  }).join('');
  const title='<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>'+xml(sheet.chart)+'</a:t></a:r></a:p></c:rich></c:tx><c:layout/><c:overlay val="0"/></c:title>';
  const catAxis='<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="b"/><c:tickLblPos val="nextTo"/><c:crossAx val="2"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx>';
  const valAxis='<c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="0" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="1"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>';
  return '<c:chartSpace xmlns:c="'+chartNs+'" xmlns:a="'+drawingNs+'"><c:chart>'+title+'<c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/>'+series+'<c:axId val="1"/><c:axId val="2"/></c:barChart>'+catAxis+valAxis+'</c:plotArea>'+
    (sheet.headers.length>2?'<c:legend><c:legendPos val="b"/><c:layout/><c:overlay val="0"/></c:legend>':'')+'<c:plotVisOnly val="1"/></c:chart></c:chartSpace>';
}
function makeDrawing(sheet,i) {
  return '<xdr:wsDr xmlns:xdr="'+sheetDrawingNs+'" xmlns:a="'+drawingNs+'"><xdr:oneCellAnchor><xdr:from><xdr:col>'+ (sheet.headers.length+1)+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="6200000" cy="3300000"/>'+
    '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="'+i+'" name="PMR chart"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="'+chartNs+'"><c:chart xmlns:c="'+chartNs+'" xmlns:r="'+office+'" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
}
export function workbook(sheets) {
  const list = sheets.map((sheet, i) => [sheet, i + 1]);
  const chartList=list.filter(([sheet])=>sheet.chart);
  const chartTypes=chartList.map(([,i])=>'<Override PartName="/xl/drawings/drawing'+i+'.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart'+i+'.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>').join('');
  const types = '<Types xmlns="' + packageNs + '/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    list.map(([,i]) => '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>') .join('') + chartTypes + '</Types>';
  const rel = (id, type, target) => '<Relationship Id="' + id + '" Type="' + office + '/' + type + '" Target="' + target + '"/>';
  const relationships = content => '<Relationships xmlns="' + packageNs + '/relationships">' + content + '</Relationships>';
  return zip([
    ['[Content_Types].xml', types],
    ['_rels/.rels', relationships(rel('rId1', 'officeDocument', 'xl/workbook.xml'))],
    ['xl/workbook.xml', '<workbook xmlns="' + main + '" xmlns:r="' + office + '"><bookViews><workbookView/></bookViews><sheets>' +
      list.map(([s,i]) => '<sheet name="' + xml(s.name) + '" sheetId="' + i + '" r:id="rId' + i + '"/>').join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', relationships(list.map(([,i]) => rel('rId' + i, 'worksheet', 'worksheets/sheet' + i + '.xml')).join('') + rel('rIdStyles', 'styles', 'styles.xml'))],
    ['xl/styles.xml', styles],
    ...list.map(([s,i]) => ['xl/worksheets/sheet' + i + '.xml', sheetXml(s)]),
    ...chartList.flatMap(([s,i])=>[
      ['xl/worksheets/_rels/sheet'+i+'.xml.rels',relationships(rel('rId1','drawing','../drawings/drawing'+i+'.xml'))],
      ['xl/drawings/drawing'+i+'.xml',makeDrawing(s,i)],
      ['xl/drawings/_rels/drawing'+i+'.xml.rels',relationships(rel('rId1','chart','../charts/chart'+i+'.xml'))],
      ['xl/charts/chart'+i+'.xml',makeChart(s)]
    ])
  ]);
}
export function saveWorkbook(name, sheets) {
  const url = URL.createObjectURL(workbook(sheets));
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.xlsx';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
