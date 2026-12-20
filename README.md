# หนังเข้าโรง 3 โรง

https://amgaamo.github.io/movies-bangkok/

- `index.html` หน้าเว็บ
- `series.html` โหมดซีรีส์ ดึงข้อมูลสดจาก TVmaze รายการที่ติดตามเก็บใน browser ของผู้ใช้
- `films.json` รายชื่อหนัง อัปเดตทุกวันพฤหัสบดี
- `posters.mjs` หาโปสเตอร์ที่ขาดจาก TMDB รันเองบน GitHub Actions ทุกครั้งที่ `films.json` เปลี่ยน ใช้ secret `TMDB_KEY`
- `info.mjs` เขียน `info.json` (เรื่องย่อ ผู้กำกับ ผลงานเด่นจาก TMDB และรางวัลจาก Wikidata) รันต่อจาก `posters.mjs` อ่านซ้ำทุก 3 สัปดาห์
- `popular.mjs` เขียน `popular.json` (ซีรีส์ดังที่ยังไม่จบ จาก TMDB และ TVmaze) รันบน GitHub Actions ทุกวันพฤหัสบดี
- `check.mjs` ตรวจ `films.json` ก่อน commit (`node check.mjs`)

## films.json

`checked`: วันที่อ่านเว็บแต่ละโรงสำเร็จล่าสุด. `films`: หนัง 1 เรื่องต่อ 1 บรรทัด

| key | ความหมาย |
|---|---|
| `t` | ชื่ออังกฤษ ถ้าไม่มีใช้ชื่อไทย ห้ามเปลี่ยนชื่อเรื่องเดิม เพราะ "อยากดู / ดูแล้ว" จำตามชื่อนี้ |
| `th` | ชื่อไทย (ถ้ามี) |
| `year` | ปีที่หนังออกฉายครั้งแรก (ถ้ารู้) ใช้จับคู่กับ TMDB |
| `img` | ลิงก์โปสเตอร์จากเว็บ Major หรือ House ถ้าไม่มี `posters.mjs` จะเติมจาก TMDB ให้เอง |
| `min` | ความยาว นาที (ถ้ารู้) |
| `major`, `house` | `day` วันที่เว็บโรงแสดง, `url` หน้าหนัง |
| `doc` | `days` ทุกวันที่ฉาย, `full` วันที่เต็ม, `url` หน้าหนัง |
