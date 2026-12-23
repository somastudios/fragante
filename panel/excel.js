/* Excel · un libro .xlsx hecho a mano. Por dentro es un zip con unos cuantos XML, así que no hace falta una librería.
   hojas: [{ nombre, columnas: [[título, clave, tipo, ancho]], filas: [objeto] }]
   tipos: '' texto o número, '$' centavos, 'f' fecha 'AAAA-MM-DD' o 'AAAA-MM-DDTHH:MM' */
const xml = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const letra = (n) => (n > 25 ? letra(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26))
const CABEZA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const P = 'http://schemas.openxmlformats.org/package/2006'

/** Excel cuenta los días desde el 30 de diciembre de 1899. */
const dia = (t) => { const [f, h = '00:00'] = t.split('T'); const [a, m, d] = f.split('-').map(Number); const [hh, mm] = h.split(':').map(Number); return Date.UTC(a, m - 1, d) / 864e5 + 25569 + (hh * 60 + mm) / 1440 }
function celda(donde, v, tipo) {
  if (v === null || v === undefined || v === '') return ''
  if (tipo === '$') return `<c r="${donde}" s="2"><v>${v / 100}</v></c>`
  if (tipo === 'f') return `<c r="${donde}" s="${v.length > 10 ? 3 : 4}"><v>${dia(v)}</v></c>`
  if (typeof v === 'number') return `<c r="${donde}"><v>${v}</v></c>`
  if (typeof v === 'boolean') v = v ? 'Sí' : 'No'
  // como texto y no como fórmula: si alguien se llama «=1+1», así sale
  return `<c r="${donde}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`
}
function hoja({ columnas, filas }) {
  const fin = letra(columnas.length - 1)
  return `${CABEZA}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/>` +
    `<cols>${columnas.map(([, , , a = 14], i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('')}</cols><sheetData>` +
    `<row r="1" ht="22" customHeight="1">${columnas.map(([t], i) => `<c r="${letra(i)}1" s="1" t="inlineStr"><is><t>${xml(t)}</t></is></c>`).join('')}</row>` +
    filas.map((x, n) => `<row r="${n + 2}">${columnas.map(([, k, tipo], i) => celda(letra(i) + (n + 2), x[k], tipo)).join('')}</row>`).join('') +
    `</sheetData><autoFilter ref="A1:${fin}${filas.length + 1}"/></worksheet>`
}
const ESTILOS = `${CABEZA}<styleSheet xmlns="${M}"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/></numFmts>` +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFF4EAD4"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E1812"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

const TABLA = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = (b) => { let c = -1; for (const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 }
/** Un zip sin comprimir: es lo más simple que Excel acepta. */
function zip(archivos) {
  const partes = []
  const indice = []
  let van = 0
  const pon = (campos) => { const v = new DataView(new ArrayBuffer(campos.reduce((s, [t]) => s + t, 0))); let i = 0; for (const [t, x] of campos) { t === 4 ? v.setUint32(i, x, true) : v.setUint16(i, x, true); i += t } return new Uint8Array(v.buffer) }
  for (const [nombre, texto] of archivos) {
    const [n, d] = [nombre, texto].map((t) => new TextEncoder().encode(t))
    const comun = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc(d)], [4, d.length], [4, d.length], [2, n.length], [2, 0]]
    const c = pon([[4, 0x04034b50], ...comun])
    indice.push(pon([[4, 0x02014b50], [2, 20], ...comun, [2, 0], [2, 0], [2, 0], [4, 0], [4, van]]), n)
    partes.push(c, n, d)
    van += c.length + n.length + d.length
  }
  const largo = indice.reduce((s, x) => s + x.length, 0)
  return [...partes, ...indice, pon([[4, 0x06054b50], [2, 0], [2, 0], [2, archivos.length], [2, archivos.length], [4, largo], [4, van], [2, 0]])]
}

export function libro(hojas) {
  const n = hojas.map((_, i) => i + 1)
  return new Blob(zip([
    ['[Content_Types].xml', `${CABEZA}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${CABEZA}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${CABEZA}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${hojas.map((h, i) => `<sheet name="${xml(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${CABEZA}<Relationships xmlns="${P}/relationships">${n.map((i) => `<Relationship Id="rId${i}" Type="${R}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId${n.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', ESTILOS],
    ...hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(h)]),
  ]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

const ESTADO = { pedido: 'Por confirmar', apartado: 'Por entregar', entregado: 'Entregado', cancelado: 'Cancelado' }
const PAGO = { whatsapp: 'Por WhatsApp', efectivo: 'Efectivo', transferencia: 'Transferencia', mercadopago: 'En línea' }
const ORIGEN = { pagina: 'Página', mostrador: 'Mostrador', vaquita: 'Vaquita' }
/** La copia del negocio, con una hoja por cosa. */
export const copia = (v) => libro([
  { nombre: 'Pedidos', columnas: [['Folio', 'folio', '', 8], ['Pidió', 'pidio', 'f', 17], ['Estado', 'estado', '', 15], ['Entregado', 'entregado', 'f', 17], ['Cliente', 'cliente', '', 24], ['Teléfono', 'telefono', '', 14], ['Lo que lleva', 'lleva', '', 46], ['Cómo paga', 'pago', '', 15], ['De dónde vino', 'origen', '', 14], ['Subtotal', 'subtotal', '$'], ['Descuento', 'descuento', '$'], ['Total', 'total', '$'], ['Pagado', 'pagado', '$'], ['Regalos', 'regalos', '', 26], ['Nota', 'nota', '', 34]], filas: v.pedidos.map((p) => ({ ...p, estado: ESTADO[p.estado], pago: PAGO[p.pago], origen: ORIGEN[p.origen] })) },
  { nombre: 'Lo vendido', columnas: [['Entregado', 'entregado', 'f', 17], ['Folio', 'folio', '', 8], ['Perfume', 'perfume', '', 30], ['Casa', 'casa', '', 22], ['Qué fue', 'tipo', '', 16], ['ml', 'ml', '', 7], ['Precio', 'precio', '$'], ['Te costó', 'costo', '$'], ['Quedó', 'quedo', '$']], filas: v.vendido.map((x) => ({ ...x, quedo: x.costo === null ? null : x.precio - x.costo })) },
  { nombre: 'Clientes', columnas: [['Nombre', 'nombre', '', 26], ['Teléfono', 'telefono', '', 14], ['Desde', 'desde', 'f', 17], ['Compras', 'compras', '', 10], ['Ha gastado', 'gastado', '$'], ['Última compra', 'ultima', 'f', 17], ['Quiere avisos', 'avisos', '', 14], ['Nota', 'nota', '', 44]], filas: v.clientes },
  { nombre: 'Frascos', columnas: [['Perfume', 'perfume', '', 30], ['Casa', 'casa', '', 22], ['De cuántos ml', 'capacidad', '', 15], ['Quedan', 'quedan', '', 10], ['Te costó', 'costo', '$'], ['Ha vendido', 'vendido', '$'], ['Se abrió', 'abierto', 'f', 17], ['Lote', 'lote', '', 16]], filas: v.frascos },
  { nombre: 'Gastos', columnas: [['Día', 'dia', 'f', 13], ['Concepto', 'concepto', '', 40], ['Cantidad', 'cantidad', '$']], filas: v.gastos },
  { nombre: 'Precios', columnas: [['Perfume', 'perfume', '', 30], ['Casa', 'casa', '', 22], ['3 ml', 'de3', '$'], ['5 ml', 'de5', '$'], ['10 ml', 'de10', '$'], ['Se ve en la página', 'activo', '', 19]], filas: v.precios },
])
