import { world, system } from "@minecraft/server";
import { config } from "./config.js";
import { classifyBlock, toolMatches, findCluster } from "./logic.js";

// รันคำสั่ง setblock ผ่าน dimension (รองรับทั้งชื่อเมธอดใหม่และเก่า)
function runCmd(dimension, command) {
  if (typeof dimension.runCommand === "function") return dimension.runCommand(command);
  return dimension.runCommandAsync(command);
}

// ทำลายบล็อกด้วยคำสั่ง setblock ... destroy เพื่อให้ดรอปไอเทมตามปกติ
function destroyBlock(dimension, pos) {
  runCmd(dimension, `setblock ${pos.x} ${pos.y} ${pos.z} air destroy`);
}

// ดูดไอเทมที่ดรอปรอบๆ บริเวณที่ขุดเข้ากระเป๋าผู้เล่น
function pickUpDrops(player, dimension, positions) {
  if (positions.length === 0) return;
  const xs = positions.map((p) => p.x);
  const ys = positions.map((p) => p.y);
  const zs = positions.map((p) => p.z);
  const center = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
    z: (Math.min(...zs) + Math.max(...zs)) / 2,
  };
  const radius = Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
    Math.max(...zs) - Math.min(...zs)
  ) + 2;

  system.runTimeout(() => {
    const items = dimension.getEntities({
      type: "minecraft:item",
      location: center,
      maxDistance: radius,
    });
    const inventory = player.getComponent("minecraft:inventory");
    if (!inventory) return;
    for (const item of items) {
      const stack = item.getComponent("minecraft:item")?.itemStack;
      if (!stack) continue;
      const leftover = inventory.container.addItem(stack);
      item.remove();
      if (leftover) dimension.spawnItem(leftover, player.location); // กระเป๋าเต็ม วางไว้ที่ตัวผู้เล่น
    }
  }, 2);
}

world.afterEvents.playerBreakBlock.subscribe((ev) => {
  if (!config.enabled) return;

  const { player, brokenBlockPermutation, block } = ev;
  const brokenType = brokenBlockPermutation?.type?.id;
  const kind = classifyBlock(brokenType);
  if (!kind) return;

  // เงื่อนไข: ต้องกดย่อ และต้องถือเครื่องมือที่ตรงกับบล็อก
  if (config.requireSneak && !player.isSneaking) return;
  const heldType = ev.itemStackBeforeBreak?.typeId;
  if (config.requireMatchingTool && !toolMatches(kind, heldType)) return;

  const dimension = player.dimension;
  const isTree = kind === "log" || kind === "leaves";
  if (isTree && !config.tree.enabled) return;
  if (kind === "ore" && !config.ore.enabled) return;

  const getType = (x, y, z) => {
    try {
      return dimension.getBlock({ x, y, z })?.typeId ?? null;
    } catch {
      return null;
    }
  };

  // จำนวนที่ขุดได้ทั้งหมดรวมบล็อกที่ผู้เล่นขุดเองด้วย ต้องไม่เกิน maxBlocks
  const cluster = findCluster({
    start: { x: block.location.x, y: block.location.y, z: block.location.z },
    startType: brokenType,
    getType,
    kind: isTree ? "tree" : "ore",
    includeLeaves: config.tree.includeLeaves,
    maxBlocks: Math.max(0, config.maxBlocks - 1),
  });

  if (cluster.length === 0) return;

  system.run(() => {
    for (const pos of cluster) destroyBlock(dimension, pos);
    if (config.autoPickup) pickUpDrops(player, dimension, cluster);
    if (config.showMessage) {
      player.sendMessage(`ขุดแล้ว ${cluster.length + 1} บล็อก`);
    }
  });
});
