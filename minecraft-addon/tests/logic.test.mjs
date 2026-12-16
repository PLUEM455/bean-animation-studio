// รันด้วย: node --experimental-default-type=module --test minecraft-addon/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyBlock, toolMatches, findCluster } from "../scripts/logic.js";

// สร้างโลกจำลองจากรายการ "x,y,z" -> typeId
function makeWorld(blocks) {
  const map = new Map(Object.entries(blocks));
  return (x, y, z) => map.get(`${x},${y},${z}`) ?? "minecraft:air";
}

test("classifyBlock แยกประเภทบล็อกถูก", () => {
  assert.equal(classifyBlock("minecraft:oak_log"), "log");
  assert.equal(classifyBlock("minecraft:crimson_stem"), "log");
  assert.equal(classifyBlock("minecraft:oak_leaves"), "leaves");
  assert.equal(classifyBlock("minecraft:iron_ore"), "ore");
  assert.equal(classifyBlock("minecraft:deepslate_diamond_ore"), "ore");
  assert.equal(classifyBlock("minecraft:ancient_debris"), "ore");
  assert.equal(classifyBlock("minecraft:stone"), null);
  assert.equal(classifyBlock(undefined), null);
});

test("toolMatches ต้องเป็นเครื่องมือที่ตรงกับบล็อก", () => {
  assert.equal(toolMatches("log", "minecraft:iron_axe"), true);
  assert.equal(toolMatches("log", "minecraft:iron_pickaxe"), false);
  assert.equal(toolMatches("ore", "minecraft:diamond_pickaxe"), true);
  assert.equal(toolMatches("ore", "minecraft:diamond_axe"), false);
  assert.equal(toolMatches("ore", undefined), false);
});

test("ตัดต้นไม้: ได้เฉพาะท่อนไม้ ใบไม้ไม่ถูกตัดเมื่อ includeLeaves=false", () => {
  const getType = makeWorld({
    "0,0,0": "minecraft:oak_log", // จุดที่ขุด (ถูกขุดไปแล้ว ณ ตอนเรียก)
    "0,1,0": "minecraft:oak_log",
    "0,2,0": "minecraft:oak_log",
    "0,3,0": "minecraft:oak_leaves",
    "1,3,0": "minecraft:oak_leaves",
  });
  const out = findCluster({
    start: { x: 0, y: 0, z: 0 },
    startType: "minecraft:oak_log",
    getType,
    kind: "tree",
    includeLeaves: false,
  });
  assert.equal(out.length, 2);
  assert.ok(out.every((p) => getType(p.x, p.y, p.z) === "minecraft:oak_log"));
});

test("ตัดต้นไม้: includeLeaves=true ตัดใบไม้ที่ต่อกับท่อนไม้ด้วย", () => {
  const getType = makeWorld({
    "0,1,0": "minecraft:oak_log",
    "0,2,0": "minecraft:oak_log",
    "0,3,0": "minecraft:oak_leaves",
    "1,3,0": "minecraft:oak_leaves",
  });
  const out = findCluster({
    start: { x: 0, y: 0, z: 0 },
    startType: "minecraft:oak_log",
    getType,
    kind: "tree",
    includeLeaves: true,
  });
  assert.equal(out.length, 4);
});

test("ตัดต้นไม้ไม่ข้ามไปต้นอื่นที่ไม่ได้ต่อกัน", () => {
  const getType = makeWorld({
    "0,1,0": "minecraft:oak_log",
    "10,1,0": "minecraft:oak_log", // ต้นข้างๆ ห่างไกล
  });
  const out = findCluster({
    start: { x: 0, y: 0, z: 0 },
    startType: "minecraft:oak_log",
    getType,
    kind: "tree",
  });
  assert.deepEqual(out, [{ x: 0, y: 1, z: 0 }]);
});

test("ขุดแร่: ได้แร่ชนิดเดียวกันที่ติดกัน ไม่ปนแร่ชนิดอื่น", () => {
  const getType = makeWorld({
    "0,1,0": "minecraft:iron_ore",
    "1,1,0": "minecraft:iron_ore",
    "0,2,0": "minecraft:coal_ore",
  });
  const out = findCluster({
    start: { x: 0, y: 0, z: 0 },
    startType: "minecraft:iron_ore",
    getType,
    kind: "ore",
  });
  assert.equal(out.length, 2);
  assert.ok(out.every((p) => getType(p.x, p.y, p.z) === "minecraft:iron_ore"));
});

test("จำกัดจำนวนบล็อกไม่เกิน maxBlocks", () => {
  const blocks = {};
  for (let i = 1; i <= 300; i++) blocks[`0,${i},0`] = "minecraft:oak_log";
  const out = findCluster({
    start: { x: 0, y: 0, z: 0 },
    startType: "minecraft:oak_log",
    getType: makeWorld(blocks),
    kind: "tree",
    maxBlocks: 100,
  });
  assert.equal(out.length, 100);
});

test("จุดเริ่มไม่ใช่ประเภทที่ตรงกับโหมด จะไม่คืนอะไรเลย", () => {
  const getType = makeWorld({ "0,1,0": "minecraft:oak_log" });
  assert.deepEqual(
    findCluster({ start: { x: 0, y: 0, z: 0 }, startType: "minecraft:stone", getType, kind: "ore" }),
    []
  );
});
