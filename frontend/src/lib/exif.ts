export interface ExifMetadata {
  latitude?: number;
  longitude?: number;
  capturedAt?: string;
}

function readString(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function readDms(
  view: DataView,
  tiffStart: number,
  valueOffset: number,
  littleEndian: boolean
): number | undefined {
  const base = tiffStart + valueOffset;
  if (base + 24 > view.byteLength) return undefined;
  const deg = readRational(view, base, littleEndian);
  const min = readRational(view, base + 8, littleEndian);
  const sec = readRational(view, base + 16, littleEndian);
  const val = deg + min / 60 + sec / 3600;
  return Number.isFinite(val) ? val : undefined;
}

function parseExifDate(raw: string): string | undefined {
  // Format: "YYYY:MM:DD HH:MM:SS"
  const m = raw.trim().match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return undefined;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export async function extractExifMetadata(file: File): Promise<ExifMetadata> {
  if (!file.type.includes('jpeg') && !/\.jpe?g$/i.test(file.name)) {
    return {};
  }

  try {
    const buffer = await file.slice(0, 131072).arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return {};
    }

    let pos = 2;
    let tiffStart = -1;
    while (pos + 4 < view.byteLength) {
      const marker = view.getUint16(pos, false);
      if (marker === 0xffe1) {
        if (pos + 10 <= view.byteLength && readString(view, pos + 4, 4) === 'Exif') {
          tiffStart = pos + 10;
          break;
        }
      }
      if ((marker & 0xff00) !== 0xff00) break;
      const segLen = view.getUint16(pos + 2, false);
      if (segLen < 2) break;
      pos += 2 + segLen;
    }

    if (tiffStart < 0 || tiffStart + 8 > view.byteLength) return {};

    const endianTag = readString(view, tiffStart, 2);
    if (endianTag !== 'II' && endianTag !== 'MM') return {};
    const le = endianTag === 'II';

    const ifd0Offset = view.getUint32(tiffStart + 4, le);
    const ifd0Start = tiffStart + ifd0Offset;
    if (ifd0Start + 2 > view.byteLength) return {};

    let exifIfdOffset: number | null = null;
    let gpsIfdOffset: number | null = null;
    const ifd0Count = view.getUint16(ifd0Start, le);

    for (let i = 0; i < ifd0Count; i++) {
      const entry = ifd0Start + 2 + i * 12;
      if (entry + 12 > view.byteLength) break;
      const tag = view.getUint16(entry, le);
      if (tag === 0x8769) exifIfdOffset = view.getUint32(entry + 8, le);
      if (tag === 0x8825) gpsIfdOffset = view.getUint32(entry + 8, le);
    }

    const result: ExifMetadata = {};

    if (exifIfdOffset !== null) {
      const exifStart = tiffStart + exifIfdOffset;
      if (exifStart + 2 <= view.byteLength) {
        const count = view.getUint16(exifStart, le);
        for (let i = 0; i < count; i++) {
          const entry = exifStart + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, le);
          if (tag === 0x9003) {
            const len = view.getUint32(entry + 4, le);
            const valOffset = view.getUint32(entry + 8, le);
            const strStart = len <= 4 ? entry + 8 : tiffStart + valOffset;
            if (strStart + len <= view.byteLength) {
              const parsed = parseExifDate(readString(view, strStart, len));
              if (parsed) result.capturedAt = parsed;
            }
          }
        }
      }
    }

    if (gpsIfdOffset !== null) {
      const gpsStart = tiffStart + gpsIfdOffset;
      if (gpsStart + 2 <= view.byteLength) {
        const count = view.getUint16(gpsStart, le);
        let latRef = 'N';
        let lonRef = 'E';
        let latVal: number | undefined;
        let lonVal: number | undefined;

        for (let i = 0; i < count; i++) {
          const entry = gpsStart + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, le);
          const valOffset = view.getUint32(entry + 8, le);
          if (tag === 0x0001) {
            latRef = readString(view, entry + 8, 2) || 'N';
          } else if (tag === 0x0002) {
            latVal = readDms(view, tiffStart, valOffset, le);
          } else if (tag === 0x0003) {
            lonRef = readString(view, entry + 8, 2) || 'E';
          } else if (tag === 0x0004) {
            lonVal = readDms(view, tiffStart, valOffset, le);
          }
        }

        if (latVal !== undefined && lonVal !== undefined) {
          result.latitude = latRef.toUpperCase() === 'S' ? -latVal : latVal;
          result.longitude = lonRef.toUpperCase() === 'W' ? -lonVal : lonVal;
        }
      }
    }

    return result;
  } catch {
    return {};
  }
}
