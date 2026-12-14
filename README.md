# RC DESIGN STUDIO

**Reinforced Concrete Column Analysis & Design Worksheet Based on ACI 318-19**

เว็บแอปพลิเคชันวิเคราะห์และออกแบบเสาคอนกรีตเสริมเหล็กตามมาตรฐาน **ACI 318-19** แบบ **Frontend-only Static Web Application** — คำนวณทุกสมการด้วย TypeScript/JavaScript ภายในเบราว์เซอร์โดยตรง ไม่ต้องใช้ Backend Server, ไม่ต้องใช้ Gemini API และไม่ต้องผูก Google Cloud Billing

## คุณสมบัติหลัก (Core Capabilities)

- **Engineering Calculation Worksheet**: รูปแบบตารางคำนวณอ้างอิง ShortCol พร้อมแสดงผลหน้าตัด SVG (แกน `Y–Z`), กราฟ P–M และ Demand/Capacity Table พร้อมกัน
- **ACI 318-19 Calculation Engine (Client-side 100%)**:
  - Slenderness Analysis (`k` ด้วยวิธี Jackson–Moreland เชิงตัวเลข, `klu/r`, Stability Index `Q`)
  - Frame Classification (Auto by `Q`, Non-sway, Sway) และ Moment Magnification (`δns`, `δs`, `Cm`)
  - P–M Interaction Diagram (Bar-by-Bar Strain Compatibility, ตัวคูณลดกำลัง `φ` ตาม Table 21.2.2)
  - 3D Biaxial Bending Interaction Contour & Bresler Cross-check
  - Crack Control Check (§24.3.2), Section Optimization และ Automated Verification Suite (`T1–T6`)
- **Local Persistence & Portability**:
  - บันทึกข้อมูลโครงการและการตั้งค่าอัตโนมัติใน `localStorage`
  - รองรับ Export / Import ไฟล์โครงการ `.json`, ส่งออก `.csv` และพิมพ์รายงาน A4 / PDF

## การเผยแพร่ขึ้น GitHub Pages (`rc-design-studio`)

1. สร้าง Repository บน GitHub ชื่อ **`rc-design-studio`**
2. อัปโหลดโค้ดทั้งหมดไปยัง Branch `main`:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: RC Design Studio (ACI 318-19)"
   git branch -M main
   git remote add origin https://github.com/<your-username>/rc-design-studio.git
   git push -u origin main
   ```
3. ในหน้า GitHub Repository ไปที่ **Settings → Pages**
4. ในหัวข้อ **Build and deployment → Source** เลือก **GitHub Actions**
5. Workflow `.github/workflows/deploy.yml` จะทำงานอัตโนมัติ และเผยแพร่เว็บไซต์ที่:
   `https://<your-username>.github.io/rc-design-studio/`

## การพัฒนาและทดสอบบนเครื่อง (Local Development)

```bash
npm install
npm run dev      # เปิด Dev Server ที่ http://localhost:3000
npm run lint     # ตรวจสอบ TypeScript
npm run build    # Build Static Files ลงโฟลเดอร์ dist/ (ตั้งค่า base: '/rc-design-studio/')
npm run preview  # ทดสอบไฟล์ Build
```

> **หมายเหตุ:** ผลการวิเคราะห์ใช้สำหรับงานวิศวกรรมและการศึกษาตาม ACI 318-19 ต้องได้รับการตรวจสอบและลงนามรับรองโดยวิศวกรผู้มีใบอนุญาตประกอบวิชาชีพก่อนนำไปใช้ก่อสร้างจริง
