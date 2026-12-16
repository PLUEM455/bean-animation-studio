// ตรรกะล้วนๆ ไม่แตะ API ของเกม เพื่อให้ทดสอบด้วย node ได้
// ใช้งาน: getType(x, y, z) ต้องคืน typeId ของบล็อก (เช่น "minecraft:oak_log") หรือ null ถ้าอยู่นอกโลก

const NEIGHBORS = [];
for (let dx = -1; dx <= 1; dx++)
  for (let dy = -1; dy <= 1; dy++)
    for (let dz = -1; dz <= 1; dz++)
      if (dx || dy || dz) NEIGHBORS.push([dx, dy, dz]);

// บอกว่าบล็อกนี้เป็นกลุ่มไหน: "log" | "leaves" | "ore" | null
export function classifyBlock(typeId) {
  if (!typeId) return null;
  if (/_(log|stem|wood|hyphae)$/.test(typeId)) return "log";
  if (/_leaves$/.test(typeId)) return "leaves";
  if (/_ore$/.test(typeId) || typeId === "minecraft:ancient_debris") return "ore";
  return null;
}

// เครื่องมือที่ใช้ขุดกลุ่มนี้ได้ (ตรวจจาก id ของไอเทมที่ถืออยู่)
export function toolMatches(kind, itemTypeId) {
  if (!itemTypeId) return false;
  if (kind === "log" || kind === "leaves") return /_axe$/.test(itemTypeId);
  if (kind === "ore") return /_pickaxe$/.test(itemTypeId);
  return false;
}

// หากลุ่มบล็อกที่ต่อกันกับจุดเริ่ม แล้วคืนพิกัดทั้งหมดที่ควรขุด (รวมจุดเริ่มด้วย)
// options:
//   start: {x, y, z}          จุดที่ผู้เล่นขุดจริง (ยังไม่ถูกนับเป็นส่วนของผลลัพธ์จนกว่าจะเริ่มเดินวน)
//   getType(x, y, z)          คืน typeId ของบล็อก
//   kind                      "tree" | "ore"
//   includeLeaves             ใช้เฉพาะ tree: true = ต่อใบไม้ด้วย
//   maxBlocks                 จำนวนสูงสุดรวม
// คืนค่า: array ของ {x, y, z} ไม่รวมจุดเริ่ม
export function findCluster({ start, startType, getType, kind, includeLeaves = false, maxBlocks = 100 }) {
  // startType ส่งมาจากภายนอก เพราะตอนเรียกใช้ บล็อกจุดเริ่มถูกขุดไปแล้ว (กลายเป็นอากาศ)
  const startKind = classifyBlock(startType);
  if (!startType) return [];

  // กำหนดว่าบล็อกไหนต่อกันได้
  const joinable = (typeId) => {
    if (!typeId) return false;
    const k = classifyBlock(typeId);
    if (kind === "tree") {
      if (k === "log") return true;
      return includeLeaves && k === "leaves";
    }
    if (kind === "ore") return typeId === startType; // แร่: ต้องเป็นชนิดเดียวกันเท่านั้น
    return false;
  };

  if (kind === "tree" && startKind !== "log") return [];
  if (kind === "ore" && startKind !== "ore") return [];

  const key = (x, y, z) => `${x},${y},${z}`;
  const startKey = key(start.x, start.y, start.z);
  const seen = new Set([startKey]);
  const queue = [start];
  const result = [];

  while (queue.length > 0 && result.length < maxBlocks) {
    const cur = queue.shift();
    for (const [dx, dy, dz] of NEIGHBORS) {
      if (result.length >= maxBlocks) break;
      const nx = cur.x + dx, ny = cur.y + dy, nz = cur.z + dz;
      const k = key(nx, ny, nz);
      if (seen.has(k)) continue;
      seen.add(k);
      const typeId = getType(nx, ny, nz);
      if (!joinable(typeId)) continue;
      const pos = { x: nx, y: ny, z: nz };
      result.push(pos);
      queue.push(pos);
    }
  }
  return result;
}
