/* Runs in the admin's browser before any upload.
   Photos: redrawn at a sensible size, which also drops every hidden detail the camera saved, including the GPS position.
   Videos (MP4/MOV): the picture and sound are untouched; the boxes that hold location and other details are blanked.
   If a file cannot be cleaned it is refused, so location data never slips through unnoticed. */
const HOPE_MAX_PHOTO_SIDE = 1600;
const HOPE_PHOTO_QUALITY = 0.82;
const HOPE_VIDEO_DETAIL_BOXES = ["udta", "meta", "uuid"];

async function hopePrepareUpload(file) {
  if (["image/jpeg", "image/png", "image/webp"].includes(file.type)) return hopeCleanPhoto(file);
  if (["video/mp4", "video/quicktime"].includes(file.type)) return hopeCleanVideo(file);
  return file; // GIF and WebM: cameras and phones do not save a location in these.
}

async function hopeCleanPhoto(file) {
  if (file.type === "image/webp" && await hopeIsAnimatedWebp(file)) {
    throw new Error("Animated WebP pictures cannot be cleaned of hidden details. Please use a GIF or a short video instead: " + file.name);
  }
  let picture;
  try {
    picture = await hopeOpenPhoto(file);
  } catch {
    throw new Error("This photo could not be opened, so its location data could not be removed and it was not uploaded: " + file.name);
  }
  const width = picture.naturalWidth || picture.width;
  const height = picture.naturalHeight || picture.height;
  const scale = Math.min(1, HOPE_MAX_PHOTO_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  if (picture.close) picture.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, file.type, HOPE_PHOTO_QUALITY));
  if (!blob) throw new Error("This photo could not be prepared for upload: " + file.name);
  // Some browsers cannot write WebP and return PNG instead, so the type comes from the result.
  return new File([blob], file.name, { type: blob.type, lastModified: Date.now() });
}

async function hopeOpenPhoto(file) {
  if (window.createImageBitmap) {
    // "from-image" keeps phone photos the right way up once the rotation note is gone.
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* try the older way below */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function hopeIsAnimatedWebp(file) {
  const head = new Uint8Array(await file.slice(0, 21).arrayBuffer());
  return hopeBoxName(head, 12) === "VP8X" && (head[20] & 2) !== 0;
}

function hopeBoxName(bytes, offset) {
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

function hopeReadBoxHeader(bytes, offset, available) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let length = view.getUint32(offset);
  let headerLength = 8;
  if (length === 1) { length = Number(view.getBigUint64(offset + 8)); headerLength = 16; }
  if (length === 0) length = available; // "until the end of the file"
  return { name: hopeBoxName(bytes, offset + 4), length, headerLength };
}

/* A "free" box of the same size is skipped by every player, and nothing else in the file has to move. */
function hopeBlankBox(bytes, offset, box) {
  bytes.set([0x66, 0x72, 0x65, 0x65], offset + 4);
  bytes.fill(0, offset + box.headerLength, offset + box.length);
}

function hopeBlankDetails(bytes, start, end) {
  let offset = start;
  while (offset + 8 <= end) {
    const box = hopeReadBoxHeader(bytes, offset, end - offset);
    if (box.length < box.headerLength || offset + box.length > end) throw new Error("unreadable");
    if (HOPE_VIDEO_DETAIL_BOXES.includes(box.name)) hopeBlankBox(bytes, offset, box);
    else if (box.name === "trak") hopeBlankDetails(bytes, offset + box.headerLength, offset + box.length);
    offset += box.length;
  }
}

async function hopeCleanVideo(file) {
  const parts = [];
  let offset = 0;
  try {
    while (offset + 8 <= file.size) {
      const head = new Uint8Array(await file.slice(offset, offset + 16).arrayBuffer());
      const box = hopeReadBoxHeader(head, 0, file.size - offset);
      if (box.length < box.headerLength || offset + box.length > file.size) throw new Error("unreadable");
      const slice = file.slice(offset, offset + box.length);
      if (box.name === "moov" || HOPE_VIDEO_DETAIL_BOXES.includes(box.name)) {
        const bytes = new Uint8Array(await slice.arrayBuffer());
        if (box.name === "moov") hopeBlankDetails(bytes, box.headerLength, box.length);
        else hopeBlankBox(bytes, 0, box);
        parts.push(bytes);
      } else {
        parts.push(slice);
      }
      offset += box.length;
    }
    if (!parts.length) throw new Error("unreadable");
  } catch {
    throw new Error("This video could not be read, so its location data could not be removed and it was not uploaded: " + file.name);
  }
  if (offset < file.size) parts.push(file.slice(offset));
  return new File(parts, file.name, { type: file.type, lastModified: Date.now() });
}
