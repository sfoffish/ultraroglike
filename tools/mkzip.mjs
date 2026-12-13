// 生成规范 zip：正斜杠路径、不打包根目录条目、保留目录结构
// 用法：node tools/mkzip.mjs <源目录> <输出.zip>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const srcDir = path.resolve(process.argv[2] || 'dist');
const outFile = path.resolve(process.argv[3] || 'out.zip');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = (crc ^ buf[i]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function walk(dir, prefix, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, e.name);
    const name = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) {
      out.push({ name: name + '/', dir: true });
      walk(full, name, out);
    } else {
      out.push({ name, full });
    }
  }
  return out;
}

const entries = walk(srcDir, '');
const chunks = [];
const central = [];
let offset = 0;

function dosTime(d) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

for (const entry of entries) {
  const nameBuf = Buffer.from(entry.name, 'utf8');
  let data = Buffer.alloc(0);
  let method = 0;
  let compressed = data;
  let mtime = new Date();
  if (!entry.dir) {
    data = fs.readFileSync(entry.full);
    mtime = fs.statSync(entry.full).mtime;
    compressed = zlib.deflateRawSync(data, { level: 9 });
    method = 8;
    if (compressed.length >= data.length) { compressed = data; method = 0; }
  }
  const crc = entry.dir ? 0 : crc32(data);
  const { time, date } = dosTime(mtime);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 文件名
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(time, 10);
  local.writeUInt16LE(date, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);
  chunks.push(local, nameBuf, compressed);

  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0x0800, 8);
  cd.writeUInt16LE(method, 10);
  cd.writeUInt16LE(time, 12);
  cd.writeUInt16LE(date, 14);
  cd.writeUInt32LE(crc, 16);
  cd.writeUInt32LE(compressed.length, 20);
  cd.writeUInt32LE(data.length, 24);
  cd.writeUInt16LE(nameBuf.length, 28);
  cd.writeUInt32LE(entry.dir ? 0x10 : 0, 38);
  cd.writeUInt32LE(offset, 42);
  central.push(cd, nameBuf);

  offset += local.length + nameBuf.length + compressed.length;
}

const centralBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(entries.length, 8);
end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(centralBuf.length, 12);
end.writeUInt32LE(offset, 16);

fs.writeFileSync(outFile, Buffer.concat([...chunks, centralBuf, end]));
const mb = (fs.statSync(outFile).size / 1024 / 1024).toFixed(2);
console.log(`zip: ${path.basename(outFile)} — ${entries.length} entries, ${mb} MB`);
