# Bean Easy Mining (Bedrock Add-on)

ขุดต้นไม้และกองแร่ทีเดียวด้วยการกดย่อ (Sneak) ค้างไว้

## ฟีเจอร์
- **ตัดต้นไม้ทั้งต้น**: ตัดท่อนไม้ด้วยขวานที่ตรงชนิด ท่อนไม้ที่ต่อกันจะหายทั้งหมด
- **ใบไม้แยกได้**: ตั้ง `tree.includeLeaves` เป็น `false` ใบไม้จะคงอยู่ ถ้าเป็น `true` จะตัดใบไม้ไปด้วย
- **ขุดแร่ทั้งกอง**: ขุดแร่ด้วยเครื่องมือ pickaxe แร่ชนิดเดียวกันที่ติดกันจะหายทั้งกอง
- **ต้องกดย่อ**: ทำงานเฉพาะตอนกด Sneak ค้างไว้ (ตั้งได้ที่ `requireSneak`)
- **ต้องใช้เครื่องมือที่ตรง**: ไม้ต้องใช้ขวาน แร่ต้องใช้ pickaxe (ตั้งได้ที่ `requireMatchingTool`)
- **จำกัดจำนวน**: ไม่เกิน 100 บล็อกต่อการขุดหนึ่งครั้ง (ตั้งได้ที่ `maxBlocks`)
- **เก็บไอเทมอัตโนมัติ**: ไอเทมที่ดรอปเข้ากระเป๋าให้เลย (ตั้งได้ที่ `autoPickup`)

ทุกการตั้งค่าอยู่ที่ `scripts/config.js`

## โครงสร้าง
```
minecraft-addon/
  manifest.json        ข้อมูล pack (ชื่อ, UUID, เวอร์ชันของ @minecraft/server)
  scripts/config.js    ค่าที่ปรับได้
  scripts/logic.js     ตรรกะหาบล็อกที่ต่อกัน (ไม่แตะ API เกม)
  scripts/main.js      ผูกเหตุการณ์ขุดบล็อกเข้ากับตรรกะ
  tests/               เทสต์ของ logic.js
  dist/                ไฟล์ .mcpack ที่พร้อมลงเกม
```

## ทดสอบตรรกะ (ไม่ต้องเปิดเกม)
```
node --experimental-default-type=module --test minecraft-addon/tests/logic.test.mjs
```

## สร้างไฟล์ติดตั้ง
```
cd minecraft-addon && zip -r ../dist/BeanEasyMining.mcpack manifest.json scripts
```
แล้วดับเบิลคลิกไฟล์ `.mcpack` เพื่อลงในเกม Bedrock (ต้องเปิด Experiments/Beta APIs ถ้า pack ของเกมยังต้องการ)
