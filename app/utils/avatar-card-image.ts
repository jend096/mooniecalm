// วาด "รูปการ์ดอวตาร" สำหรับแชร์ลงโซเชียล (สัดส่วนแนวตั้ง 9:16 แบบสตอรี่ไอจี) ด้วย canvas
// มีแค่ ชื่อแอป + อวตาร + ข้อความสั้นๆ + ลายตกแต่ง (วาดเองด้วย canvas เลยไม่ต้องลง library เพิ่ม)

interface AvatarCardImageInput {
  nickname: string
  // ชื่อไฟล์รูปอวตารเรียงจากล่างสุดไปบนสุด เช่น ['fx_warm_rosy', 'ear_erect', ...]
  layerCodes: string[]
}

// สีของการ์ด: อ่านจาก tokens.css ตอนวาด (ดู utils/tokens.ts) แก้สีที่ไฟล์นั้นที่เดียว การ์ดแชร์เปลี่ยนตาม
// ค่าในวงเล็บคือค่าสำรอง ใช้เฉพาะตอนอ่านจากหน้าเว็บไม่ได้
function readColors() {
  return {
    ink: readToken('--color-ink', '#292929'),
    muted: readToken('--color-muted', '#6B6264'),
    coral: readToken('--color-coral', '#FE7777'),
    pink: readToken('--color-pink', '#FFD7E2'),
    pinkSoft: readToken('--color-pink-soft', '#FFEBF1'),
    lavender: readToken('--color-lavender', '#CCBBFF'),
    lavenderSoft: readToken('--color-lavender-soft', '#E6DDFF'),
    cream: readToken('--color-cream', '#FEFFD4'),
    creamSoft: readToken('--color-cream-soft', '#FFFFEC'),
    predicted: readToken('--color-period-predicted', '#FFA8E6'),
    yellow: readToken('--color-yellow', '#FBFF67'),
    card: readToken('--color-card', '#FFFFFF'),
    bgStart: readToken('--color-bg', '#FFFDFC'),
    bgEnd: readToken('--color-bg-end', '#FFEFF4')
  }
}
let COLORS = readColors()

// ฟอนต์ของการ์ดแชร์ (วาดลง canvas ซึ่งอ่านค่าจาก Tailwind ตรงๆ ไม่ได้)
// ตอนวาดจะดึงฟอนต์จริงที่แอปใช้อยู่มาใช้ (ตั้งที่ tailwind.config.ts) เลยเปลี่ยนฟอนต์ที่เดียวก็เปลี่ยนการ์ดแชร์ตามด้วย
// ค่าด้านล่างเป็นแค่ค่าสำรอง ใช้เมื่ออ่านฟอนต์ของหน้าไม่ได้
const FALLBACK_FONT_FAMILY = 'Anuphan, "Noto Sans Thai", sans-serif'
let FONT_FAMILY = FALLBACK_FONT_FAMILY

function readAppFontFamily() {
  if (typeof document === 'undefined') return
  const family = getComputedStyle(document.body).fontFamily
  FONT_FAMILY = family || FALLBACK_FONT_FAMILY
  COLORS = readColors() // อ่านสีใหม่ทุกครั้งที่วาด เผื่อแก้ token ระหว่างใช้งาน
}

const WIDTH = 1080
const HEIGHT = 1920

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null) // รูปไหนโหลดไม่ได้ก็ข้ามไป ไม่ให้ทั้งการ์ดพัง
    img.src = src
  })
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// ตัดบรรทัดตามความกว้าง ภาษาไทยไม่มีเว้นวรรค เลยใช้ Intl.Segmenter ตัดตามคำ
// (ถ้าเบราว์เซอร์ไม่มี จะตัดทีละตัวอักษรแทน)
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  type SegmenterCtor = new (locale: string, options: { granularity: string }) => {
    segment(input: string): Iterable<{ segment: string }>
  }
  const Segmenter = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter
  const pieces = Segmenter
    ? Array.from(new Segmenter('th', { granularity: 'word' }).segment(text), s => s.segment)
    : Array.from(text)

  const lines: string[] = []
  let line = ''
  for (const piece of pieces) {
    const attempt = line + piece
    if (line && ctx.measureText(attempt).width > maxWidth) {
      lines.push(line.trimEnd())
      line = piece.trimStart()
    } else {
      line = attempt
    }
  }
  if (line.trim()) lines.push(line.trimEnd())
  return lines
}

// ---------- ลายตกแต่ง ----------

// ประกายดาว 4 แฉก (เว้าเข้าตรงกลาง)
function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, rotation = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.fillStyle = color
  ctx.beginPath()
  const angles = [-90, 0, 90, 180].map(a => (a * Math.PI) / 180)
  ctx.moveTo(0, -r)
  for (let i = 0; i < 4; i++) {
    const next = angles[(i + 1) % 4]!
    const mid = angles[i]! + Math.PI / 4
    ctx.quadraticCurveTo(Math.cos(mid) * r * 0.16, Math.sin(mid) * r * 0.16, Math.cos(next) * r, Math.sin(next) * r)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`)
  g.addColorStop(1, `rgba(${rgb}, 0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// เงากระต่ายตัวเดียวกับหน้า Profile (components/RabbitBlob.vue) ใช้ path ชุดเดียวกัน viewBox -133.5 0 911 911
const BUNNY_EAR_L = 'M109.356 19.2971C-57.7562 53.8699 147.015 465.666 147.015 465.666L228.406 451.95C228.406 451.95 277.042 -15.3944 109.356 19.2971Z'
const BUNNY_EAR_R = 'M425.823 7.99118C256.331 26.736 423.559 456.024 423.559 456.024L505.831 450.005C505.831 450.005 595.897 -10.8179 425.823 7.99118Z'
const BUNNY_VB = 911 // ขนาดจัตุรัสของ viewBox
const BUNNY_CX = 322 // กึ่งกลาง viewBox (-133.5 + 911/2)
const BUNNY_CY = 455.5

// วาดเงากระต่าย: (x, y) = จุดกึ่งกลาง, size = ความสูงของ viewBox, rotateDeg = องศาการหมุน, earsOnly = เอาแค่หู
function drawBunnySilhouette(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotateDeg: number, color: string, earsOnly = false
) {
  const k = size / BUNNY_VB
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate((rotateDeg * Math.PI) / 180)
  ctx.scale(k, k)
  ctx.translate(earsOnly ? -300 : -BUNNY_CX, earsOnly ? -232 : -BUNNY_CY) // หูอย่างเดียวใช้กึ่งกลางกรอบของหู
  ctx.fillStyle = color
  ctx.fill(new Path2D(BUNNY_EAR_L))
  ctx.fill(new Path2D(BUNNY_EAR_R))
  if (!earsOnly) {
    ctx.beginPath()
    ctx.ellipse(321.921, 624.669, 321.921, 285.526, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

// การ์ดตามดีไซน์ Figma "share-card B" (กรอบ 540 x 960 หน่วยดีไซน์ วาดที่ 2 เท่า = 1080 x 1920)
// พิกัดทุกตัวในฟังก์ชันนี้เป็นหน่วยดีไซน์ (ctx.scale(S, S) ไว้แล้ว) ยกเว้นผืนผ้าใบของอวตารที่เป็นพิกเซลจริง
export async function renderAvatarCardImage(input: AvatarCardImageInput): Promise<Blob> {
  readAppFontFamily()
  // รอให้ฟอนต์ที่ใช้โหลดเสร็จก่อนวาด ไม่งั้นตัวหนังสือจะเป็นฟอนต์สำรอง
  if (document.fonts) {
    await Promise.all([
      document.fonts.load(`700 30px ${FONT_FAMILY}`),
      document.fonts.load(`500 16px ${FONT_FAMILY}`)
    ]).catch(() => {})
  }

  const images = await Promise.all(input.layerCodes.map(code => loadImage(avatarLayerSrc(code))))
  // ชุดโลโก้เดียวกับหน้า index (พระจันทร์ + กระต่าย + ชื่อ MoonieCalm บรรทัดเดียว) และคิวอาร์ (public/brand/qr.png)
  const [moonImg, rabbitImg, wordmarkImg, qrImg] = await Promise.all([
    loadImage('/brand/moon.svg'),
    loadImage('/brand/rabbit.svg'),
    loadImage('/brand/wordmark-one.svg'),
    loadImage('/brand/qr.png')
  ])

  const S = 2
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')!
  ctx.scale(S, S)
  const W = WIDTH / S // 540
  const H = HEIGHT / S // 960

  // ----- พื้นหลัง: ไล่เฉดบน -> ล่าง (bg -> bg-end) -----
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, COLORS.bgStart)
  bg.addColorStop(1, COLORS.bgEnd)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // ----- แผ่นสีหลังการ์ด: ม่วงเอียงขวา 3° / ชมพูเอียงซ้าย 2° (ขนาดเท่าการ์ด) -----
  const CARD_X = 40
  const CARD_Y = 70
  const CARD_W = 460
  const CARD_H = 820
  const backLayer = (cx: number, cy: number, deg: number, color: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((deg * Math.PI) / 180)
    ctx.fillStyle = color
    roundedRectPath(ctx, -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 32)
    ctx.fill()
    ctx.restore()
  }
  backLayer(-2.92 + 502.285 / 2, 70 + 842.951 / 2, 3, COLORS.lavenderSoft)
  backLayer(40 + 488.337 / 2, 53.95 + 835.554 / 2, -2, COLORS.pink)

  // ----- การ์ด: พื้นชมพูอ่อน + ขอบขาวหนา 8 + เงา -----
  const BORDER = 8
  ctx.save()
  ctx.shadowColor = `rgba(${hexToRgbText(COLORS.ink)}, 0.18)`
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 4
  ctx.fillStyle = COLORS.card
  roundedRectPath(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, 28)
  ctx.fill()
  ctx.restore()

  // เนื้อในการ์ด (ในขอบขาว) ตัดเนื้อหาไม่ให้หลุดขอบ
  const IX = CARD_X + BORDER // origin ของเนื้อใน
  const IY = CARD_Y + BORDER
  const IW = CARD_W - BORDER * 2
  const IH = CARD_H - BORDER * 2
  ctx.save()
  roundedRectPath(ctx, IX, IY, IW, IH, 20)
  ctx.clip()
  ctx.fillStyle = COLORS.pinkSoft
  ctx.fillRect(IX, IY, IW, IH)
  ctx.translate(IX, IY) // จากนี้พิกัดอ้างอิงมุมซ้ายบนของเนื้อในการ์ด ตรงกับ Figma

  // ----- เงากระต่าย (ตัวเดียวกับหน้า Profile) -----
  drawBunnySilhouette(ctx, 42, 130.5, 360, 15, COLORS.lavenderSoft) // ม่วง ซ้ายบน
  drawBunnySilhouette(ctx, 52, 590, 215, 72, COLORS.cream) // เหลืองครีม ซ้ายล่าง (หูเอียงชี้ขวาขึ้นเล็กน้อย)
  drawBunnySilhouette(ctx, 398, 742, 290, 205, COLORS.predicted) // ชมพู ขวาล่าง เอียงเฉียง เห็นทั้งหัวและหู อยู่หลังคิวอาร์

  // ----- แสงฟุ้งหลังอวตาร (ให้ขอบรูปกลืนกับพื้น) -----
  drawGlow(ctx, 222, 340, 260, hexToRgbText(COLORS.lavender), 0.35)

  // ----- ประกายดาว (ตำแหน่งตาม Figma) -----
  const sparkle = (x: number, y: number, size: number, color: string) => drawStar(ctx, x + size / 2, y + size / 2, size / 2, color)
  sparkle(28, 288, 33.8, COLORS.yellow)
  sparkle(412, 232, 24.2, COLORS.coral)
  sparkle(82, 122, 18, COLORS.lavender)
  sparkle(392, 462, 22, COLORS.lavender)
  sparkle(432, 372, 16, COLORS.predicted)

  // ----- อวตาร 400 x 400 ที่ (30, 84) เบลอขอบ 4 ด้านให้กลืนกับพื้นหลัง -----
  // วาดทุกเลเยอร์ลงผืนผ้าใบแยกก่อน แล้วทำขอบจางด้วย destination-in แล้วแปะลงการ์ด
  const AV = 440 // ใหญ่ขึ้นให้เต็มพื้นที่โซนบน-กลาง (ขอบเบลอกลืนกับพื้น)
  const avPx = AV * S
  const avatarCanvas = document.createElement('canvas')
  avatarCanvas.width = avPx
  avatarCanvas.height = avPx
  const actx = avatarCanvas.getContext('2d')!
  for (const img of images) {
    if (img) actx.drawImage(img, 0, 0, avPx, avPx)
  }
  const feather = 45 * S
  actx.globalCompositeOperation = 'destination-in'
  const edges: [number, number, number, number][] = [
    [0, 0, feather, 0],
    [avPx, 0, avPx - feather, 0],
    [0, 0, 0, feather],
    [0, avPx, 0, avPx - feather]
  ]
  for (const [x0, y0, x1, y1] of edges) {
    const g = actx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, 'rgba(0, 0, 0, 0)')
    g.addColorStop(1, 'rgba(0, 0, 0, 1)')
    actx.fillStyle = g
    actx.fillRect(0, 0, avPx, avPx)
  }
  const c = avPx / 2
  const radial = actx.createRadialGradient(c, c, avPx * 0.42, c, c, avPx * 0.68)
  radial.addColorStop(0, 'rgba(0, 0, 0, 1)')
  radial.addColorStop(1, 'rgba(0, 0, 0, 0)')
  actx.fillStyle = radial
  actx.fillRect(0, 0, avPx, avPx)
  ctx.drawImage(avatarCanvas, (IW - AV) / 2, 92, AV, AV)

  // ----- ชุดโลโก้ + ชื่อแอป มุมขวาบน (ชิดขวา วางบนอวตาร) -----
  const logoSize = 58
  const wordW = 128
  const wordH = Math.round((wordW * 71) / 387) // wordmark-one.svg สัดส่วน 387 x 71
  const lockW = Math.max(logoSize, wordW)
  const lockX = IW - 18 - lockW
  const logoX = lockX + (lockW - logoSize) / 2
  const logoY = 16
  const wordX = lockX + (lockW - wordW) / 2
  const wordY = logoY + logoSize + 6
  if (moonImg) {
    ctx.drawImage(moonImg, logoX, logoY, logoSize, logoSize)
    if (rabbitImg) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(rabbitImg, logoX, logoY, logoSize, logoSize)
      ctx.restore()
    }
    // ประกายรอบโลโก้ (ตำแหน่งตาม BrandLogoMark วัดบนกรอบ 240)
    const k = logoSize / 240
    const sparks = [
      { x: 20, y: 130, s: 20, color: COLORS.coral },
      { x: 191, y: 145, s: 20, color: COLORS.creamSoft },
      { x: 9, y: 114, s: 13, color: COLORS.creamSoft },
      { x: 220, y: 120, s: 13, color: COLORS.lavenderSoft },
      { x: 13, y: 163, s: 13, color: COLORS.lavenderSoft },
      { x: 206, y: 169, s: 10, color: COLORS.coral }
    ]
    for (const sp of sparks) {
      drawStar(ctx, logoX + (sp.x + sp.s / 2) * k, logoY + (sp.y + sp.s / 2) * k, (sp.s / 2) * k * 1.3, sp.color)
    }
  }
  if (wordmarkImg) {
    ctx.drawImage(wordmarkImg, wordX, wordY, wordW, wordH)
  } else {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 18px ${FONT_FAMILY}`
    ctx.fillStyle = COLORS.ink
    ctx.fillText('MoonieCalm', wordX + wordW / 2, wordY + wordH / 2)
  }

  // ----- ข้อความยินดีด้วย (กึ่งกลางการ์ด) -----
  // จัดกึ่งกลางเอง (วัดความกว้างแล้วคำนวณ x) เพราะบางเบราว์เซอร์ไม่ทำตาม textAlign = 'center'
  const cx = IW / 2
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const fillCentered = (text: string, y: number) => {
    const w = ctx.measureText(text).width
    ctx.fillText(text, cx - w / 2, y)
  }
  const textW = IW - 56
  const title = `ยินดีด้วย ${input.nickname}!`
  // ชื่อยาว: ลดขนาดตัวอักษรก่อน ถ้าเล็กสุดแล้วยังไม่พอค่อยตัดขึ้นบรรทัดใหม่
  let titleSize = 30
  ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`
  while (titleSize > 22 && ctx.measureText(title).width > textW) {
    titleSize -= 1
    ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`
  }
  const titleLines = wrapText(ctx, title, textW)
  const titleLineH = Math.round(titleSize * 1.35)
  // โซนข้อความ: ชิดล่างที่ y 611 (เหนือโซน Footer ที่เริ่ม y 639) ชื่อยาวหลายบรรทัดจะขยายขึ้นด้านบน ไม่ลงไปทับ Footer
  const textTop = 611 - 30 - titleLines.length * titleLineH
  ctx.fillStyle = COLORS.ink
  titleLines.forEach((line, i) => fillCentered(line, textTop + i * titleLineH + titleLineH / 2))
  ctx.fillStyle = COLORS.muted
  ctx.font = `500 16px ${FONT_FAMILY}`
  fillCentered('นี่คืออวตารตัวจิ๋วของคุณ', textTop + titleLines.length * titleLineH + 15)

  // ----- คิวอาร์ + ที่อยู่เว็บ (มุมล่าง) -----
  const QR_X = 316
  const QR_Y = 639
  const QR_PLATE = 100
  if (qrImg) {
    ctx.save()
    ctx.shadowColor = `rgba(${hexToRgbText(COLORS.coral)}, 0.2)`
    ctx.shadowBlur = 12
    ctx.shadowOffsetY = 4
    ctx.fillStyle = COLORS.card
    roundedRectPath(ctx, QR_X, QR_Y, QR_PLATE, QR_PLATE, 16)
    ctx.fill()
    ctx.restore()
    ctx.drawImage(qrImg, QR_X + 12, QR_Y + 12, 76, 76)
  }
  const hasQr = !!qrImg
  const textX = 28
  ctx.textAlign = hasQr ? 'left' : 'center'
  const textLeft = hasQr ? textX : IW / 2
  ctx.fillStyle = COLORS.muted
  ctx.font = `500 14px ${FONT_FAMILY}`
  ctx.fillText('ลองเล่นได้ที่', textLeft, 660)
  let hostSize = 17
  ctx.font = `700 ${hostSize}px ${FONT_FAMILY}`
  const maxHostW = hasQr ? QR_X - textX - 12 : IW - 56
  while (hostSize > 10 && ctx.measureText(window.location.host).width > maxHostW) {
    hostSize -= 1
    ctx.font = `700 ${hostSize}px ${FONT_FAMILY}`
  }
  ctx.fillStyle = COLORS.ink
  ctx.fillText(window.location.host, textLeft, 683)
  ctx.restore()

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('สร้างรูปการ์ดไม่สำเร็จ'))), 'image/png')
  })
}
