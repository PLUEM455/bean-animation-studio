---
name: claude-code-autonomy
description: Use when setting up or auditing a project's Claude Code configuration so sessions can run with less supervision - CLAUDE.md cleanup, auto mode, deny rules, sandbox, verification hooks, CI, risk-based PR review, orchestrating parallel sessions. ใช้เมื่อต้องการตั้งค่า Claude Code ให้ทำงานเองได้มากขึ้นอย่างปลอดภัย
---

# Claude Code: จาก "in the loop" สู่ "out of the loop"

ที่มา: "Rethinking Claude Code Best Practices" โดย Lydia Hallie, Anthropic (https://youtu.be/vlfCjWuv4es)
เนื้อหานี้เรียบเรียงจากสรุปของ Gemini ยังไม่ได้เทียบกับคลิปทีละจุด ตัวเลขและชื่อคำสั่งควรตรวจซ้ำก่อนอ้างอิง

เป้าหมาย: จากคนคุมทีละ 1-2 session ไปเป็นคนจัดการหลาย session ที่รันขนานกันได้นาน

## 1. เฟรมเวิร์ก: ย้ายหน้าที่ของคน

| คนเคยทำ | ยกให้ |
|---|---|
| คอยชี้ทาง (steering) | Model |
| อนุมัติทุก tool call | Auto mode |
| สั่งห้าม | Deny rules + Sandbox / Cloud session |
| เช็กว่าเสร็จจริง | Tests, Hooks, CI |
| เปิดทุก session | Orchestrator session |

## 2. CLAUDE.md

- **เก็บ:** สิ่งที่อ่านจากโค้ดไม่ได้ เช่น `src/legacy still serves our mobile apps`
- **ลบ:** สิ่งที่อ่านจากโค้ดได้ (`We're on Node 18.`) และคำเร่งเร้าแบบเก่า (`Think hard`, `Keep going until it's done`, `IMPORTANT: ...`) เพราะทำให้โมเดลใช้ tool เกินจำเป็นและผลแย่ลง
- คลิปแนะนำ `/doctor prompt-audit` เพื่อหาส่วนที่ไม่จำเป็นแล้ว

## 3. Auto mode

ใช้แทนการกดอนุมัติทีละคำสั่ง (ไม่ใช้ dangerously skip permissions) ถ้าคำสั่งที่ปลอดภัยถูกบล็อก ให้บอกสิ่งที่เชื่อถือได้เป็นภาษาอังกฤษธรรมดา:

```json
{
  "autoMode": {
    "environment": ["$defaults", "Source control: github.com/acme and all repos under it",
                    "Trusted cloud buckets: s3://acme-staging",
                    "Trusted internal domains: *.internal.acme.com"],
    "allow": ["$defaults", "Deploying to staging is allowed"],
    "hard_deny": ["$defaults", "Never send code to third-party APIs"]
  }
}
```

> **ตำแหน่งไฟล์:** ใส่ `autoMode` ใน `~/.claude/settings.json` (หรือ managed settings / `--settings`)
> Claude Code **ไม่อ่านค่านี้จาก `.claude/settings.json` ของโปรเจกต์** และ cloud session ของ Anthropic ไม่อ่านจากไฟล์ของผู้ใช้
> (จุดนี้แก้จากสรุปต้นฉบับ โดยอิงเอกสารการตั้งค่าของ Claude Code)

## 4. ความปลอดภัย

### กฎตัดสินใจ: "Can I take it back?"
- **ย้อนได้** (แก้โค้ด เทสต์ เอกสาร สิ่งที่ git กู้ได้) → ให้โมเดลจัดการ
- **ย้อนไม่ได้** (ลบถาวร เปิดเผย secret ส่งข้อมูลออกนอกระบบ) → ทำเป็นกฎ

คลิปอ้างการศึกษาว่าคนจับคำสั่งอันตรายได้ 14% ส่วน auto mode บล็อกได้ 89% แปลว่ายังหลุดราว 1 ใน 10 จึงยังต้องมี deny rules ซึ่งถูกตรวจก่อน classifier

```json
{
  "permissions": {
    "deny": ["Bash(git reset --hard *)", "Read(./.env)", "Read(~/.ssh/**)"]
  },
  "sandbox": { "enabled": true }
}
```

- **Sandbox** (หรือ `/sandbox`) กันสคริปต์และ dependencies เช่น `npm test` ที่แอบอ่าน `.env` แล้วส่งออก ครอบคลุมเฉพาะคำสั่ง shell และ child process **ไม่ครอบคลุม** การอ่านเขียนไฟล์ของ Claude, MCP server และ hooks
- **ข้อยกเว้นสำคัญ:** cloud session ของ Anthropic (Claude Code on the web, scheduled task, Cowork) **ไม่มี command sandbox** กฎ `sandbox.filesystem` และ `sandbox.network` **ไม่ถูกบังคับใช้** ที่นั่น ให้ใช้ deny rules และจำกัด network access ของ environment แทน (จุดนี้เพิ่มจากเอกสารการตั้งค่าของ Claude Code ไม่ได้มาจากคลิป)
- **Cloud session** เป็นเครื่องใหม่ที่มีแค่โค้ด รันต่อได้แม้ปิดเครื่องตัวเอง เก็บ API key เป็น network secret แต่สิ่งที่ push หรือส่งผ่าน connector ออกไปแล้วเรียกคืนไม่ได้ จึงยังต้องมี auto mode และ commit deny rules ไว้ใน repo

## 5. การตรวจว่าเสร็จจริง

### Prompt ที่มีเกณฑ์ผ่าน/ไม่ผ่าน
```
Move auth over to the new API.
It's done when the auth tests pass and nobody gets logged out.
Split it into tasks, each with its own test.
Show me the test output.
```

### Hooks (รันแน่นอน ไม่ขึ้นกับความจำของโมเดล)
| Event | ใช้รัน |
|---|---|
| `PostToolUse` | linter หลังแก้ไฟล์ |
| `TaskCompleted` | เทสต์ของส่วนที่แก้ |
| `Stop` | เทสต์ทั้งชุดก่อนจบ |

**กฎ exit code:** ล้มเหลวต้องออกด้วย `exit 2` ถ้าออกด้วย `exit 1` จะไม่บล็อก งานจะถูกนับว่าเสร็จ

ตัวอย่าง `.claude/hooks/test-on-stop.sh` (กันวนไม่รู้จบด้วย `stop_hook_active`):
```bash
#!/bin/bash
[ "$(jq -r .stop_hook_active)" = "true" ] && exit 0
npm test >&2 || exit 2
```
```json
{ "hooks": { "Stop": [ { "hooks": [
  { "type": "command", "command": "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/test-on-stop.sh\"" }
] } ] } }
```

### CI และ PR review ตามความเสี่ยง
- เปิด CI autofix และให้ Claude session ใหม่ (context สะอาด) รีวิวก่อนถึงคน
- งานเล็ก (typo, lint, docs) → checks ผ่านก็ merge ได้
- งานทั่วไป → คนรีวิว 1 คน
- งานเสี่ยงสูง → คนรีวิวมากกว่า 1 คน

## 6. สเกลด้วย orchestrator
ใช้ session หลักตัวเดียว (เช่น Claude Code Projects, beta) แตกงานและตรวจรับ แล้วให้ thread ย่อยเขียนโค้ด คลิปแนะนำ Fable เป็นตัวหลัก และ Opus 5.5 เป็นตัวลงมือ

## ขั้นตอนเมื่อเรียกใช้ skill นี้
1. อ่าน `CLAUDE.md`, `.claude/settings.json` และ hooks ที่มีอยู่
2. ระบุว่า CLAUDE.md บรรทัดไหนควรลบหรือเก็บ พร้อมเหตุผล
3. เสนอ `permissions.deny` และ `sandbox` สำหรับโปรเจกต์ และแยก `autoMode` ไปไว้ที่ระดับผู้ใช้
4. ออกแบบ hooks ที่ออกด้วย `exit 2` เมื่อล้มเหลว โดยใช้คำสั่งเทสต์จริงของโปรเจกต์
5. เสนอ cloud session, CI autofix และการรีวิวตามความเสี่ยง
6. **ให้ผู้ใช้ยืนยันก่อนเขียนทับไฟล์ตั้งค่า**

## ตัวอย่างการใช้งาน
```
/claude-code-autonomy ตรวจโปรเจกต์นี้ แล้วบอกว่า CLAUDE.md บรรทัดไหนควรลบ
```
```
/claude-code-autonomy ร่าง deny rules กับ Stop hook ที่รันเทสต์ให้หน่อย ยังไม่ต้องเขียนไฟล์
```
```
/claude-code-autonomy จัดระดับความเสี่ยงของ PR นี้ว่าต้องใช้คนรีวิวกี่คน
```
