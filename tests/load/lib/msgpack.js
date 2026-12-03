// A minimal MessagePack codec for k6 (ADR-0007 wire format). The contracts' @msgpack/msgpack can't load in k6: its
// runtime has no async generators and no TextEncoder. This covers what the realtime protocol uses (maps, arrays,
// strings, numbers, booleans, null) and is checked against the real codec in msgpack.spec.js.

function utf8Encode(text, out) {
  for (const char of text) {
    const code = char.codePointAt(0);
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  }
}

function utf8Decode(bytes, start, end) {
  let text = '';
  for (let i = start; i < end;) {
    const first = bytes[i++];
    let code = first;
    if (first >= 0xf0) code = ((first & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6);
    else if (first >= 0xe0) code = ((first & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6);
    else if (first >= 0xc0) code = (first & 0x1f) << 6;
    if (first >= 0xc0) code |= bytes[i++] & 0x3f;
    text += String.fromCodePoint(code);
  }
  return text;
}

/** Pushes a type byte followed by `value` as a big-endian unsigned integer of `bytes` bytes. */
const pushUint = (out, type, value, bytes) => {
  out.push(type);
  for (let shift = (bytes - 1) * 8; shift >= 0; shift -= 8) out.push(Math.floor(value / 2 ** shift) & 0xff);
};

function encodeValue(value, out) {
  if (value === null || value === undefined) out.push(0xc0);
  else if (value === true) out.push(0xc3);
  else if (value === false) out.push(0xc2);
  else if (typeof value === 'number') {
    if (Number.isInteger(value) && value >= 0 && value <= 0xffffffff) {
      if (value < 0x80) out.push(value);
      else if (value < 0x100) out.push(0xcc, value);
      else if (value < 0x10000) pushUint(out, 0xcd, value, 2);
      else pushUint(out, 0xce, value, 4);
    } else if (Number.isInteger(value) && value < 0 && value >= -0x80000000) {
      if (value >= -32) out.push(value & 0xff);
      else pushUint(out, 0xd2, value >>> 0, 4);
    } else {
      const view = new DataView(new ArrayBuffer(8));
      view.setFloat64(0, value);
      out.push(0xcb, ...new Uint8Array(view.buffer));
    }
  } else if (typeof value === 'string') {
    const bytes = [];
    utf8Encode(value, bytes);
    if (bytes.length < 32) out.push(0xa0 | bytes.length);
    else if (bytes.length < 0x100) out.push(0xd9, bytes.length);
    else if (bytes.length < 0x10000) pushUint(out, 0xda, bytes.length, 2);
    else pushUint(out, 0xdb, bytes.length, 4);
    for (const byte of bytes) out.push(byte);
  } else if (Array.isArray(value)) {
    if (value.length < 16) out.push(0x90 | value.length);
    else pushUint(out, 0xdd, value.length, 4);
    value.forEach((item) => encodeValue(item, out));
  } else if (typeof value === 'object') {
    const entries = Object.entries(value).filter(([, item]) => item !== undefined);
    if (entries.length < 16) out.push(0x80 | entries.length);
    else pushUint(out, 0xdf, entries.length, 4);
    for (const [key, item] of entries) {
      encodeValue(key, out);
      encodeValue(item, out);
    }
  } else throw new Error(`Cannot encode ${typeof value}`);
}

/** Encodes a client command to the ArrayBuffer `WebSocket.send` expects. */
export function encodeCommand(command) {
  const out = [];
  encodeValue(command, out);
  return new Uint8Array(out).buffer;
}

function decodeValue(view, bytes, state) {
  const type = bytes[state.at++];
  const read = (length) => {
    const start = state.at;
    state.at += length;
    return start;
  };
  const uint = (length) => {
    let value = 0;
    for (let i = 0; i < length; i++) value = value * 256 + bytes[state.at++];
    return value;
  };
  const string = (length) => utf8Decode(bytes, read(length), state.at);
  const array = (length) => Array.from({ length }, () => decodeValue(view, bytes, state));
  const map = (length) => {
    const result = {};
    for (let i = 0; i < length; i++) result[decodeValue(view, bytes, state)] = decodeValue(view, bytes, state);
    return result;
  };

  if (type < 0x80) return type;
  if (type < 0x90) return map(type & 0x0f);
  if (type < 0xa0) return array(type & 0x0f);
  if (type < 0xc0) return string(type & 0x1f);
  if (type >= 0xe0) return type - 0x100;
  switch (type) {
    case 0xc0:
      return null;
    case 0xc2:
      return false;
    case 0xc3:
      return true;
    case 0xca:
      return view.getFloat32(read(4));
    case 0xcb:
      return view.getFloat64(read(8));
    case 0xcc:
      return uint(1);
    case 0xcd:
      return uint(2);
    case 0xce:
      return uint(4);
    case 0xcf:
      return uint(8);
    case 0xd0:
      return view.getInt8(read(1));
    case 0xd1:
      return view.getInt16(read(2));
    case 0xd2:
      return view.getInt32(read(4));
    case 0xd3:
      return Number(view.getBigInt64(read(8)));
    case 0xd9:
      return string(uint(1));
    case 0xda:
      return string(uint(2));
    case 0xdb:
      return string(uint(4));
    case 0xdc:
      return array(uint(2));
    case 0xdd:
      return array(uint(4));
    case 0xde:
      return map(uint(2));
    case 0xdf:
      return map(uint(4));
    default:
      throw new Error(`Unsupported MessagePack type 0x${type.toString(16)}`);
  }
}

/** Decodes a server event; returns null for a frame that isn't valid MessagePack. */
export function decodeEvent(data) {
  try {
    const bytes = new Uint8Array(data);
    const state = { at: 0 };
    const value = decodeValue(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), bytes, state);
    return state.at === bytes.length ? value : null;
  } catch {
    return null;
  }
}
