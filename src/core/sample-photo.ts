const ASCII_ENCODER = new TextEncoder();

interface TiffEntrySpec {
  tag: number;
  type: 1 | 2 | 3 | 4 | 5 | 7;
  count: number;
  data: Uint8Array;
}

function encodeAsciiNull(text: string): Uint8Array {
  const raw = ASCII_ENCODER.encode(text);
  const out = new Uint8Array(raw.length + 1);
  out.set(raw, 0);
  out[raw.length] = 0;
  return out;
}

function encodeRationals(pairs: ReadonlyArray<readonly [number, number]>): Uint8Array {
  const out = new Uint8Array(pairs.length * 8);
  const view = new DataView(out.buffer);
  pairs.forEach(([num, den], i) => {
    view.setUint32(i * 8, num >>> 0, true);
    view.setUint32(i * 8 + 4, den >>> 0, true);
  });
  return out;
}

function encodeLong(value: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value >>> 0, true);
  return out;
}

interface BuiltIfd {
  entries: TiffEntrySpec[];
  offset: number;
  size: number;
}

function computeIfdSize(entryCount: number): number {
  return 2 + entryCount * 12 + 4;
}

/**
 * Builds a spec-compliant JPEG APP1 (0xFFE1) EXIF segment containing
 * camera fingerprint, serial number, user comment, and GPS coordinates.
 */
export function buildSampleExifApp1Segment(): Uint8Array {
  const makeData = encodeAsciiNull("Apple");
  const modelData = encodeAsciiNull("iPhone 15 Pro Max");
  const softwareData = encodeAsciiNull("17.4.1 (Adobe Lightroom Mobile)");
  const dateTimeData = encodeAsciiNull("2026:08:14 17:42:19");
  const artistData = encodeAsciiNull("Alex Pratama");

  const dateOriginalData = encodeAsciiNull("2026:08:14 17:42:19");
  const dateDigitizedData = encodeAsciiNull("2026:08:14 17:42:19");
  const userCommentPrefix = ASCII_ENCODER.encode("ASCII\0\0\0");
  const userCommentBody = ASCII_ENCODER.encode(
    "Captured from rooftop terrace - private home office survey"
  );
  const userCommentData = new Uint8Array(
    userCommentPrefix.length + userCommentBody.length
  );
  userCommentData.set(userCommentPrefix, 0);
  userCommentData.set(userCommentBody, userCommentPrefix.length);

  const serialData = encodeAsciiNull("F2L9847X9K2P");
  const lensModelData = encodeAsciiNull(
    "iPhone 15 Pro Max back triple camera 6.765mm f/1.78"
  );

  const gpsVersionData = new Uint8Array([2, 3, 0, 0]);
  const gpsLatRefData = encodeAsciiNull("S");
  const gpsLatData = encodeRationals([
    [6, 1],
    [10, 1],
    [3141, 100],
  ]);
  const gpsLonRefData = encodeAsciiNull("E");
  const gpsLonData = encodeRationals([
    [106, 1],
    [49, 1],
    [3775, 100],
  ]);
  const gpsAltRefData = new Uint8Array([0]);
  const gpsAltData = encodeRationals([[185, 10]]);

  // TIFF Header (8 bytes) precedes IFD0
  const ifd0Offset = 8;
  const ifd0EntryCount = 7; // Make, Model, Software, DateTime, Artist, ExifIFD, GPSIFD
  const exifIfdOffset = ifd0Offset + computeIfdSize(ifd0EntryCount);
  const exifEntryCount = 5; // DateTimeOriginal, DateTimeDigitized, UserComment, BodySerialNumber, LensModel
  const gpsIfdOffset = exifIfdOffset + computeIfdSize(exifEntryCount);
  const gpsEntryCount = 7; // VersionID, LatRef, Lat, LonRef, Lon, AltRef, Alt
  const dataAreaStart = gpsIfdOffset + computeIfdSize(gpsEntryCount);

  const ifd0: BuiltIfd = {
    offset: ifd0Offset,
    size: computeIfdSize(ifd0EntryCount),
    entries: [
      { tag: 0x010f, type: 2, count: makeData.length, data: makeData },
      { tag: 0x0110, type: 2, count: modelData.length, data: modelData },
      { tag: 0x0131, type: 2, count: softwareData.length, data: softwareData },
      { tag: 0x0132, type: 2, count: dateTimeData.length, data: dateTimeData },
      { tag: 0x013b, type: 2, count: artistData.length, data: artistData },
      { tag: 0x8769, type: 4, count: 1, data: encodeLong(exifIfdOffset) },
      { tag: 0x8825, type: 4, count: 1, data: encodeLong(gpsIfdOffset) },
    ],
  };

  const exifIfd: BuiltIfd = {
    offset: exifIfdOffset,
    size: computeIfdSize(exifEntryCount),
    entries: [
      {
        tag: 0x9003,
        type: 2,
        count: dateOriginalData.length,
        data: dateOriginalData,
      },
      {
        tag: 0x9004,
        type: 2,
        count: dateDigitizedData.length,
        data: dateDigitizedData,
      },
      {
        tag: 0x9286,
        type: 7,
        count: userCommentData.length,
        data: userCommentData,
      },
      { tag: 0xa431, type: 2, count: serialData.length, data: serialData },
      { tag: 0xa434, type: 2, count: lensModelData.length, data: lensModelData },
    ],
  };

  const gpsIfd: BuiltIfd = {
    offset: gpsIfdOffset,
    size: computeIfdSize(gpsEntryCount),
    entries: [
      { tag: 0x0000, type: 1, count: 4, data: gpsVersionData },
      { tag: 0x0001, type: 2, count: gpsLatRefData.length, data: gpsLatRefData },
      { tag: 0x0002, type: 5, count: 3, data: gpsLatData },
      { tag: 0x0003, type: 2, count: gpsLonRefData.length, data: gpsLonRefData },
      { tag: 0x0004, type: 5, count: 3, data: gpsLonData },
      { tag: 0x0005, type: 1, count: 1, data: gpsAltRefData },
      { tag: 0x0006, type: 5, count: 1, data: gpsAltData },
    ],
  };

  // Calculate total overflow data area size
  const allIfds = [ifd0, exifIfd, gpsIfd];
  let dataCursor = dataAreaStart;
  for (const ifd of allIfds) {
    for (const entry of ifd.entries) {
      if (entry.data.length > 4) {
        dataCursor += entry.data.length + (entry.data.length % 2);
      }
    }
  }

  const tiffBytes = new Uint8Array(dataCursor);
  const tiffView = new DataView(tiffBytes.buffer);

  // Little-Endian TIFF Header: "II" + 42 + offset to IFD0 (8)
  tiffBytes[0] = 0x49;
  tiffBytes[1] = 0x49;
  tiffView.setUint16(2, 42, true);
  tiffView.setUint32(4, ifd0Offset, true);

  let writeDataOffset = dataAreaStart;

  for (const ifd of allIfds) {
    const sorted = [...ifd.entries].sort((a, b) => a.tag - b.tag);
    tiffView.setUint16(ifd.offset, sorted.length, true);

    sorted.forEach((entry, idx) => {
      const entryPos = ifd.offset + 2 + idx * 12;
      tiffView.setUint16(entryPos, entry.tag, true);
      tiffView.setUint16(entryPos + 2, entry.type, true);
      tiffView.setUint32(entryPos + 4, entry.count, true);

      if (entry.data.length <= 4) {
        tiffBytes.set(entry.data, entryPos + 8);
      } else {
        tiffView.setUint32(entryPos + 8, writeDataOffset, true);
        tiffBytes.set(entry.data, writeDataOffset);
        writeDataOffset += entry.data.length + (entry.data.length % 2);
      }
    });

    // Next IFD offset = 0
    tiffView.setUint32(ifd.offset + 2 + sorted.length * 12, 0, true);
  }

  // Wrap TIFF bytes inside JPEG APP1 marker: 0xFF 0xE1 + length(2B BE) + "Exif\0\0" + tiffBytes
  const exifHeader = ASCII_ENCODER.encode("Exif\0\0");
  const segmentLength = 2 + exifHeader.length + tiffBytes.length;
  const app1Segment = new Uint8Array(2 + segmentLength);
  const app1View = new DataView(app1Segment.buffer);

  app1Segment[0] = 0xff;
  app1Segment[1] = 0xe1;
  app1View.setUint16(2, segmentLength, false);
  app1Segment.set(exifHeader, 4);
  app1Segment.set(tiffBytes, 4 + exifHeader.length);

  return app1Segment;
}

export function buildSampleCommentSegment(): Uint8Array {
  const commentBytes = ASCII_ENCODER.encode(
    "Confidential: Client site survey #42 | DeviceToken=MW-99182-JKT"
  );
  const segmentLength = 2 + commentBytes.length;
  const comSegment = new Uint8Array(2 + segmentLength);
  const view = new DataView(comSegment.buffer);

  comSegment[0] = 0xff;
  comSegment[1] = 0xfe;
  view.setUint16(2, segmentLength, false);
  comSegment.set(commentBytes, 4);
  return comSegment;
}

export function injectMetadataIntoJpeg(
  jpegBuffer: ArrayBuffer,
  segmentsToInject: Uint8Array[]
): ArrayBuffer {
  const src = new Uint8Array(jpegBuffer);
  if (src.length < 2 || src[0] !== 0xff || src[1] !== 0xd8) {
    throw new Error("Base image is not a valid JPEG.");
  }

  const extraTotal = segmentsToInject.reduce((sum, s) => sum + s.length, 0);
  const out = new Uint8Array(src.length + extraTotal);

  // Copy SOI (0xFF 0xD8)
  out.set(src.subarray(0, 2), 0);

  let cursor = 2;
  for (const seg of segmentsToInject) {
    out.set(seg, cursor);
    cursor += seg.length;
  }

  // Copy rest of JPEG stream
  out.set(src.subarray(2), cursor);
  return out.buffer;
}

function renderSampleCanvasJpeg(): Promise<ArrayBuffer> {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 854;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create 2D canvas context for sample photo.");
  }

  // Architectural dusk skyline scene (100% client-side procedural render)
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, "#090d16");
  sky.addColorStop(0.55, "#17253d");
  sky.addColorStop(1, "#c26d4a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 560);

  // Subtle sun glow
  const glow = ctx.createRadialGradient(880, 420, 12, 880, 420, 290);
  glow.addColorStop(0, "rgba(255, 209, 138, 0.78)");
  glow.addColorStop(0.4, "rgba(235, 118, 72, 0.25)");
  glow.addColorStop(1, "rgba(235, 118, 72, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(550, 120, 680, 460);

  // Horizon water reflection
  const water = ctx.createLinearGradient(0, 560, 0, 854);
  water.addColorStop(0, "#1c2638");
  water.addColorStop(1, "#070a10");
  ctx.fillStyle = water;
  ctx.fillRect(0, 560, 1280, 294);

  // Silhouette skyline towers
  const buildings: ReadonlyArray<readonly [number, number, number]> = [
    [60, 390, 95],
    [170, 320, 82],
    [270, 415, 110],
    [400, 260, 92],
    [515, 345, 76],
    [615, 185, 64], // Central landmark spire
    [705, 310, 104],
    [830, 370, 88],
    [945, 290, 98],
    [1065, 355, 115],
  ];

  for (const [x, y, w] of buildings) {
    ctx.fillStyle = "#0b101b";
    ctx.fillRect(x, y, w, 560 - y);

    // Subtle window lights
    ctx.fillStyle = "rgba(255, 214, 145, 0.32)";
    for (let wy = y + 18; wy < 545; wy += 22) {
      for (let wx = x + 10; wx < x + w - 14; wx += 16) {
        if ((wx * 7 + wy * 13) % 5 === 0) {
          ctx.fillRect(wx, wy, 7, 10);
        }
      }
    }

    // Water reflection shimmer
    ctx.fillStyle = "rgba(11, 16, 27, 0.55)";
    ctx.fillRect(x, 562, w, (560 - y) * 0.55);
  }

  // Landmark spire tip
  ctx.fillStyle = "#0b101b";
  ctx.beginPath();
  ctx.moveTo(647, 115);
  ctx.lineTo(632, 185);
  ctx.lineTo(662, 185);
  ctx.closePath();
  ctx.fill();

  // Warm reflection streaks on water
  ctx.fillStyle = "rgba(255, 188, 110, 0.16)";
  for (let i = 0; i < 18; i += 1) {
    const ry = 576 + i * 14;
    const rw = 160 - i * 6;
    ctx.fillRect(880 - rw / 2, ry, rw, 3);
  }

  // Subtle technical sample frame watermark
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(28, 28, 1224, 798);

  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.font = "600 18px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("METAWIPE // SYNTHETIC SAMPLE PHOTO", 48, 64);

  ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
  ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    "INJECTED BINARY SEGMENTS: APP1 (EXIF + GPS + SERIAL) & COM (0xFFFE)",
    48,
    90
  );

  return new Promise<ArrayBuffer>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Canvas failed to generate sample JPEG blob."));
          return;
        }
        blob.arrayBuffer().then(resolve, reject);
      },
      "image/jpeg",
      0.92
    );
  });
}

export async function generateSampleGpsPhoto(): Promise<File> {
  const baseJpeg = await renderSampleCanvasJpeg();
  const app1 = buildSampleExifApp1Segment();
  const com = buildSampleCommentSegment();
  const injectedBuffer = injectMetadataIntoJpeg(baseJpeg, [app1, com]);
  return new File([injectedBuffer], "sample_rooftop_survey_gps.jpg", {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}
