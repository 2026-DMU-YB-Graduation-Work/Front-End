const DEFAULT_MAX_BUFFER_BYTES = 4 * 1024 * 1024;

function findMarker(bytes, first, second, start = 0, end = bytes.length) {
  for (let index = start; index < end - 1; index += 1) {
    if (bytes[index] === first && bytes[index + 1] === second) return index;
  }
  return -1;
}

export function createJpegAccumulator(onFrame, maximumBytes = DEFAULT_MAX_BUFFER_BYTES) {
  if (!Number.isInteger(maximumBytes) || maximumBytes < 2) {
    throw new RangeError('maximumBytes는 2 이상의 정수여야 합니다.');
  }
  let bytes = new Uint8Array(Math.min(64 * 1024, maximumBytes));
  let length = 0;

  const compact = (from) => {
    if (from <= 0) return;
    bytes.copyWithin(0, from, length);
    length -= from;
  };

  const ensureCapacity = (required) => {
    if (required > maximumBytes) throw new Error('영상 프레임 버퍼 한도를 초과했습니다.');
    if (required <= bytes.length) return;
    let capacity = bytes.length;
    while (capacity < required) capacity = Math.min(maximumBytes, capacity * 2);
    const expanded = new Uint8Array(capacity);
    expanded.set(bytes.subarray(0, length));
    bytes = expanded;
  };

  return {
    feed(chunk) {
      if (!(chunk instanceof Uint8Array) || chunk.length === 0) return;
      ensureCapacity(length + chunk.length);
      bytes.set(chunk, length);
      length += chunk.length;

      let scan = 0;
      while (scan < length) {
        const start = findMarker(bytes, 0xff, 0xd8, scan, length);
        if (start < 0) {
          const preserveMarkerPrefix = length > 0 && bytes[length - 1] === 0xff;
          bytes[0] = preserveMarkerPrefix ? 0xff : 0;
          length = preserveMarkerPrefix ? 1 : 0;
          return;
        }
        const end = findMarker(bytes, 0xff, 0xd9, start + 2, length);
        if (end < 0) {
          compact(start);
          return;
        }
        onFrame(bytes.slice(start, end + 2));
        scan = end + 2;
      }
      length = 0;
    },
  };
}
