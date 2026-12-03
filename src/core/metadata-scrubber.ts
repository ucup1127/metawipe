import exifr from "exifr";

export type ImageFormat = "jpeg" | "png" | "webp" | "other";
export type PrivacyRiskLevel = "HIGH" | "MEDIUM" | "CLEAN";
export type ScrubMode = "lossless" | "canvas";

export type MetadataCategory =
  | "GPS"
  | "EXIF"
  | "XMP"
  | "IPTC"
  | "MakerNote"
  | "PNG Text/Time"
  | "JPEG Comment"
  | "Other";

export interface MetadataTagEntry {
  key: string;
  value: string;
  category: MetadataCategory;
  sensitivity: "high" | "medium" | "low";
  reason?: string;
}

export interface GpsCoordinates {
  latitude: number;
  longitude: number;
  altitude?: number;
}

export interface BinarySegmentInfo {
  id: string;
  markerOrChunk: string;
  hexCode: string;
  offset: number;
  length: number;
  classification: "metadata" | "image-data" | "color-profile" | "container";
  description: string;
  preview?: string;
}

export interface RiskSignals {
  hasGps: boolean;
  hasSerial: boolean;
  hasDevice: boolean;
  hasDate: boolean;
  hasSoftware: boolean;
  hiddenSegmentCount: number;
}

export interface MetadataAuditResult {
  format: ImageFormat;
  mimeType: string;
  fileSize: number;
  riskLevel: PrivacyRiskLevel;
  riskReasons: string[];
  riskSignals: RiskSignals;
  gps: GpsCoordinates | null;
  tags: MetadataTagEntry[];
  totalTags: number;
  binarySegments: BinarySegmentInfo[];
  hasColorProfile: boolean;
  metadataBytesEstimate: number;
}

export interface ScrubVerification {
  verifiedClean: boolean;
  remainingTags: number;
  remainingSensitiveSegments: number;
  auditAfter: MetadataAuditResult;
}

export interface ScrubResult {
  modeUsed: ScrubMode;
  fallbackReason?: string;
  outputBuffer: ArrayBuffer;
  outputMimeType: string;
  outputExtension: string;
  originalSize: number;
  scrubbedSize: number;
  bytesRemoved: number;
  percentReduced: number;
  removedSegments: BinarySegmentInfo[];
  preservedSegments: BinarySegmentInfo[];
  verification: ScrubVerification;
}

const ASCII_DECODER = new TextDecoder("utf-8", { fatal: false });
const LATIN1_DECODER = new TextDecoder("latin1", { fatal: false });

export const MAX_IMAGE_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB per image

export interface MagicByteValidationResult {
  valid: boolean;
  format: ImageFormat;
  errorCode?: "empty" | "too-large" | "invalid-magic";
  error?: string;
}

export function sanitizeMetadataText(input: string, maxLength = 512): string {
  const cleaned = input
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, " ")
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength)}...`;
}

/**
 * Validates actual binary magic bytes rather than trusting MIME type or file extension.
 * Enforces:
 * - JPEG: FF D8 FF
 * - PNG:  89 50 4E 47 0D 0A 1A 0A
 * - WebP: 52 49 46 46 .... 57 45 42 50 (RIFF....WEBP)
 */
export function validateImageMagicBytes(
  buffer: ArrayBuffer
): MagicByteValidationResult {
  if (buffer.byteLength === 0) {
    return {
      valid: false,
      format: "other",
      errorCode: "empty",
      error: "File kosong dan tidak berisi data gambar.",
    };
  }

  if (buffer.byteLength > MAX_IMAGE_FILE_SIZE_BYTES) {
    return {
      valid: false,
      format: "other",
      errorCode: "too-large",
      error: "Ukuran file melebihi batas aman 50 MB per foto.",
    };
  }

  const bytes = new Uint8Array(buffer);

  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { valid: true, format: "jpeg" };
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, format: "png" };
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, format: "webp" };
  }

  return {
    valid: false,
    format: "other",
    errorCode: "invalid-magic",
    error:
      "Header file tidak valid atau rusak. Hanya foto JPEG, PNG, dan WebP asli yang didukung.",
  };
}

const HIGH_RISK_KEY_PATTERNS = [
  "serialnumber",
  "bodyserialnumber",
  "lensserialnumber",
  "cameraserialnumber",
  "internalserialnumber",
  "imageuniqueid",
  "ownername",
  "cameraownername",
  "gpslatitude",
  "gpslongitude",
];

const MEDIUM_RISK_KEY_PATTERNS = [
  "make",
  "model",
  "lensmodel",
  "lensmake",
  "lensinfo",
  "datetimeoriginal",
  "createdate",
  "datetimedigitized",
  "modifydate",
  "datetime",
  "creationtime",
  "software",
  "processingsoftware",
  "creatortool",
  "artist",
  "author",
  "creator",
  "copyright",
  "usercomment",
  "comment",
  "imagedescription",
  "hostcomputer",
  "makernote",
];

const JPEG_STRIP_MARKERS = new Set<number>([
  0xffe1, // APP1: EXIF / XMP / ExtendedXMP
  0xffe3, // APP3: Meta / Vendor
  0xffe4, // APP4
  0xffe5, // APP5
  0xffe6, // APP6
  0xffe7, // APP7
  0xffe8, // APP8
  0xffe9, // APP9
  0xffea, // APP10
  0xffeb, // APP11
  0xffec, // APP12: Picture Info / Ducky
  0xffed, // APP13: IPTC / Photoshop IRB
  0xffef, // APP15
  0xfffe, // COM: Comment
]);

const PNG_STRIP_CHUNKS = new Set<string>([
  "eXIf",
  "tEXt",
  "iTXt",
  "zTXt",
  "tIME",
]);

const WEBP_STRIP_CHUNKS = new Set<string>(["EXIF", "XMP "]);

export function detectImageFormat(buffer: ArrayBuffer): ImageFormat {
  const bytes = new Uint8Array(buffer);

  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }

  return "other";
}

export function formatToMimeType(format: ImageFormat, fallback?: string): string {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    default:
      return fallback && fallback.startsWith("image/") ? fallback : "image/png";
  }
}

export function formatToExtension(format: ImageFormat): string {
  switch (format) {
    case "jpeg":
      return "jpg";
    case "png":
      return "png";
    case "webp":
      return "webp";
    default:
      return "png";
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Uint8Array) &&
    !(value instanceof Date)
  );
}

function formatTagValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") {
    return sanitizeMetadataText(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? String(value) : value.toISOString();
  }
  if (value instanceof Uint8Array) {
    if (value.length === 0) return "[0 bytes]";
    const preview = Array.from(value.slice(0, 16))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(" ");
    return `[Data ${value.length} byte: ${preview}${value.length > 16 ? " ..." : ""}]`;
  }
  if (Array.isArray(value)) {
    const formatted = value.slice(0, 12).map((item) => formatTagValue(item));
    return sanitizeMetadataText(
      `[${formatted.join(", ")}${value.length > 12 ? ", ..." : ""}]`
    );
  }
  if (isPlainRecord(value)) {
    try {
      return sanitizeMetadataText(JSON.stringify(value));
    } catch {
      return "[Object]";
    }
  }
  return sanitizeMetadataText(String(value));
}

function classifyTagSensitivity(
  key: string,
  category: MetadataCategory
): { sensitivity: "high" | "medium" | "low"; reason?: string } {
  const normalized = key.toLowerCase();

  if (
    category === "GPS" ||
    HIGH_RISK_KEY_PATTERNS.some((pattern) => normalized.includes(pattern))
  ) {
    return {
      sensitivity: "high",
      reason:
        category === "GPS" || normalized.includes("gps")
          ? "Exposes precise geographic location"
          : "Exposes unique device or hardware identifier",
    };
  }

  if (
    category === "MakerNote" ||
    category === "JPEG Comment" ||
    MEDIUM_RISK_KEY_PATTERNS.some((pattern) => normalized.includes(pattern))
  ) {
    return {
      sensitivity: "medium",
      reason: "Reveals camera model, timestamp, author, or editing history",
    };
  }

  return { sensitivity: "low" };
}

function mapSegmentGroupToCategory(groupName: string): MetadataCategory {
  const lower = groupName.toLowerCase();
  if (lower === "gps") return "GPS";
  if (lower === "xmp") return "XMP";
  if (lower === "iptc") return "IPTC";
  if (lower === "makernote") return "MakerNote";
  if (
    lower === "ifd0" ||
    lower === "ifd1" ||
    lower === "exif" ||
    lower === "interop" ||
    lower === "tiff"
  ) {
    return "EXIF";
  }
  return "Other";
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  const end = Math.min(bytes.length, start + length);
  return ASCII_DECODER.decode(bytes.subarray(start, end));
}

function readCleanTextPreview(bytes: Uint8Array, maxChars = 140): string {
  return sanitizeMetadataText(ASCII_DECODER.decode(bytes), maxChars);
}

function describeJpegMarker(
  marker: number,
  payload: Uint8Array
): {
  name: string;
  classification: BinarySegmentInfo["classification"];
  description: string;
  preview?: string;
} {
  if (marker === 0xffd8) {
    return { name: "SOI", classification: "container", description: "Start of Image" };
  }
  if (marker === 0xffd9) {
    return { name: "EOI", classification: "container", description: "End of Image" };
  }
  if (marker === 0xffda) {
    return {
      name: "SOS",
      classification: "image-data",
      description: "Start of Scan + Compressed Pixel Stream",
    };
  }
  if (marker === 0xffdb) {
    return {
      name: "DQT",
      classification: "image-data",
      description: "Define Quantization Table",
    };
  }
  if (marker === 0xffc4) {
    return {
      name: "DHT",
      classification: "image-data",
      description: "Define Huffman Table",
    };
  }
  if (marker === 0xffdd) {
    return {
      name: "DRI",
      classification: "image-data",
      description: "Define Restart Interval",
    };
  }
  if (marker >= 0xffc0 && marker <= 0xffcf && marker !== 0xffc4 && marker !== 0xffc8 && marker !== 0xffcc) {
    return {
      name: `SOF${marker - 0xffc0}`,
      classification: "image-data",
      description: "Start of Frame (Dimensions & Sampling)",
    };
  }
  if (marker === 0xffe0) {
    return {
      name: "APP0",
      classification: "container",
      description: "JFIF Header (Aspect / Density)",
    };
  }
  if (marker === 0xffe1) {
    const sig6 = readAscii(payload, 0, 6);
    const sig29 = readAscii(payload, 0, 29);
    if (sig6.startsWith("Exif\0")) {
      return {
        name: "APP1 (EXIF)",
        classification: "metadata",
        description: "EXIF / TIFF / GPS Camera Metadata",
      };
    }
    if (sig29.includes("ns.adobe.com/xap")) {
      return {
        name: "APP1 (XMP)",
        classification: "metadata",
        description: "Adobe XMP XML Metadata Packet",
        preview: readCleanTextPreview(payload.subarray(29)),
      };
    }
    return {
      name: "APP1",
      classification: "metadata",
      description: "Application Metadata Segment (EXIF/XMP)",
    };
  }
  if (marker === 0xffe2) {
    const iccHeader = readAscii(payload, 0, 12);
    if (iccHeader.startsWith("ICC_PROFILE")) {
      return {
        name: "APP2 (ICC)",
        classification: "color-profile",
        description: "Embedded ICC Color Profile",
      };
    }
    return {
      name: "APP2",
      classification: "metadata",
      description: "Extended Application Segment (MPF/FlashPix)",
    };
  }
  if (marker === 0xffed) {
    return {
      name: "APP13 (IPTC)",
      classification: "metadata",
      description: "Photoshop IRB / IPTC Editorial Metadata",
    };
  }
  if (marker === 0xffee) {
    return {
      name: "APP14 (Adobe)",
      classification: "color-profile",
      description: "Adobe Color Transform Marker",
    };
  }
  if (marker === 0xfffe) {
    return {
      name: "COM",
      classification: "metadata",
      description: "JPEG Embedded Comment",
      preview: readCleanTextPreview(payload),
    };
  }
  if (marker >= 0xffe3 && marker <= 0xffef) {
    return {
      name: `APP${marker - 0xffe0}`,
      classification: "metadata",
      description: "Vendor Application Metadata Segment",
    };
  }
  return {
    name: `0x${marker.toString(16).toUpperCase()}`,
    classification: "container",
    description: "JPEG Structural Marker",
  };
}

function shouldStripJpegSegment(marker: number, payload: Uint8Array): boolean {
  if (JPEG_STRIP_MARKERS.has(marker)) {
    return true;
  }
  if (marker === 0xffe2) {
    const iccHeader = readAscii(payload, 0, 12);
    return !iccHeader.startsWith("ICC_PROFILE");
  }
  return false;
}

interface ParsedBinarySegments {
  segments: BinarySegmentInfo[];
  extraTags: MetadataTagEntry[];
  hasColorProfile: boolean;
}

function parseJpegBinary(buffer: ArrayBuffer): ParsedBinarySegments {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const segments: BinarySegmentInfo[] = [];
  const extraTags: MetadataTagEntry[] = [];
  let hasColorProfile = false;

  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { segments, extraTags, hasColorProfile };
  }

  segments.push({
    id: "seg-0-soi",
    markerOrChunk: "SOI",
    hexCode: "0xFFD8",
    offset: 0,
    length: 2,
    classification: "container",
    description: "Start of Image",
  });

  let offset = 2;
  let index = 1;

  while (offset < bytes.length) {
    // Advance through 0xFF padding bytes
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const markerStart = offset;
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;

    const markerCode = bytes[offset];
    if (markerCode === 0x00) {
      offset += 1;
      continue;
    }

    const marker = 0xff00 | markerCode;
    const hexCode = `0x${marker.toString(16).toUpperCase()}`;

    if (marker === 0xffd9) {
      segments.push({
        id: `seg-${index}-eoi`,
        markerOrChunk: "EOI",
        hexCode,
        offset: markerStart,
        length: 2,
        classification: "container",
        description: "End of Image",
      });
      break;
    }

    if (marker === 0xff01 || (marker >= 0xffd0 && marker <= 0xffd7) || marker === 0xffd8) {
      const info = describeJpegMarker(marker, new Uint8Array(0));
      segments.push({
        id: `seg-${index}-${info.name}`,
        markerOrChunk: info.name,
        hexCode,
        offset: markerStart,
        length: offset + 1 - markerStart,
        classification: info.classification,
        description: info.description,
      });
      offset += 1;
      index += 1;
      continue;
    }

    if (offset + 2 >= bytes.length) break;
    const segLen = view.getUint16(offset + 1, false);
    const totalMarkerHeaderEnd = Math.min(bytes.length, offset + 1 + segLen);

    if (marker === 0xffda) {
      // SOS header + entropy-coded scan until next real marker
      let scanPos = totalMarkerHeaderEnd;
      while (scanPos < bytes.length - 1) {
        if (bytes[scanPos] === 0xff) {
          const next = bytes[scanPos + 1];
          if (next !== 0x00 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) {
            break;
          }
          if (next === 0x00) {
            scanPos += 2;
            continue;
          }
        }
        scanPos += 1;
      }
      if (scanPos >= bytes.length - 1) {
        scanPos = bytes.length;
      }

      segments.push({
        id: `seg-${index}-sos`,
        markerOrChunk: "SOS",
        hexCode,
        offset: markerStart,
        length: scanPos - markerStart,
        classification: "image-data",
        description: "Start of Scan + Entropy-Coded Image Data",
      });
      offset = scanPos;
      index += 1;
      continue;
    }

    const payloadStart = offset + 3;
    const payloadEnd = Math.min(bytes.length, offset + 1 + segLen);
    const payload = bytes.subarray(payloadStart, payloadEnd);
    const info = describeJpegMarker(marker, payload);

    if (info.classification === "color-profile") {
      hasColorProfile = true;
    }

    const segmentTotalLen = payloadEnd - markerStart;
    segments.push({
      id: `seg-${index}-${info.name}`,
      markerOrChunk: info.name,
      hexCode,
      offset: markerStart,
      length: segmentTotalLen,
      classification: info.classification,
      description: info.description,
      preview: info.preview,
    });

    if (marker === 0xfffe && payload.length > 0) {
      const commentText = LATIN1_DECODER.decode(payload).replace(/\0/g, "").trim();
      if (commentText.length > 0) {
        extraTags.push({
          key: "JPEGComment (0xFFFE)",
          value: commentText,
          category: "JPEG Comment",
          sensitivity: "medium",
          reason: "Embedded text comment inside JPEG COM marker",
        });
      }
    }

    offset = payloadEnd;
    index += 1;
  }

  return { segments, extraTags, hasColorProfile };
}

function parsePngBinary(buffer: ArrayBuffer): ParsedBinarySegments {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const segments: BinarySegmentInfo[] = [];
  const extraTags: MetadataTagEntry[] = [];
  let hasColorProfile = false;

  if (bytes.length < 8) {
    return { segments, extraTags, hasColorProfile };
  }

  segments.push({
    id: "png-sig",
    markerOrChunk: "PNG SIG",
    hexCode: "89 50 4E 47",
    offset: 0,
    length: 8,
    classification: "container",
    description: "8-byte PNG File Signature",
  });

  let offset = 8;
  let index = 1;

  while (offset + 12 <= bytes.length) {
    const dataLength = view.getUint32(offset, false);
    const type = readAscii(bytes, offset + 4, 4);
    const totalLength = 12 + dataLength;

    if (offset + totalLength > bytes.length) {
      break;
    }

    const payload = bytes.subarray(offset + 8, offset + 8 + dataLength);
    let classification: BinarySegmentInfo["classification"] = "container";
    let description = `PNG ${type} chunk`;
    let preview: string | undefined;

    if (type === "IHDR" || type === "PLTE" || type === "IDAT") {
      classification = "image-data";
      description =
        type === "IHDR"
          ? "Image Header (Dimensions, Bit Depth, Color Type)"
          : type === "PLTE"
            ? "Indexed Color Palette"
            : "Compressed Pixel Data Stream";
    } else if (type === "IEND") {
      classification = "container";
      description = "Image Trailer (End of PNG)";
    } else if (type === "iCCP" || type === "sRGB" || type === "gAMA" || type === "cHRM") {
      classification = "color-profile";
      if (type === "iCCP") hasColorProfile = true;
      description = `Color / Gamma Calibration (${type})`;
    } else if (PNG_STRIP_CHUNKS.has(type)) {
      classification = "metadata";
      if (type === "eXIf") {
        description = "Embedded EXIF / TIFF Metadata Chunk";
      } else if (type === "tIME" && payload.length >= 7) {
        const year = new DataView(
          payload.buffer,
          payload.byteOffset,
          payload.byteLength
        ).getUint16(0, false);
        const month = String(payload[2]).padStart(2, "0");
        const day = String(payload[3]).padStart(2, "0");
        const hour = String(payload[4]).padStart(2, "0");
        const minute = String(payload[5]).padStart(2, "0");
        const second = String(payload[6]).padStart(2, "0");
        const timestamp = `${year}-${month}-${day} ${hour}:${minute}:${second} UTC`;
        description = "Last Modification Timestamp (tIME)";
        preview = timestamp;
        extraTags.push({
          key: "PNG:tIME",
          value: timestamp,
          category: "PNG Text/Time",
          sensitivity: "medium",
          reason: "Reveals exact file modification timestamp",
        });
      } else if (type === "tEXt") {
        const nulIndex = payload.indexOf(0);
        const keyword =
          nulIndex >= 0 ? LATIN1_DECODER.decode(payload.subarray(0, nulIndex)) : "tEXt";
        const text =
          nulIndex >= 0
            ? LATIN1_DECODER.decode(payload.subarray(nulIndex + 1))
            : readCleanTextPreview(payload);
        description = `PNG Uncompressed Text Chunk (${keyword})`;
        preview = text.slice(0, 140);
        extraTags.push({
          key: `PNG:tEXt:${keyword}`,
          value: text,
          category: keyword.toLowerCase().includes("xmp") ? "XMP" : "PNG Text/Time",
          sensitivity: "medium",
          reason: "Embedded textual metadata inside PNG tEXt chunk",
        });
      } else if (type === "iTXt") {
        const nulIndex = payload.indexOf(0);
        const keyword =
          nulIndex >= 0 ? ASCII_DECODER.decode(payload.subarray(0, nulIndex)) : "iTXt";
        const textPreview = readCleanTextPreview(
          nulIndex >= 0 ? payload.subarray(nulIndex + 1) : payload
        );
        description = `PNG International UTF-8 Text Chunk (${keyword})`;
        preview = textPreview;
        extraTags.push({
          key: `PNG:iTXt:${keyword}`,
          value: textPreview || `[${dataLength} bytes]`,
          category: keyword.toLowerCase().includes("xmp") ? "XMP" : "PNG Text/Time",
          sensitivity: "medium",
          reason: "Embedded UTF-8 metadata inside PNG iTXt chunk",
        });
      } else if (type === "zTXt") {
        const nulIndex = payload.indexOf(0);
        const keyword =
          nulIndex >= 0 ? LATIN1_DECODER.decode(payload.subarray(0, nulIndex)) : "zTXt";
        description = `PNG Compressed Text Chunk (${keyword})`;
        extraTags.push({
          key: `PNG:zTXt:${keyword}`,
          value: `[Compressed ${dataLength} bytes]`,
          category: "PNG Text/Time",
          sensitivity: "medium",
          reason: "Compressed textual metadata inside PNG zTXt chunk",
        });
      }
    }

    segments.push({
      id: `png-${index}-${type}`,
      markerOrChunk: type,
      hexCode: `0x${Array.from(bytes.subarray(offset + 4, offset + 8))
        .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
        .join("")}`,
      offset,
      length: totalLength,
      classification,
      description,
      preview,
    });

    offset += totalLength;
    index += 1;
    if (type === "IEND") break;
  }

  return { segments, extraTags, hasColorProfile };
}

function parseWebpBinary(buffer: ArrayBuffer): ParsedBinarySegments {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const segments: BinarySegmentInfo[] = [];
  const extraTags: MetadataTagEntry[] = [];
  let hasColorProfile = false;

  if (bytes.length < 12) {
    return { segments, extraTags, hasColorProfile };
  }

  segments.push({
    id: "webp-riff",
    markerOrChunk: "RIFF/WEBP",
    hexCode: "RIFF",
    offset: 0,
    length: 12,
    classification: "container",
    description: `RIFF Container Header (${view.getUint32(4, true)} bytes declared)`,
  });

  let offset = 12;
  let index = 1;

  while (offset + 8 <= bytes.length) {
    const fourCC = readAscii(bytes, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const paddedSize = chunkSize + (chunkSize % 2);
    const totalLength = Math.min(bytes.length - offset, 8 + paddedSize);

    const payload = bytes.subarray(
      offset + 8,
      Math.min(bytes.length, offset + 8 + chunkSize)
    );

    let classification: BinarySegmentInfo["classification"] = "image-data";
    let description = `WebP ${fourCC} Chunk`;
    let preview: string | undefined;

    if (fourCC === "VP8 " || fourCC === "VP8L") {
      classification = "image-data";
      description =
        fourCC === "VP8 " ? "Lossy VP8 Bitstream" : "Lossless VP8L Bitstream";
    } else if (fourCC === "VP8X") {
      classification = "container";
      description = "Extended WebP Feature Flags Header";
    } else if (fourCC === "ALPH" || fourCC === "ANIM" || fourCC === "ANMF") {
      classification = "image-data";
      description = `WebP ${fourCC.trim()} Image/Animation Data`;
    } else if (fourCC === "ICCP") {
      classification = "color-profile";
      hasColorProfile = true;
      description = "Embedded ICC Color Profile";
    } else if (WEBP_STRIP_CHUNKS.has(fourCC)) {
      classification = "metadata";
      if (fourCC === "EXIF") {
        description = "Embedded EXIF Metadata Chunk";
      } else {
        description = "Embedded XMP Metadata Chunk";
        preview = readCleanTextPreview(payload);
        extraTags.push({
          key: "WebP:XMP",
          value: preview || `[${chunkSize} bytes]`,
          category: "XMP",
          sensitivity: "medium",
          reason: "Embedded XMP XML packet inside WebP container",
        });
      }
    }

    segments.push({
      id: `webp-${index}-${fourCC.trim()}`,
      markerOrChunk: fourCC,
      hexCode: fourCC,
      offset,
      length: totalLength,
      classification,
      description,
      preview,
    });

    offset += 8 + paddedSize;
    index += 1;
  }

  return { segments, extraTags, hasColorProfile };
}

export async function auditImageMetadata(
  buffer: ArrayBuffer
): Promise<MetadataAuditResult> {
  const validation = validateImageMagicBytes(buffer);
  if (!validation.valid) {
    throw new Error(validation.error ?? "File gambar tidak valid.");
  }

  const format = validation.format;
  const mimeType = formatToMimeType(format);

  let binaryInfo: ParsedBinarySegments = {
    segments: [],
    extraTags: [],
    hasColorProfile: false,
  };

  if (format === "jpeg") {
    binaryInfo = parseJpegBinary(buffer);
  } else if (format === "png") {
    binaryInfo = parsePngBinary(buffer);
  } else if (format === "webp") {
    binaryInfo = parseWebpBinary(buffer);
  }

  const tags: MetadataTagEntry[] = [];
  const seenKeys = new Set<string>();

  let gps: GpsCoordinates | null = null;

  try {
    const gpsResult = await exifr.gps(buffer);
    if (
      gpsResult &&
      typeof gpsResult.latitude === "number" &&
      typeof gpsResult.longitude === "number" &&
      Number.isFinite(gpsResult.latitude) &&
      Number.isFinite(gpsResult.longitude)
    ) {
      gps = {
        latitude: gpsResult.latitude,
        longitude: gpsResult.longitude,
      };
    }
  } catch {
    // Ignore GPS parse errors on malformed or metadata-free files
  }

  try {
    const parsedRaw: unknown = await exifr.parse(buffer, {
      tiff: true,
      ifd1: true,
      exif: true,
      gps: true,
      interop: true,
      xmp: true,
      iptc: true,
      icc: false,
      jfif: false,
      ihdr: false,
      makerNote: true,
      userComment: true,
      translateKeys: true,
      translateValues: true,
      reviveValues: true,
      mergeOutput: false,
    });

    if (isPlainRecord(parsedRaw)) {
      for (const [groupKey, groupVal] of Object.entries(parsedRaw)) {
        if (!isPlainRecord(groupVal)) {
          const category = mapSegmentGroupToCategory(groupKey);
          const formatted = formatTagValue(groupVal);
          if (formatted) {
            const safeKey = sanitizeMetadataText(groupKey, 128);
            const { sensitivity, reason } = classifyTagSensitivity(safeKey, category);
            tags.push({
              key: safeKey,
              value: formatted,
              category,
              sensitivity,
              reason,
            });
            seenKeys.add(safeKey.toLowerCase());
          }
          continue;
        }

        const category = mapSegmentGroupToCategory(groupKey);

        for (const [tagKey, tagVal] of Object.entries(groupVal)) {
          if (
            groupKey === "gps" &&
            tagKey === "GPSAltitude" &&
            typeof tagVal === "number" &&
            Number.isFinite(tagVal) &&
            gps
          ) {
            gps.altitude = tagVal;
          }

          const formatted = formatTagValue(tagVal);
          if (!formatted) continue;

          const rawDisplayKey =
            groupKey === "ifd0" || groupKey === "exif" ? tagKey : `${groupKey}.${tagKey}`;
          const displayKey = sanitizeMetadataText(rawDisplayKey, 128);

          if (!displayKey || seenKeys.has(displayKey.toLowerCase())) continue;
          seenKeys.add(displayKey.toLowerCase());

          const { sensitivity, reason } = classifyTagSensitivity(tagKey, category);
          tags.push({
            key: displayKey,
            value: formatted,
            category,
            sensitivity,
            reason,
          });
        }
      }
    }
  } catch {
    // Gracefully handle images whose metadata segments are empty or non-standard
  }

  // Merge binary-extracted tags (JPEG COM, PNG tEXt/iTXt/zTXt/tIME, WebP XMP)
  for (const extra of binaryInfo.extraTags) {
    if (!seenKeys.has(extra.key.toLowerCase())) {
      seenKeys.add(extra.key.toLowerCase());
      tags.push(extra);
    }
  }

  // Ensure GPS coordinates extracted by exifr.gps appear in tags if not already listed
  if (gps) {
    if (!seenKeys.has("gps.latitude")) {
      tags.unshift({
        key: "GPS.Latitude",
        value: gps.latitude.toFixed(6),
        category: "GPS",
        sensitivity: "high",
        reason: "Exposes precise geographic latitude",
      });
    }
    if (!seenKeys.has("gps.longitude")) {
      tags.unshift({
        key: "GPS.Longitude",
        value: gps.longitude.toFixed(6),
        category: "GPS",
        sensitivity: "high",
        reason: "Exposes precise geographic longitude",
      });
    }
  }

  // Sort tags: High sensitivity first, then Medium, then Low
  const sensitivityRank: Record<MetadataTagEntry["sensitivity"], number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  tags.sort((a, b) => sensitivityRank[a.sensitivity] - sensitivityRank[b.sensitivity]);

  // Compute Privacy Risk Score
  const riskReasons: string[] = [];
  const hasGps = gps !== null;
  const hasSerial = tags.some((t) => {
    const k = t.key.toLowerCase();
    return (
      k.includes("serialnumber") ||
      k.includes("imageuniqueid") ||
      k.includes("ownername")
    );
  });

  const hasCameraOrDateOrSoftware = tags.some(
    (t) => t.sensitivity === "medium" || t.category === "EXIF" || t.category === "XMP" || t.category === "IPTC"
  );

  if (gps !== null) {
    riskReasons.push(
      `Koordinat lokasi GPS terdeteksi (${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)})`
    );
  }
  if (hasSerial) {
    riskReasons.push("Nomor seri kamera atau perangkat unik terdeteksi");
  }

  const hasDevice = tags.some((t) => {
    const k = t.key.toLowerCase();
    return k.includes("make") || k.includes("model");
  });
  const hasDate = tags.some((t) => {
    const k = t.key.toLowerCase();
    return k.includes("date") || k.includes("time");
  });
  const hasSoftware = tags.some((t) => {
    const k = t.key.toLowerCase();
    return k.includes("software") || k.includes("creatortool");
  });
  const metadataSegs = binaryInfo.segments.filter(
    (s) => s.classification === "metadata"
  );

  let riskLevel: PrivacyRiskLevel = "CLEAN";
  if (hasGps || hasSerial) {
    riskLevel = "HIGH";
  } else if (hasCameraOrDateOrSoftware || tags.length > 0) {
    riskLevel = "MEDIUM";
    if (hasDevice) riskReasons.push("Informasi merek atau model perangkat terdeteksi");
    if (hasDate) riskReasons.push("Tanggal & waktu pengambilan foto tersimpan");
    if (hasSoftware) riskReasons.push("Informasi aplikasi pengedit atau pembuat tersimpan");
    if (riskReasons.length === 0) {
      riskReasons.push(`${tags.length} tag metadata non-piksel ditemukan`);
    }
  } else if (metadataSegs.length > 0) {
    riskLevel = "MEDIUM";
    riskReasons.push(
      `${metadataSegs.length} segmen metadata tersembunyi ditemukan`
    );
  }

  const metadataBytesEstimate = metadataSegs.reduce(
    (sum, s) => sum + s.length,
    0
  );

  return {
    format,
    mimeType,
    fileSize: buffer.byteLength,
    riskLevel,
    riskReasons,
    riskSignals: {
      hasGps,
      hasSerial,
      hasDevice,
      hasDate,
      hasSoftware,
      hiddenSegmentCount: metadataSegs.length,
    },
    gps,
    tags,
    totalTags: tags.length,
    binarySegments: binaryInfo.segments,
    hasColorProfile: binaryInfo.hasColorProfile,
    metadataBytesEstimate,
  };
}

function concatUint8Arrays(chunks: Uint8Array[]): ArrayBuffer {
  const totalLength = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const output = new Uint8Array(totalLength);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return output.buffer;
}

function scrubJpegLossless(buffer: ArrayBuffer): {
  outputBuffer: ArrayBuffer;
  removedSegments: BinarySegmentInfo[];
  preservedSegments: BinarySegmentInfo[];
} {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const keptChunks: Uint8Array[] = [];
  const removedSegments: BinarySegmentInfo[] = [];
  const preservedSegments: BinarySegmentInfo[] = [];

  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error("Invalid JPEG signature (missing SOI 0xFFD8).");
  }

  keptChunks.push(bytes.subarray(0, 2));
  preservedSegments.push({
    id: "kept-soi",
    markerOrChunk: "SOI",
    hexCode: "0xFFD8",
    offset: 0,
    length: 2,
    classification: "container",
    description: "Start of Image",
  });

  let offset = 2;
  let index = 1;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const markerStart = offset;
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;

    const markerCode = bytes[offset];
    if (markerCode === 0x00) {
      offset += 1;
      continue;
    }

    const marker = 0xff00 | markerCode;
    const hexCode = `0x${marker.toString(16).toUpperCase()}`;

    if (marker === 0xffd9) {
      keptChunks.push(new Uint8Array([0xff, 0xd9]));
      preservedSegments.push({
        id: `kept-${index}-eoi`,
        markerOrChunk: "EOI",
        hexCode,
        offset: markerStart,
        length: 2,
        classification: "container",
        description: "End of Image",
      });
      break;
    }

    if (marker === 0xff01 || (marker >= 0xffd0 && marker <= 0xffd7) || marker === 0xffd8) {
      const slice = bytes.subarray(markerStart, offset + 1);
      const info = describeJpegMarker(marker, new Uint8Array(0));
      keptChunks.push(slice);
      preservedSegments.push({
        id: `kept-${index}-${info.name}`,
        markerOrChunk: info.name,
        hexCode,
        offset: markerStart,
        length: slice.byteLength,
        classification: info.classification,
        description: info.description,
      });
      offset += 1;
      index += 1;
      continue;
    }

    if (offset + 2 >= bytes.length) break;
    const segLen = view.getUint16(offset + 1, false);
    const headerEnd = Math.min(bytes.length, offset + 1 + segLen);

    if (marker === 0xffda) {
      let scanPos = headerEnd;
      while (scanPos < bytes.length - 1) {
        if (bytes[scanPos] === 0xff) {
          const next = bytes[scanPos + 1];
          if (next !== 0x00 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) {
            break;
          }
          if (next === 0x00) {
            scanPos += 2;
            continue;
          }
        }
        scanPos += 1;
      }
      if (scanPos >= bytes.length - 1) {
        scanPos = bytes.length;
      }

      const slice = bytes.subarray(markerStart, scanPos);
      keptChunks.push(slice);
      preservedSegments.push({
        id: `kept-${index}-sos`,
        markerOrChunk: "SOS",
        hexCode,
        offset: markerStart,
        length: slice.byteLength,
        classification: "image-data",
        description: "Start of Scan + Compressed Pixel Stream",
      });
      offset = scanPos;
      index += 1;
      continue;
    }

    const payloadStart = offset + 3;
    const payloadEnd = Math.min(bytes.length, offset + 1 + segLen);
    const payload = bytes.subarray(payloadStart, payloadEnd);
    const info = describeJpegMarker(marker, payload);
    const segmentSlice = bytes.subarray(markerStart, payloadEnd);

    if (shouldStripJpegSegment(marker, payload)) {
      removedSegments.push({
        id: `removed-${index}-${info.name}`,
        markerOrChunk: info.name,
        hexCode,
        offset: markerStart,
        length: segmentSlice.byteLength,
        classification: "metadata",
        description: info.description,
        preview: info.preview,
      });
    } else {
      keptChunks.push(segmentSlice);
      preservedSegments.push({
        id: `kept-${index}-${info.name}`,
        markerOrChunk: info.name,
        hexCode,
        offset: markerStart,
        length: segmentSlice.byteLength,
        classification: info.classification,
        description: info.description,
      });
    }

    offset = payloadEnd;
    index += 1;
  }

  return {
    outputBuffer: concatUint8Arrays(keptChunks),
    removedSegments,
    preservedSegments,
  };
}

function scrubPngLossless(buffer: ArrayBuffer): {
  outputBuffer: ArrayBuffer;
  removedSegments: BinarySegmentInfo[];
  preservedSegments: BinarySegmentInfo[];
} {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const keptChunks: Uint8Array[] = [];
  const removedSegments: BinarySegmentInfo[] = [];
  const preservedSegments: BinarySegmentInfo[] = [];

  if (bytes.length < 8) {
    throw new Error("Invalid PNG file (truncated signature).");
  }

  keptChunks.push(bytes.subarray(0, 8));
  preservedSegments.push({
    id: "kept-png-sig",
    markerOrChunk: "PNG SIG",
    hexCode: "89 50 4E 47",
    offset: 0,
    length: 8,
    classification: "container",
    description: "8-byte PNG File Signature",
  });

  let offset = 8;
  let index = 1;

  while (offset + 12 <= bytes.length) {
    const dataLength = view.getUint32(offset, false);
    const type = readAscii(bytes, offset + 4, 4);
    const totalLength = 12 + dataLength;

    if (offset + totalLength > bytes.length) {
      break;
    }

    const chunkSlice = bytes.subarray(offset, offset + totalLength);
    const hexCode = `0x${Array.from(bytes.subarray(offset + 4, offset + 8))
      .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
      .join("")}`;

    if (PNG_STRIP_CHUNKS.has(type)) {
      const payload = bytes.subarray(offset + 8, offset + 8 + dataLength);
      removedSegments.push({
        id: `removed-${index}-${type}`,
        markerOrChunk: type,
        hexCode,
        offset,
        length: totalLength,
        classification: "metadata",
        description: `Stripped PNG ${type} metadata chunk`,
        preview:
          type === "tEXt" || type === "iTXt"
            ? readCleanTextPreview(payload)
            : undefined,
      });
    } else {
      keptChunks.push(chunkSlice);
      preservedSegments.push({
        id: `kept-${index}-${type}`,
        markerOrChunk: type,
        hexCode,
        offset,
        length: totalLength,
        classification:
          type === "IHDR" || type === "PLTE" || type === "IDAT"
            ? "image-data"
            : type === "iCCP" || type === "sRGB" || type === "gAMA"
              ? "color-profile"
              : "container",
        description: `Preserved PNG ${type} chunk`,
      });
    }

    offset += totalLength;
    index += 1;
    if (type === "IEND") break;
  }

  return {
    outputBuffer: concatUint8Arrays(keptChunks),
    removedSegments,
    preservedSegments,
  };
}

function scrubWebpLossless(buffer: ArrayBuffer): {
  outputBuffer: ArrayBuffer;
  removedSegments: BinarySegmentInfo[];
  preservedSegments: BinarySegmentInfo[];
} {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const keptChunks: Uint8Array[] = [];
  const removedSegments: BinarySegmentInfo[] = [];
  const preservedSegments: BinarySegmentInfo[] = [];

  if (bytes.length < 12) {
    throw new Error("Invalid WebP RIFF header.");
  }

  const headerCopy = new Uint8Array(bytes.subarray(0, 12));
  keptChunks.push(headerCopy);
  preservedSegments.push({
    id: "kept-webp-riff",
    markerOrChunk: "RIFF/WEBP",
    hexCode: "RIFF",
    offset: 0,
    length: 12,
    classification: "container",
    description: "RIFF/WEBP Container Header (size updated)",
  });

  let vp8xChunkIndex: number | null = null;
  let strippedAnyMetadata = false;
  let offset = 12;
  let index = 1;

  while (offset + 8 <= bytes.length) {
    const fourCC = readAscii(bytes, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const paddedSize = chunkSize + (chunkSize % 2);
    const totalLength = Math.min(bytes.length - offset, 8 + paddedSize);
    const chunkSlice = bytes.subarray(offset, offset + totalLength);

    if (WEBP_STRIP_CHUNKS.has(fourCC)) {
      strippedAnyMetadata = true;
      removedSegments.push({
        id: `removed-${index}-${fourCC.trim()}`,
        markerOrChunk: fourCC,
        hexCode: fourCC,
        offset,
        length: totalLength,
        classification: "metadata",
        description:
          fourCC === "EXIF"
            ? "Embedded WebP EXIF Chunk"
            : "Embedded WebP XMP Metadata Chunk",
        preview:
          fourCC === "XMP "
            ? readCleanTextPreview(bytes.subarray(offset + 8, offset + totalLength))
            : undefined,
      });
    } else {
      const cloned = new Uint8Array(chunkSlice);
      if (fourCC === "VP8X") {
        vp8xChunkIndex = keptChunks.length;
      }
      keptChunks.push(cloned);
      preservedSegments.push({
        id: `kept-${index}-${fourCC.trim()}`,
        markerOrChunk: fourCC,
        hexCode: fourCC,
        offset,
        length: totalLength,
        classification:
          fourCC === "ICCP"
            ? "color-profile"
            : fourCC === "VP8X"
              ? "container"
              : "image-data",
        description: `Preserved WebP ${fourCC.trim()} chunk`,
      });
    }

    offset += 8 + paddedSize;
    index += 1;
  }

  // Clear EXIF (0x08) and XMP (0x04) bits in VP8X flags if metadata chunks were stripped
  if (strippedAnyMetadata && vp8xChunkIndex !== null) {
    const vp8xChunk = keptChunks[vp8xChunkIndex];
    if (vp8xChunk.length >= 12) {
      vp8xChunk[8] = vp8xChunk[8] & ~(0x08 | 0x04);
    }
  }

  const outputBuffer = concatUint8Arrays(keptChunks);
  const outView = new DataView(outputBuffer);
  outView.setUint32(4, outputBuffer.byteLength - 8, true);

  return {
    outputBuffer,
    removedSegments,
    preservedSegments,
  };
}

async function scrubViaCanvas(
  buffer: ArrayBuffer,
  mimeType: string
): Promise<{
  outputBuffer: ArrayBuffer;
  outputMimeType: string;
  outputExtension: string;
}> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("Canvas re-encoding is only available in the browser.");
  }

  const blob = new Blob([buffer], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to decode image in browser canvas."));
      el.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to acquire 2D canvas context.");
    }

    ctx.drawImage(img, 0, 0);

    const targetMime =
      mimeType === "image/jpeg" || mimeType === "image/webp" || mimeType === "image/png"
        ? mimeType
        : "image/png";

    const exportedBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (!result) {
            reject(new Error("Canvas export returned an empty blob."));
            return;
          }
          resolve(result);
        },
        targetMime,
        targetMime === "image/png" ? undefined : 0.95
      );
    });

    const outputBuffer = await exportedBlob.arrayBuffer();
    const outputExtension =
      targetMime === "image/jpeg" ? "jpg" : targetMime === "image/webp" ? "webp" : "png";

    return {
      outputBuffer,
      outputMimeType: targetMime,
      outputExtension,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function scrubImageMetadata(
  buffer: ArrayBuffer,
  mode: ScrubMode = "lossless"
): Promise<ScrubResult> {
  const validation = validateImageMagicBytes(buffer);
  if (!validation.valid) {
    throw new Error(validation.error ?? "File gambar tidak valid.");
  }

  const format = validation.format;
  const originalAudit = await auditImageMetadata(buffer);

  let effectiveMode: ScrubMode = mode;
  let fallbackReason: string | undefined;

  if (mode === "lossless" && format === "other") {
    effectiveMode = "canvas";
    fallbackReason =
      "Format bukan JPEG/PNG/WebP; otomatis dialihkan ke mode Canvas.";
  }

  let outputBuffer: ArrayBuffer;
  let outputMimeType = formatToMimeType(format);
  let outputExtension = formatToExtension(format);
  let removedSegments: BinarySegmentInfo[] = [];
  let preservedSegments: BinarySegmentInfo[] = [];

  if (effectiveMode === "lossless") {
    if (format === "jpeg") {
      const res = scrubJpegLossless(buffer);
      outputBuffer = res.outputBuffer;
      removedSegments = res.removedSegments;
      preservedSegments = res.preservedSegments;
    } else if (format === "png") {
      const res = scrubPngLossless(buffer);
      outputBuffer = res.outputBuffer;
      removedSegments = res.removedSegments;
      preservedSegments = res.preservedSegments;
    } else {
      const res = scrubWebpLossless(buffer);
      outputBuffer = res.outputBuffer;
      removedSegments = res.removedSegments;
      preservedSegments = res.preservedSegments;
    }
  } else {
    const canvasRes = await scrubViaCanvas(buffer, outputMimeType);
    outputBuffer = canvasRes.outputBuffer;
    outputMimeType = canvasRes.outputMimeType;
    outputExtension = canvasRes.outputExtension;

    removedSegments = originalAudit.binarySegments
      .filter(
        (s) => s.classification === "metadata" || s.classification === "color-profile"
      )
      .map((s) => ({
        ...s,
        description: `${s.description} (Stripped via Canvas Re-encode)`,
      }));

    if (removedSegments.length === 0 && originalAudit.totalTags > 0) {
      removedSegments.push({
        id: "canvas-strip-all",
        markerOrChunk: "CANVAS",
        hexCode: "RE-ENCODE",
        offset: 0,
        length: Math.max(0, buffer.byteLength - outputBuffer.byteLength),
        classification: "metadata",
        description: "Full pixel re-encode stripped all embedded metadata & profiles",
      });
    }
  }

  const auditAfter = await auditImageMetadata(outputBuffer);
  if (effectiveMode === "canvas") {
    preservedSegments = auditAfter.binarySegments;
  }
  const remainingSensitiveSegments = auditAfter.binarySegments.filter(
    (s) => s.classification === "metadata"
  ).length;

  const originalSize = buffer.byteLength;
  const scrubbedSize = outputBuffer.byteLength;
  const bytesRemoved = Math.max(0, originalSize - scrubbedSize);
  const percentReduced =
    originalSize > 0 ? Number(((bytesRemoved / originalSize) * 100).toFixed(2)) : 0;

  return {
    modeUsed: effectiveMode,
    fallbackReason,
    outputBuffer,
    outputMimeType,
    outputExtension,
    originalSize,
    scrubbedSize,
    bytesRemoved,
    percentReduced,
    removedSegments,
    preservedSegments,
    verification: {
      verifiedClean: auditAfter.totalTags === 0 && remainingSensitiveSegments === 0,
      remainingTags: auditAfter.totalTags,
      remainingSensitiveSegments,
      auditAfter,
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}
