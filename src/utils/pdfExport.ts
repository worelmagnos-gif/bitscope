import { jsPDF } from 'jspdf';
import {
  getBitFieldLocalizedLabel,
  getVariableLocalizedMeta,
  Language,
  LANGUAGE_LOCALE,
} from '../i18n/translations';
import { BinaryVariable, DecodedData } from '../types/binary';
import {
  bytesToBigInt,
  extractFirst10SortedNumbers,
  formatBitsMetric,
  formatBytesMetric,
} from './binaryCodec';

/**
 * Sanitizes Unicode text to Latin-1 / WinAnsi-safe characters so built-in PDF fonts
 * render Portuguese and Spanish accents cleanly without garbled glyphs.
 */
export function sanitizePdfText(input: string): string {
  return input
    .replace(/\u2192/g, '->')
    .replace(/\u2194/g, '<->')
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u0394/g, 'Delta ')
    .replace(/\u00b7/g, '.')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x09\x0a\x0d\x20-\xff]/g, '?');
}

export interface NaturalLanguageTranslation {
  headline: string;
  paragraphs: { title: string; body: string }[];
  mappedFields: { label: string; range: string; binary: string; value: string; meaning: string }[];
}

export function buildNaturalLanguageTranslation(
  variable: BinaryVariable,
  decoded: DecodedData,
  lang: Language = 'pt'
): NaturalLanguageTranslation {
  const locale = LANGUAGE_LOCALE[lang];
  const meta = getVariableLocalizedMeta(variable.id, variable.name, variable.category, lang);
  const byteSizeLabel = formatBytesMetric(decoded.byteCount);
  const bitSizeLabel = formatBitsMetric(decoded.bitCount);
  const endianShort = variable.endianness === 'big' ? 'Big-Endian' : 'Little-Endian';

  const endianLabel =
    lang === 'en'
      ? variable.endianness === 'big'
        ? 'Big-Endian (most significant byte at lowest memory address)'
        : 'Little-Endian (least significant byte at lowest memory address)'
      : lang === 'es'
        ? variable.endianness === 'big'
          ? 'Big-Endian (byte más significativo en la menor dirección de memoria)'
          : 'Little-Endian (byte menos significativo en la menor dirección de memoria)'
        : variable.endianness === 'big'
          ? 'Big-Endian (byte mais significativo no menor endereço de memória)'
          : 'Little-Endian (byte menos significativo no menor endereço de memória)';

  const headline =
    lang === 'en'
      ? `${meta.name}: ${byteSizeLabel} (${bitSizeLabel}) in ${endianShort}`
      : lang === 'es'
        ? `${meta.name}: ${byteSizeLabel} (${bitSizeLabel}) en ${endianShort}`
        : `${meta.name}: ${byteSizeLabel} (${bitSizeLabel}) em ${endianShort}`;

  const paragraphs: { title: string; body: string }[] = [];

  // 1. Physical structure
  if (lang === 'en') {
    paragraphs.push({
      title: '1. Physical Structure and Memory Layout',
      body:
        `This variable belongs to the "${meta.category}" category and occupies exactly ${decoded.byteCount.toLocaleString(locale)} ` +
        `${decoded.byteCount === 1 ? 'byte' : 'bytes'} (${decoded.bitCount.toLocaleString(locale)} bits = ${bitSizeLabel}). ` +
        `Data is arranged in ${endianLabel}. The most significant bit (MSB) is ${decoded.stats.msb} and the least significant bit (LSB) is ${decoded.stats.lsb}.`,
    });
  } else if (lang === 'es') {
    paragraphs.push({
      title: '1. Estructura Física y Organización en Memoria',
      body:
        `Esta variable pertenece a la categoría "${meta.category}" y ocupa exactamente ${decoded.byteCount.toLocaleString(locale)} ` +
        `${decoded.byteCount === 1 ? 'byte' : 'bytes'} (${decoded.bitCount.toLocaleString(locale)} bits = ${bitSizeLabel}). ` +
        `Los datos están organizados en ${endianLabel}. El bit más significativo (MSB) vale ${decoded.stats.msb} y el bit menos significativo (LSB) vale ${decoded.stats.lsb}.`,
    });
  } else {
    paragraphs.push({
      title: '1. Estrutura Física e Organização na Memória',
      body:
        `Esta variável pertence à categoria "${meta.category}" e ocupa exatamente ${decoded.byteCount.toLocaleString(locale)} ` +
        `${decoded.byteCount === 1 ? 'byte' : 'bytes'} (${decoded.bitCount.toLocaleString(locale)} bits = ${bitSizeLabel}). ` +
        `Os dados estão organizados em ${endianLabel}. O bit mais significativo (MSB) vale ${decoded.stats.msb} e o bit menos significativo (LSB) vale ${decoded.stats.lsb}.`,
    });
  }

  // 2. Numeric meaning
  if (lang === 'en') {
    const signedNote =
      decoded.stats.msb === 1
        ? `Because the sign bit (MSB) is 1, in Two's Complement signed representation this evaluates to a negative number (${decoded.signedStr}).`
        : `Because the sign bit (MSB) is 0, the Two's Complement signed value matches the unsigned integer (${decoded.signedStr}).`;

    let floatNote = '';
    if (decoded.float32) {
      const f = decoded.float32;
      floatNote =
        ` Interpreted as IEEE-754 32-bit floating point (Float32), it equals ${f.formatted} ` +
        `(sign bit ${f.sign === 1 ? 'negative [1]' : 'positive [0]'}, exponent ${f.exponentDecimal} with bias -127 = ${f.exponentUnbiased >= 0 ? `+${f.exponentUnbiased}` : f.exponentUnbiased}).`;
    }
    if (decoded.float64) {
      floatNote += ` In 64-bit double precision (Float64), it corresponds to ${decoded.float64.formatted}.`;
    }
    paragraphs.push({
      title: '2. Numeric Translation (Integers & Floating Point)',
      body:
        `Read as an unsigned natural integer, the binary pattern equals decimal ${decoded.unsignedStr} ` +
        `(hexadecimal ${decoded.hexPrefixed}, octal ${decoded.octalPrefixed}). ${signedNote}${floatNote}`,
    });
  } else if (lang === 'es') {
    const signedNote =
      decoded.stats.msb === 1
        ? `Como el bit de signo (MSB) está en 1, en representación con signo (Complemento a 2) el valor representa un número negativo (${decoded.signedStr}).`
        : `Como el bit de signo (MSB) está en 0, el número positivo en Complemento a 2 coincide con el valor sin signo (${decoded.signedStr}).`;

    let floatNote = '';
    if (decoded.float32) {
      const f = decoded.float32;
      floatNote =
        ` Interpretado como punto flotante IEEE-754 de 32 bits (Float32), equivale a ${f.formatted} ` +
        `(bit de signo ${f.sign === 1 ? 'negativo [1]' : 'positivo [0]'}, exponente ${f.exponentDecimal} con sesgo -127 = ${f.exponentUnbiased >= 0 ? `+${f.exponentUnbiased}` : f.exponentUnbiased}).`;
    }
    if (decoded.float64) {
      floatNote += ` En doble precisión de 64 bits (Float64), corresponde a ${decoded.float64.formatted}.`;
    }
    paragraphs.push({
      title: '2. Traducción Numérica (Enteros y Punto Flotante)',
      body:
        `Leído como entero natural sin signo, el patrón binario equivale al número decimal ${decoded.unsignedStr} ` +
        `(hexadecimal ${decoded.hexPrefixed}, octal ${decoded.octalPrefixed}). ${signedNote}${floatNote}`,
    });
  } else {
    const signedNote =
      decoded.stats.msb === 1
        ? `Como o bit de sinal (MSB) está em 1, em representação com sinal (Complemento de 2) o valor representa um número negativo (${decoded.signedStr}).`
        : `Como o bit de sinal (MSB) está em 0, o número positivo em Complemento de 2 coincide com o valor sem sinal (${decoded.signedStr}).`;

    let floatNote = '';
    if (decoded.float32) {
      const f = decoded.float32;
      floatNote =
        ` Interpretado como ponto flutuante IEEE-754 de 32 bits (Float32), equivale a ${f.formatted} ` +
        `(bit de sinal ${f.sign === 1 ? 'negativo [1]' : 'positivo [0]'}, expoente ${f.exponentDecimal} com viés -127 = ${f.exponentUnbiased >= 0 ? `+${f.exponentUnbiased}` : f.exponentUnbiased}).`;
    }
    if (decoded.float64) {
      floatNote += ` Em precisão dupla de 64 bits (Float64), corresponde a ${decoded.float64.formatted}.`;
    }
    paragraphs.push({
      title: '2. Tradução Numérica (Inteiros e Ponto Flutuante)',
      body:
        `Lido como inteiro natural sem sinal, o padrão binário equivale ao número decimal ${decoded.unsignedStr} ` +
        `(hexadecimal ${decoded.hexPrefixed}, octal ${decoded.octalPrefixed}). ${signedNote}${floatNote}`,
    });
  }

  // 3. Text reading
  const printableCount = decoded.asciiBytes.filter((b) => !b.isControl).length;
  const controlNames = Array.from(
    new Set(decoded.asciiBytes.filter((b) => b.controlName).map((b) => b.controlName!))
  );
  const cleanPreview = decoded.utf8Text.replace(/[\x00-\x1f\x7f]/g, '.').slice(0, 120);

  if (lang === 'en') {
    paragraphs.push({
      title: '3. Text Interpretation (ASCII / UTF-8)',
      body:
        decoded.byteCount > 256
          ? `Because this is an extended buffer (${byteSizeLabel}), text inspection analyzes the first 256 bytes: "${cleanPreview}".`
          : printableCount > 0
            ? `Decoded as UTF-8/ASCII text, the bytes form "${cleanPreview || '(empty)'}" ` +
              `(${printableCount} of ${Math.min(decoded.byteCount, 64)} inspected bytes are printable characters${
                controlNames.length > 0 ? `; control characters present: ${controlNames.join(', ')}` : ''
              }).`
            : `The current bytes do not form standard printable text (they contain only control bytes or raw binary data${
                controlNames.length > 0 ? `: ${controlNames.join(', ')}` : ''
              }).`,
    });
  } else if (lang === 'es') {
    paragraphs.push({
      title: '3. Lectura como Texto (ASCII / UTF-8)',
      body:
        decoded.byteCount > 256
          ? `Al tratarse de un búfer extendido (${byteSizeLabel}), la lectura textual analiza los primeros 256 bytes: "${cleanPreview}".`
          : printableCount > 0
            ? `Cuando se decodifican como texto UTF-8/ASCII, los bytes forman la secuencia "${cleanPreview || '(vacío)'}" ` +
              `(${printableCount} de ${Math.min(decoded.byteCount, 64)} bytes analizados son caracteres imprimibles${
                controlNames.length > 0 ? `; caracteres de control presentes: ${controlNames.join(', ')}` : ''
              }).`
            : `Los bytes actuales no forman texto imprimible estándar (contienen solo bytes de control o datos binarios sin procesar${
                controlNames.length > 0 ? `: ${controlNames.join(', ')}` : ''
              }).`,
    });
  } else {
    paragraphs.push({
      title: '3. Leitura como Texto (ASCII / UTF-8)',
      body:
        decoded.byteCount > 256
          ? `Por se tratar de um buffer estendido (${byteSizeLabel}), a leitura textual analisa os primeiros 256 bytes: "${cleanPreview}".`
          : printableCount > 0
            ? `Quando decodificados como texto UTF-8/ASCII, os bytes formam a sequência "${cleanPreview || '(vazio)'}" ` +
              `(${printableCount} de ${Math.min(decoded.byteCount, 64)} bytes analisados são caracteres imprimíveis${
                controlNames.length > 0 ? `; caracteres de controle presentes: ${controlNames.join(', ')}` : ''
              }).`
            : `Os bytes atuais não formam texto imprimível padrão (contêm apenas bytes de controle ou dados binários brutos${
                controlNames.length > 0 ? `: ${controlNames.join(', ')}` : ''
              }).`,
    });
  }

  // 4. Bitfields / Protocol / Colors
  const mappedFields: NaturalLanguageTranslation['mappedFields'] = [];
  if (variable.bitFields && variable.bitFields.length > 0 && variable.bitWidth !== 'bytes') {
    const fullVal = bytesToBigInt(variable.bytes, variable.endianness);
    variable.bitFields.forEach((field, idx) => {
      const label = getBitFieldLocalizedLabel(variable.id, idx, field.label, lang);
      const width = field.msb - field.lsb + 1;
      const mask = (1n << BigInt(width)) - 1n;
      const sliceVal = (fullVal >> BigInt(field.lsb)) & mask;
      const bin = sliceVal.toString(2).padStart(width, '0');
      const meaning =
        lang === 'en'
          ? width === 1
            ? sliceVal === 1n
              ? `Flag "${label}" ACTIVE (bit = 1)`
              : `Flag "${label}" INACTIVE (bit = 0)`
            : `Field "${label}" decimal value ${sliceVal.toString(10)} (0x${sliceVal.toString(16).toUpperCase()})`
          : lang === 'es'
            ? width === 1
              ? sliceVal === 1n
                ? `Bandera "${label}" ACTIVA (bit = 1)`
                : `Bandera "${label}" INACTIVA (bit = 0)`
              : `Campo "${label}" con valor decimal ${sliceVal.toString(10)} (0x${sliceVal.toString(16).toUpperCase()})`
            : width === 1
              ? sliceVal === 1n
                ? `Flag "${label}" ATIVA (bit = 1)`
                : `Flag "${label}" INATIVA (bit = 0)`
              : `Campo "${label}" com valor decimal ${sliceVal.toString(10)} (0x${sliceVal.toString(16).toUpperCase()})`;
      mappedFields.push({
        label,
        range: field.msb === field.lsb ? `b${field.msb}` : `b${field.msb}..b${field.lsb}`,
        binary: `0b${bin}`,
        value: `${sliceVal.toString(10)} (0x${sliceVal.toString(16).toUpperCase()})`,
        meaning,
      });
    });
    paragraphs.push({
      title:
        lang === 'en'
          ? '4. Bit Field Breakdown (Register / Protocol)'
          : lang === 'es'
            ? '4. Decodificación de Campos de Bits (Registro / Protocolo)'
            : '4. Decodificação dos Campos de Bits (Registrador/Protocolo)',
      body: mappedFields.map((f) => `${f.range} -> ${f.meaning}`).join('; ') + '.',
    });
  } else if (decoded.ipv4 || decoded.colorHex) {
    const extra: string[] = [];
    if (decoded.ipv4) {
      extra.push(
        lang === 'en'
          ? `Equivalent IPv4 network address: ${decoded.ipv4}`
          : lang === 'es'
            ? `Dirección de red IPv4 equivalente: ${decoded.ipv4}`
            : `Endereço de rede IPv4 equivalente: ${decoded.ipv4}`
      );
    }
    if (decoded.colorHex && decoded.colorCss) {
      extra.push(
        lang === 'en'
          ? `RGB/RGBA color swatch: ${decoded.colorHex} (${decoded.colorCss})`
          : lang === 'es'
            ? `Muestra cromática RGB/RGBA: ${decoded.colorHex} (${decoded.colorCss})`
            : `Amostra cromática RGB/RGBA: ${decoded.colorHex} (${decoded.colorCss})`
      );
    }
    paragraphs.push({
      title:
        lang === 'en'
          ? '4. Contextual Interpretation (Network & Graphics)'
          : lang === 'es'
            ? '4. Interpretación Contextual (Red y Gráficos)'
            : '4. Interpretação Contextual (Rede e Gráficos)',
      body: extra.join('. ') + '.',
    });
  }

  // 5. Statistics & Endianness
  if (lang === 'en') {
    const parityEn = decoded.stats.onesCount % 2 === 0 ? 'Even' : 'Odd';
    paragraphs.push({
      title: '5. Bit Density, Parity & Byte Order',
      body:
        `Across the full dataset there are ${decoded.stats.onesCount.toLocaleString(locale)} bits at logic 1 ` +
        `(${decoded.stats.densityPct}% density) and ${decoded.stats.zerosCount.toLocaleString(locale)} bits at logic 0, ` +
        `resulting in ${parityEn} parity. ` +
        (decoded.byteCount > 1
          ? `If the same bytes were read in the opposite order, they would equal ${decoded.bigEndianHex} in Big-Endian (${decoded.bigEndianUint}) vs ${decoded.littleEndianHex} in Little-Endian (${decoded.littleEndianUint}).`
          : 'Because it occupies only 1 byte, Big-Endian and Little-Endian readings are identical.'),
    });
  } else if (lang === 'es') {
    const parityEs = decoded.stats.onesCount % 2 === 0 ? 'Par' : 'Impar';
    paragraphs.push({
      title: '5. Densidad de Bits, Paridad y Orden de Bytes',
      body:
        `En todo el conjunto de datos hay ${decoded.stats.onesCount.toLocaleString(locale)} bits en nivel lógico 1 ` +
        `(${decoded.stats.densityPct}% de densidad) y ${decoded.stats.zerosCount.toLocaleString(locale)} bits en nivel 0, ` +
        `resultando en paridad ${parityEs}. ` +
        (decoded.byteCount > 1
          ? `Si los mismos bytes se leyeran en el orden opuesto, valdrían ${decoded.bigEndianHex} en Big-Endian (${decoded.bigEndianUint}) frente a ${decoded.littleEndianHex} en Little-Endian (${decoded.littleEndianUint}).`
          : 'Al poseer solo 1 byte, la lectura es idéntica en Big-Endian y Little-Endian.'),
    });
  } else {
    paragraphs.push({
      title: '5. Densidade de Bits, Paridade e Ordem de Bytes',
      body:
        `Em todo o conjunto de dados existem ${decoded.stats.onesCount.toLocaleString(locale)} bits em nível lógico 1 ` +
        `(${decoded.stats.densityPct}% de densidade) e ${decoded.stats.zerosCount.toLocaleString(locale)} bits em nível 0, ` +
        `resultando em paridade ${decoded.stats.parity}. ` +
        (decoded.byteCount > 1
          ? `Se os mesmos bytes fossem lidos na ordem oposta, valeriam ${decoded.bigEndianHex} em Big-Endian (${decoded.bigEndianUint}) contra ${decoded.littleEndianHex} em Little-Endian (${decoded.littleEndianUint}).`
          : 'Por possuir apenas 1 byte, a leitura é idêntica em Big-Endian e Little-Endian.'),
    });
  }

  return { headline, paragraphs, mappedFields };
}

class PdfCursor {
  doc: jsPDF;
  y: number;
  readonly pageW: number;
  readonly pageH: number;
  readonly marginX = 16;
  readonly contentW: number;

  constructor(doc: jsPDF) {
    this.doc = doc;
    this.pageW = doc.internal.pageSize.getWidth();
    this.pageH = doc.internal.pageSize.getHeight();
    this.contentW = this.pageW - this.marginX * 2;
    this.y = 20;
  }

  ensureSpace(neededMm: number) {
    if (this.y + neededMm > this.pageH - 18) {
      this.doc.addPage();
      this.y = 18;
    }
  }

  drawBanner(title: string, subtitle: string, metaRight: string) {
    this.doc.setFillColor(15, 23, 42);
    this.doc.rect(0, 0, this.pageW, 30, 'F');
    this.doc.setFillColor(37, 99, 235);
    this.doc.rect(0, 30, this.pageW, 1.5, 'F');

    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(15);
    this.doc.text(sanitizePdfText(title), this.marginX, 13);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(191, 219, 254);
    this.doc.text(sanitizePdfText(subtitle), this.marginX, 21);

    this.doc.setFontSize(8);
    this.doc.setTextColor(148, 163, 184);
    this.doc.text(sanitizePdfText(metaRight), this.pageW - this.marginX, 13, {
      align: 'right',
    });

    this.y = 40;
  }

  drawSectionTitle(title: string) {
    this.ensureSpace(14);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(11.5);
    this.doc.setTextColor(15, 23, 42);
    this.doc.text(sanitizePdfText(title), this.marginX, this.y);
    this.y += 2;
    this.doc.setDrawColor(203, 213, 225);
    this.doc.setLineWidth(0.3);
    this.doc.line(this.marginX, this.y, this.pageW - this.marginX, this.y);
    this.y += 5;
  }

  drawParagraph(title: string, body: string) {
    const cleanTitle = sanitizePdfText(title);
    const cleanBody = sanitizePdfText(body);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    const lines = this.doc.splitTextToSize(cleanBody, this.contentW - 4) as string[];
    const blockHeight = 6 + lines.length * 4.4 + 4;
    this.ensureSpace(blockHeight);

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(30, 64, 175);
    this.doc.text(cleanTitle, this.marginX, this.y);
    this.y += 4.8;

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    this.doc.setTextColor(51, 65, 85);
    this.doc.text(lines, this.marginX + 2, this.y);
    this.y += lines.length * 4.4 + 3.5;
  }

  drawKeyValueTable(rows: { label: string; value: string; mono?: boolean }[]) {
    const labelW = 54;
    const valueW = this.contentW - labelW - 4;

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const cleanLabel = sanitizePdfText(row.label);
      const cleanValue = sanitizePdfText(row.value || '-');

      this.doc.setFont(row.mono ? 'courier' : 'helvetica', 'normal');
      this.doc.setFontSize(8.5);
      const valLines = this.doc.splitTextToSize(cleanValue, valueW) as string[];
      const rowH = Math.max(6.5, valLines.length * 4 + 2.5);

      this.ensureSpace(rowH + 1);

      if (idx % 2 === 0) {
        this.doc.setFillColor(248, 250, 252);
        this.doc.rect(this.marginX, this.y - 4.2, this.contentW, rowH, 'F');
      }

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(71, 85, 105);
      this.doc.text(cleanLabel, this.marginX + 2, this.y);

      this.doc.setFont(row.mono ? 'courier' : 'helvetica', 'normal');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(15, 23, 42);
      this.doc.text(valLines, this.marginX + labelW, this.y);

      this.y += rowH;
    }
    this.y += 3;
  }

  drawTable(
    headers: string[],
    colWidths: number[],
    rows: string[][],
    monoCols: number[] = []
  ) {
    const headerH = 7;
    this.ensureSpace(headerH + 8);

    const drawHeader = () => {
      this.doc.setFillColor(226, 232, 240);
      this.doc.rect(this.marginX, this.y - 4.5, this.contentW, headerH, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.2);
      this.doc.setTextColor(15, 23, 42);
      let x = this.marginX + 2;
      headers.forEach((h, i) => {
        this.doc.text(sanitizePdfText(h), x, this.y);
        x += colWidths[i];
      });
      this.y += headerH - 1;
    };

    drawHeader();

    rows.forEach((r, rowIdx) => {
      const wrappedCells = r.map((cell, i) => {
        this.doc.setFont(monoCols.includes(i) ? 'courier' : 'helvetica', 'normal');
        this.doc.setFontSize(8);
        return this.doc.splitTextToSize(sanitizePdfText(cell), colWidths[i] - 3) as string[];
      });
      const maxLines = Math.max(...wrappedCells.map((c) => c.length));
      const rowH = Math.max(6, maxLines * 3.8 + 2.2);

      if (this.y + rowH > this.pageH - 18) {
        this.doc.addPage();
        this.y = 18;
        drawHeader();
      }

      if (rowIdx % 2 === 1) {
        this.doc.setFillColor(248, 250, 252);
        this.doc.rect(this.marginX, this.y - 4, this.contentW, rowH, 'F');
      }

      let x = this.marginX + 2;
      wrappedCells.forEach((lines, i) => {
        this.doc.setFont(monoCols.includes(i) ? 'courier' : 'helvetica', 'normal');
        this.doc.setFontSize(8);
        this.doc.setTextColor(30, 41, 59);
        this.doc.text(lines, x, this.y);
        x += colWidths[i];
      });

      this.y += rowH;
    });

    this.y += 4;
  }

  finalizeFooters(footerLabel: string, pageWord: string, ofWord: string) {
    const total = this.doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      this.doc.setPage(i);
      this.doc.setDrawColor(226, 232, 240);
      this.doc.setLineWidth(0.25);
      this.doc.line(this.marginX, this.pageH - 12, this.pageW - this.marginX, this.pageH - 12);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8);
      this.doc.setTextColor(100, 116, 139);
      this.doc.text(sanitizePdfText(footerLabel), this.marginX, this.pageH - 7.5);
      this.doc.text(`${pageWord} ${i} ${ofWord} ${total}`, this.pageW - this.marginX, this.pageH - 7.5, {
        align: 'right',
      });
    }
  }
}

function appendTranslationReferenceGuide(c: PdfCursor, lang: Language) {
  if (lang === 'en') {
    c.drawSectionTitle('Translation Guide: Binary Language to Natural Language');
    c.drawParagraph(
      'Core Principle (Base 2 to Human Concepts)',
      'In computing, all data is stored as sequences of bits (0 = low/off, 1 = high/on). ' +
        'Groups of 8 bits form 1 byte (256 possible states, 0 to 255). Natural-language translation depends on the data contract assigned to that memory address.'
    );
    c.drawTable(
      ['Data Type', 'How Bits Are Read', 'Binary Example', 'Natural Language Meaning'],
      [34, 52, 40, 52],
      [
        ['Unsigned Integer', 'Sum of positional weights (2^0, 2^1, ..., 2^n)', '0010 1010 (8b)', 'Natural number 42 (32 + 8 + 2).'],
        ['Signed (Two\'s Comp)', 'Highest bit (MSB) carries negative weight (-2^(n-1))', '1111 1111 (8b)', 'Negative value -1 (-128 + 127).'],
        ['IEEE-754 Float', '1 Sign bit + 8 Exponent bits + 23 Mantissa bits', '0x42F6E666', 'Positive real number ~123.45.'],
        ['UTF-8/ASCII Text', 'Each byte maps to a symbol or control command', '0100 1111 0100 1011', 'Readable text "OK" (79 and 75).'],
        ['RGBA Color (32b)', '4 bytes: Red, Green, Blue, and Alpha opacity', '0x2563EBFF', 'Vibrant blue (#2563EB, 100% opaque).'],
        ['Flags / Bitmask', 'Each isolated bit enables or disables a state', '0b00001001', 'Device Ready (b0=1) and Pump On (b3=1).'],
      ],
      [2]
    );
  } else if (lang === 'es') {
    c.drawSectionTitle('Guía de Traducción: Lenguaje Binario a Lenguaje Natural');
    c.drawParagraph(
      'Principio Fundamental (Base 2 a Conceptos Humanos)',
      'En computación, toda información se almacena como secuencias de bits (0 = bajo/apagado, 1 = alto/encendido). ' +
        'Grupos de 8 bits forman 1 byte (256 combinaciones posibles, de 0 a 255). La traducción al lenguaje natural depende del tipo de dato asignado a esa dirección de memoria.'
    );
    c.drawTable(
      ['Tipo de Dato', 'Cómo se Leen los Bits', 'Ejemplo Binario', 'Traducción en Lenguaje Natural'],
      [34, 52, 40, 52],
      [
        ['Entero Sin Signo', 'Suma de los pesos posicionales (2^0, 2^1, ..., 2^n)', '0010 1010 (8b)', 'Número natural 42 (32 + 8 + 2).'],
        ['Con Signo (C2)', 'El bit más alto (MSB) indica signo negativo (-2^(n-1))', '1111 1111 (8b)', 'Valor negativo -1 (-128 + 127).'],
        ['Float IEEE-754', '1 bit Signo + 8 bits Exponente + 23 bits Mantisa', '0x42F6E666', 'Número real positivo ~123,45.'],
        ['Texto UTF-8/ASCII', 'Cada byte mapea un símbolo o carácter de control', '0100 1111 0100 1011', 'Texto legible "OK" (79 y 75).'],
        ['Color RGBA (32b)', '4 bytes: Rojo, Verde, Azul y Opacidad Alfa', '0x2563EBFF', 'Azul vibrante (#2563EB, 100% opaco).'],
        ['Banderas / Máscara', 'Cada bit aislado activa o desactiva un estado', '0b00001001', 'Dispositivo Listo (b0=1) y Bomba Activa (b3=1).'],
      ],
      [2]
    );
  } else {
    c.drawSectionTitle('Guia de Tradução: Linguagem Binária para Linguagem Natural');
    c.drawParagraph(
      'Princípio Fundamental (Base 2 para Conceitos Humanos)',
      'Na computação, toda informação é armazenada como sequências de bits (0 = nível baixo/desligado, 1 = nível alto/ligado). ' +
        'Agrupamentos de 8 bits formam 1 byte (256 combinações possíveis, de 0 a 255). A tradução para linguagem natural depende do tipo de dado atribuído àquele endereço de memória.'
    );
    c.drawTable(
      ['Tipo de Dado', 'Como os Bits são Lidos', 'Exemplo Binário', 'Tradução em Linguagem Natural'],
      [34, 52, 40, 52],
      [
        ['Inteiro Sem Sinal', 'Soma dos pesos posicionais (2^0, 2^1, ..., 2^n)', '0010 1010 (8b)', 'Número natural 42 (32 + 8 + 2).'],
        ['Com Sinal (C2)', 'Bit mais alto (MSB) indica sinal negativo (-2^(n-1))', '1111 1111 (8b)', 'Valor negativo -1 (-128 + 127).'],
        ['Float IEEE-754', '1 bit Sinal + 8 bits Expoente + 23 bits Mantissa', '0x42F6E666', 'Número real positivo ~123,45.'],
        ['Texto UTF-8/ASCII', 'Cada byte mapeia um símbolo ou caractere de controle', '0100 1111 0100 1011', 'Texto legível "OK" (79 e 75).'],
        ['Cor RGBA (32b)', '4 bytes: Vermelho, Verde, Azul e Opacidade Alfa', '0x2563EBFF', 'Azul vibrante (#2563EB, 100% opaco).'],
        ['Flags / Máscara', 'Cada bit isolado liga ou desliga um estado lógico', '0b00001001', 'Dispositivo Pronto (b0=1) e Bomba Ligada (b3=1).'],
      ],
      [2]
    );
  }
}

export function exportVariableReportPdf(
  variable: BinaryVariable,
  decoded: DecodedData,
  lang: Language = 'pt'
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const c = new PdfCursor(doc);
  const locale = LANGUAGE_LOCALE[lang];
  const nowStr = new Date().toLocaleString(locale);
  const meta = getVariableLocalizedMeta(variable.id, variable.name, variable.category, lang);
  const translation = buildNaturalLanguageTranslation(variable, decoded, lang);

  const bannerTitle =
    lang === 'en'
      ? 'BitScope - Binary to Natural Language Translation'
      : lang === 'es'
        ? 'BitScope - Traducción Binaria a Lenguaje Natural'
        : 'BitScope - Tradução Binária para Linguagem Natural';

  const generatedLabel =
    lang === 'en' ? `Generated ${nowStr}` : lang === 'es' ? `Generado el ${nowStr}` : `Gerado em ${nowStr}`;

  c.drawBanner(bannerTitle, translation.headline, generatedLabel);

  c.drawSectionTitle(
    lang === 'en'
      ? '1. Complete Natural Language Translation'
      : lang === 'es'
        ? '1. Traducción Completa a Lenguaje Natural'
        : '1. Tradução Completa em Linguagem Natural'
  );
  for (const p of translation.paragraphs) {
    c.drawParagraph(p.title, p.body);
  }

  c.drawSectionTitle(
    lang === 'en'
      ? '2. Simultaneous Interpretations Technical Summary'
      : lang === 'es'
        ? '2. Cuadro Técnico de Interpretaciones Simultáneas'
        : '2. Quadro Técnico de Interpretações Simultâneas'
  );

  const parityText =
    lang === 'en'
      ? decoded.stats.onesCount % 2 === 0
        ? 'Even'
        : 'Odd'
      : lang === 'es'
        ? decoded.stats.onesCount % 2 === 0
          ? 'Par'
          : 'Impar'
        : decoded.stats.parity;

  c.drawKeyValueTable([
    {
      label: lang === 'en' ? 'Variable / Category' : lang === 'es' ? 'Variable / Categoría' : 'Variável / Categoria',
      value: `${meta.name} (${meta.category})`,
    },
    {
      label: lang === 'en' ? 'Total Size' : lang === 'es' ? 'Dimensión Total' : 'Dimensão Total',
      value: `${decoded.byteCount.toLocaleString(locale)} bytes (${decoded.bitCount.toLocaleString(locale)} bits = ${formatBitsMetric(decoded.bitCount)})`,
    },
    {
      label: lang === 'en' ? 'Byte Order' : lang === 'es' ? 'Orden de Bytes' : 'Ordem de Bytes',
      value:
        variable.endianness === 'big'
          ? lang === 'en'
            ? 'Big-Endian (MSB first)'
            : lang === 'es'
              ? 'Big-Endian (MSB primero)'
              : 'Big-Endian (MSB primeiro)'
          : lang === 'en'
            ? 'Little-Endian (LSB first)'
            : lang === 'es'
              ? 'Little-Endian (LSB primero)'
              : 'Little-Endian (LSB primeiro)',
    },
    { label: lang === 'en' ? 'Binary (4b)' : lang === 'es' ? 'Binario (4b)' : 'Binário (4b)', value: decoded.binaryGrouped.slice(0, 220), mono: true },
    { label: 'Hexadecimal', value: decoded.hexPrefixed, mono: true },
    {
      label: lang === 'en' ? 'Unsigned Integer' : lang === 'es' ? 'Entero Sin Signo' : 'Inteiro Sem Sinal',
      value: decoded.unsignedStr,
      mono: true,
    },
    {
      label: lang === 'en' ? 'Signed (Two\'s Comp)' : lang === 'es' ? 'Con Signo (C2)' : 'Inteiro Com Sinal (C2)',
      value: decoded.signedStr,
      mono: true,
    },
    { label: 'Octal / Base64', value: `${decoded.octalPrefixed} | ${decoded.base64.slice(0, 64)}`, mono: true },
    ...(decoded.float32
      ? [
          {
            label: 'IEEE-754 Float32',
            value: `${decoded.float32.formatted} (S=${decoded.float32.sign}, Exp=${decoded.float32.exponentUnbiased})`,
            mono: true,
          },
        ]
      : []),
    ...(decoded.float64
      ? [
          {
            label: 'IEEE-754 Float64',
            value: decoded.float64.formatted,
            mono: true,
          },
        ]
      : []),
    {
      label: lang === 'en' ? 'UTF-8 / ASCII Text' : 'Texto UTF-8 / ASCII',
      value:
        decoded.utf8Text.replace(/[\x00-\x1f\x7f]/g, '.').slice(0, 180) ||
        (lang === 'en' ? '(empty)' : lang === 'es' ? '(vacío)' : '(vazio)'),
      mono: true,
    },
    {
      label: lang === 'en' ? 'Bit Statistics' : lang === 'es' ? 'Estadísticas de Bits' : 'Estatísticas de Bits',
      value:
        lang === 'en'
          ? `1 Bits: ${decoded.stats.onesCount.toLocaleString(locale)} | 0 Bits: ${decoded.stats.zerosCount.toLocaleString(locale)} | Density: ${decoded.stats.densityPct}% | Parity: ${parityText}`
          : lang === 'es'
            ? `Bits 1: ${decoded.stats.onesCount.toLocaleString(locale)} | Bits 0: ${decoded.stats.zerosCount.toLocaleString(locale)} | Densidad: ${decoded.stats.densityPct}% | Paridad: ${parityText}`
            : `Bits 1: ${decoded.stats.onesCount.toLocaleString(locale)} | Bits 0: ${decoded.stats.zerosCount.toLocaleString(locale)} | Densidade: ${decoded.stats.densityPct}% | Paridade: ${parityText}`,
    },
  ]);

  if (translation.mappedFields.length > 0) {
    c.drawSectionTitle(
      lang === 'en'
        ? '3. Mapped Fields and Bit Meanings'
        : lang === 'es'
          ? '3. Campos Mapeados y Significado por Bit'
          : '3. Campos Mapeados e Significado por Bit'
    );
    c.drawTable(
      lang === 'en'
        ? ['Field', 'Bits', 'Binary', 'Value', 'Meaning']
        : lang === 'es'
          ? ['Campo', 'Bits', 'Binario', 'Valor', 'Traducción']
          : ['Campo', 'Bits', 'Binário', 'Valor', 'Tradução'],
      [34, 20, 30, 32, 62],
      translation.mappedFields.map((f) => [f.label, f.range, f.binary, f.value, f.meaning]),
      [1, 2, 3]
    );
  }

  const first10 = extractFirst10SortedNumbers(variable);
  const secSortedNum = translation.mappedFields.length > 0 ? '4' : '3';
  const secByteNum = translation.mappedFields.length > 0 ? '5' : '4';

  c.drawSectionTitle(
    lang === 'en'
      ? `${secSortedNum}. First 10 Sorted Numbers (Ascending)`
      : lang === 'es'
        ? `${secSortedNum}. 10 Primeros Números Ordenados (Creciente)`
        : `${secSortedNum}. 10 Primeiros Números Ordenados (Crescente)`
  );
  c.drawParagraph(
    lang === 'en'
      ? 'Ordering & Stream Freeze'
      : lang === 'es'
        ? 'Ordenamiento y Bloqueo de Flujo'
        : 'Ordenação e Travamento de Fluxo',
    lang === 'en'
      ? `Original first ${first10.original.length}: [${first10.original.join(', ')}] -> Sorted ascending: [${first10.sorted.join(', ')}]. Real-time stream locked after capture.`
      : lang === 'es'
        ? `Primeros ${first10.original.length} originales: [${first10.original.join(', ')}] -> Orden creciente: [${first10.sorted.join(', ')}]. Flujo bloqueado tras la captura.`
        : `Primeiros ${first10.original.length} originais: [${first10.original.join(', ')}] -> Ordem crescente: [${first10.sorted.join(', ')}]. Fluxo travado após captura.`
  );
  c.drawTable(
    lang === 'en'
      ? ['Rank', 'Sorted Value (Dec)', 'Hexadecimal', 'Original Position Value']
      : lang === 'es'
        ? ['Pos.', 'Valor Ordenado (Dec)', 'Hexadecimal', 'Valor Original en Posición']
        : ['Ordem', 'Valor Ordenado (Dec)', 'Hexadecimal', 'Valor Original na Posição'],
    [22, 54, 42, 60],
    first10.sorted.map((val, idx) => [
      `#${idx + 1}`,
      val.toLocaleString(locale),
      `0x${Math.max(0, val).toString(16).toUpperCase()}`,
      (first10.original[idx] ?? 0).toLocaleString(locale),
    ]),
    [0, 1, 2, 3]
  );

  c.drawSectionTitle(
    lang === 'en'
      ? `${secByteNum}. Byte-by-Byte Sample (First 32 bytes)`
      : lang === 'es'
        ? `${secByteNum}. Muestra Byte a Byte (Primeros 32 bytes)`
        : `${secByteNum}. Amostra Byte a Byte (Até os primeiros 32 bytes)`
  );
  c.drawTable(
    lang === 'en'
      ? ['Index', 'Hex', 'Decimal', 'Binary (8b)', 'Character / Control']
      : lang === 'es'
        ? ['Índice', 'Hex', 'Decimal', 'Binario (8b)', 'Carácter / Control']
        : ['Índice', 'Hex', 'Decimal', 'Binário (8b)', 'Caractere / Controle'],
    [22, 24, 24, 38, 70],
    decoded.asciiBytes.slice(0, 32).map((b) => [
      `[${b.index}]`,
      `0x${b.hex}`,
      String(b.byte),
      b.binary,
      b.controlName
        ? `${lang === 'en' ? 'Control' : 'Control'} ${b.controlName}`.replace('Control ', lang === 'pt' ? 'Controle ' : 'Control ')
        : b.byte >= 0x80
          ? lang === 'en'
            ? 'UTF-8 (Multibyte)'
            : 'UTF-8 (Multibyte)'
          : b.isControl
            ? lang === 'en'
              ? 'Non-printable'
              : lang === 'es'
                ? 'No imprimible'
                : 'Não imprimível'
            : `"${b.char}"`,
    ]),
    [0, 1, 2, 3]
  );

  appendTranslationReferenceGuide(c, lang);

  c.finalizeFooters(
    lang === 'en'
      ? 'BitScope - Technical Report on Binary to Natural Language Translation'
      : lang === 'es'
        ? 'BitScope - Informe Técnico de Traducción Binaria a Lenguaje Natural'
        : 'BitScope - Relatório Técnico de Tradução Binária para Linguagem Natural',
    lang === 'en' ? 'Page' : lang === 'es' ? 'Página' : 'Página',
    lang === 'en' ? 'of' : 'de'
  );

  const safeSlug =
    meta.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_|_$/g, '') || 'variable';
  const filePrefix =
    lang === 'en' ? 'BitScope_Report_' : lang === 'es' ? 'BitScope_Informe_' : 'BitScope_Traducao_';
  doc.save(`${filePrefix}${safeSlug}.pdf`);
}

export function buildTranslationGuidePdfDoc(lang: Language = 'pt'): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const c = new PdfCursor(doc);
  const nowStr = new Date().toLocaleDateString(LANGUAGE_LOCALE[lang]);

  if (lang === 'en') {
    c.drawBanner(
      'Professional Guide: Binary Language -> Natural Language',
      'Decoding Manual for Bits, Integers, Text, Floating Point & Protocols',
      `Edition ${nowStr}`
    );
    c.drawSectionTitle('1. Fundamentals: From Electrical Signal to Human Meaning');
    c.drawParagraph(
      'What a Bit Is and Why Context Matters',
      'A bit (binary digit) represents just two physical states: 0 (false/off) or 1 (true/on). ' +
        'By itself, 01000001 is neither a number nor a letter; it only gains natural-language meaning when we apply an interpretation contract: ' +
        'as an unsigned integer it means 65; as ASCII text it means "A"; as a hardware register it can signal that channels b6 and b0 are active.'
    );
    c.drawParagraph(
      'Storage Scales (Bytes vs Bits)',
      '1 Byte equals 8 bits (256 states). In memory and network engineering, KiB (1,024 bytes = 8.192 kbits) and MiB (1,048,576 bytes = 8.39 Mbits) are used.'
    );
    c.drawSectionTitle('2. Translating Integers (Unsigned vs Two\'s Complement)');
    c.drawParagraph(
      'Unsigned Natural Integers',
      'Each binary position from right to left doubles in weight: 1, 2, 4, 8, 16, 32, 64, 128. ' +
        'To translate 0b0101_1010, add the active positions (1): 64 + 16 + 8 + 2 = 90.'
    );
    c.drawParagraph(
      'Signed Integers (Two\'s Complement)',
      'To represent negative temperatures or balances, the leftmost bit (MSB) carries negative weight (-128 in 8-bit). ' +
        'Rule of thumb: if MSB = 0, the number is positive or zero; if MSB = 1, the number is negative.'
    );
    c.drawSectionTitle('3. Translating Real Numbers (IEEE-754 Float32 & Float64)');
    c.drawParagraph(
      'How 32 Bits Represent Fractional Values',
      'IEEE-754 splits 32 bits into 1 Sign bit (S), 8 biased-127 Exponent bits (E), and 23 fractional Mantissa bits (M). ' +
        'For example, 0x42F6E666 translates to positive sign (S=0), true exponent +6 (133 - 127), and mantissa 1.9289..., yielding 123.45.'
    );
    c.drawSectionTitle('4. Translating Text (ASCII and UTF-8)');
    c.drawParagraph(
      'Printable Characters and Control Bytes',
      'In standard ASCII (0x20 to 0x7E), bytes represent letters, digits, and punctuation: 0x42 = "B", 0x69 = "i", 0x74 = "t". ' +
        'Values below 0x20 are invisible control codes (e.g., 0x00 = NUL, 0x0A = LF, 0x0D = CR).'
    );
    c.drawSectionTitle('5. Byte Order (Big-Endian vs Little-Endian)');
    c.drawParagraph(
      'Why the Same Memory Produces Opposite Values',
      'Big-Endian (network protocols) stores the most significant byte first. Little-Endian (x86/ARM CPUs) stores the least significant byte at the lowest address.'
    );
  } else if (lang === 'es') {
    c.drawBanner(
      'Guía Profesional: Lenguaje Binario -> Lenguaje Natural',
      'Manual de Decodificación de Bits, Números, Texto, Punto Flotante y Protocolos',
      `Edición ${nowStr}`
    );
    c.drawSectionTitle('1. Fundamentos: De la Señal Eléctrica al Significado Humano');
    c.drawParagraph(
      'Qué es un Bit y por qué necesita Contexto',
      'Un bit (binary digit) representa solo dos estados físicos: 0 (falso/apagado) o 1 (verdadero/encendido). ' +
        'Aisladamente, 01000001 no es número ni letra; solo adquiere significado cuando aplicamos un contrato de interpretación: ' +
        'como entero sin signo equivale a 65; como ASCII equivale a "A"; como registro de hardware puede indicar que los canales b6 y b0 están activos.'
    );
    c.drawParagraph(
      'Escalas de Almacenamiento (Bytes vs Bits)',
      '1 Byte equivale a 8 bits (256 estados). En ingeniería de memoria y redes se usan KiB (1.024 bytes = 8,192 kbits) y MiB (1.048.576 bytes = 8,39 Mbits).'
    );
    c.drawSectionTitle('2. Traducción de Números Enteros (Sin Signo vs Complemento a 2)');
    c.drawParagraph(
      'Enteros Naturales (Unsigned)',
      'Cada posición binaria de derecha a izquierda duplica su valor: 1, 2, 4, 8, 16, 32, 64, 128. ' +
        'Para traducir 0b0101_1010, se suman las posiciones activas (1): 64 + 16 + 8 + 2 = 90.'
    );
    c.drawParagraph(
      'Enteros Negativos (Complemento a 2 / Signed)',
      'Para representar temperaturas negativas, el bit más a la izquierda (MSB) tiene peso negativo (-128 en 8 bits). ' +
        'Regla práctica: si MSB = 0, el número es positivo o cero; si MSB = 1, es negativo.'
    );
    c.drawSectionTitle('3. Traducción de Números Reales (Estándar IEEE-754 Float32 y Float64)');
    c.drawParagraph(
      'Cómo 32 Bits Representan Fracciones Decimales',
      'IEEE-754 divide 32 bits en 1 bit de Signo (S), 8 bits de Exponente con sesgo 127 (E) y 23 bits de Mantisa fraccionaria (M). ' +
        'Por ejemplo, 0x42F6E666 se traduce como signo positivo (S=0), exponente real +6 (133 - 127) y mantisa 1,9289..., dando 123,45.'
    );
    c.drawSectionTitle('4. Traducción de Texto (ASCII y UTF-8)');
    c.drawParagraph(
      'Caracteres Imprimibles y Bytes de Control',
      'En la tabla ASCII estándar (0x20 a 0x7E), los bytes forman letras, dígitos y puntuación: 0x42 = "B", 0x69 = "i", 0x74 = "t". ' +
        'Valores menores que 0x20 son comandos de control (ej: 0x00 = NUL, 0x0A = LF, 0x0D = CR).'
    );
    c.drawSectionTitle('5. Orden de Bytes (Big-Endian vs Little-Endian)');
    c.drawParagraph(
      'Por qué la Misma Memoria Genera Valores Opuestos',
      'Big-Endian (redes TCP/IP) guarda el byte más significativo primero. Little-Endian (procesadores x86 y ARM) guarda el byte menos significativo en la menor dirección.'
    );
  } else {
    c.drawBanner(
      'Guia Profissional: Linguagem Binária -> Linguagem Natural',
      'Manual de Decodificação de Bits, Números, Textos, Ponto Flutuante e Protocolos',
      `Edição ${nowStr}`
    );
    c.drawSectionTitle('1. Fundamentos: Do Sinal Elétrico ao Significado Humano');
    c.drawParagraph(
      'O que é um Bit e por que ele precisa de Contexto',
      'Um bit (binary digit) representa apenas dois estados físicos: 0 (falso/desligado) ou 1 (verdadeiro/ligado). ' +
        'Isoladamente, a sequência 01000001 não é número nem letra; ela só ganha tradução em linguagem natural quando aplicamos um contrato de interpretação: ' +
        'como inteiro sem sinal significa o número 65; como caractere ASCII significa a letra "A"; como registrador de hardware pode indicar que os canais b6 e b0 estão ativos.'
    );
    c.drawParagraph(
      'Escalas de Armazenamento (Bytes vs Bits)',
      '1 Byte equivale a 8 bits (256 estados). Em engenharia de memória e redes, utiliza-se KiB (1.024 bytes = 8,192 kbits) e MiB (1.048.576 bytes = 8,39 Mbits).'
    );
    c.drawSectionTitle('2. Tradução de Números Inteiros (Sem Sinal vs Complemento de 2)');
    c.drawParagraph(
      'Inteiros Naturais (Unsigned)',
      'Cada posição binária da direita para a esquerda dobra de valor: 1, 2, 4, 8, 16, 32, 64, 128. ' +
        'Para traduzir 0b0101_1010 para linguagem natural, somam-se as posições ligadas (1): 64 + 16 + 8 + 2 = 90.'
    );
    c.drawParagraph(
      'Inteiros Negativos (Complemento de 2 / Signed)',
      'Para representar temperaturas negativas ou saldos, o bit mais à esquerda (MSB) passa a carregar peso negativo (-128 em 8 bits). ' +
        'Regra prática: se MSB = 0, o número é positivo ou zero; se MSB = 1, o número é negativo.'
    );
    c.drawSectionTitle('3. Tradução de Números Reais (Padrão IEEE-754 Float32 e Float64)');
    c.drawParagraph(
      'Como 32 Bits Representam Frações Decimais',
      'Diferente dos inteiros, o padrão IEEE-754 divide 32 bits em 1 bit de Sinal (S), 8 bits de Expoente com viés de 127 (E) e 23 bits de Mantissa fracionária (M). ' +
        'Por exemplo, 0x42F6E666 traduz-se naturalmente como sinal positivo (S=0), expoente real +6 (133 - 127) e mantissa 1,9289..., resultando em 123,45.'
    );
    c.drawSectionTitle('4. Tradução de Texto (ASCII e UTF-8)');
    c.drawParagraph(
      'Caracteres Imprimíveis e Bytes de Controle',
      'Na tabela ASCII padrão (bytes 0x20 a 0x7E), os bits formam letras, dígitos e pontuação: 0x42 = "B", 0x69 = "i", 0x74 = "t". ' +
        'Valores abaixo de 0x20 são comandos invisíveis (ex: 0x00 = NUL, 0x0A = LF, 0x0D = CR).'
    );
    c.drawSectionTitle('5. Ordem de Bytes (Big-Endian vs Little-Endian)');
    c.drawParagraph(
      'Por que a Mesma Memória Gera Valores Opostos',
      'Big-Endian (redes TCP/IP) grava o byte mais significativo primeiro. Little-Endian (processadores x86 e ARM) grava o byte menos significativo no menor endereço.'
    );
  }

  appendTranslationReferenceGuide(c, lang);

  c.drawSectionTitle(
    lang === 'en'
      ? '6. Quick Reference Table: Hexadecimal <-> Binary <-> Decimal'
      : lang === 'es'
        ? '6. Tabla Rápida Hexadecimal <-> Binario <-> Decimal'
        : '6. Tabela Rápida Hexadecimal <-> Binário <-> Decimal'
  );
  c.drawTable(
    lang === 'en'
      ? ['Hex', 'Binary (4b)', 'Decimal', 'Hex', 'Binary (4b)', 'Decimal']
      : lang === 'es'
        ? ['Hex', 'Binario (4b)', 'Decimal', 'Hex', 'Binario (4b)', 'Decimal']
        : ['Hex', 'Binário (4b)', 'Decimal', 'Hex', 'Binário (4b)', 'Decimal'],
    [22, 36, 31, 22, 36, 31],
    [
      ['0x0', '0000', '0', '0x8', '1000', '8'],
      ['0x1', '0001', '1', '0x9', '1001', '9'],
      ['0x2', '0010', '2', '0xA', '1010', '10'],
      ['0x3', '0011', '3', '0xB', '1011', '11'],
      ['0x4', '0100', '4', '0xC', '1100', '12'],
      ['0x5', '0101', '5', '0xD', '1101', '13'],
      ['0x6', '0110', '6', '0xE', '1110', '14'],
      ['0x7', '0111', '7', '0xF', '1111', '15'],
    ],
    [0, 1, 2, 3, 4, 5]
  );

  c.finalizeFooters(
    lang === 'en'
      ? 'BitScope - Professional Guide to Binary to Natural Language Translation'
      : lang === 'es'
        ? 'BitScope - Guía Profesional de Traducción Binaria a Lenguaje Natural'
        : 'BitScope - Guia Profissional de Tradução Binária para Linguagem Natural',
    lang === 'en' ? 'Page' : 'Página',
    lang === 'en' ? 'of' : 'de'
  );
  return doc;
}

export function exportTranslationGuidePdf(lang: Language = 'pt'): void {
  const doc = buildTranslationGuidePdfDoc(lang);
  const filename =
    lang === 'en'
      ? 'BitScope_Binary_Natural_Language_Guide.pdf'
      : lang === 'es'
        ? 'BitScope_Guia_Binario_Lenguaje_Natural.pdf'
        : 'BitScope_Guia_Binario_Linguagem_Natural.pdf';
  doc.save(filename);
}
