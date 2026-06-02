import express from "express";
import multer from "multer";
import bwipjs from "bwip-js";
import sharp from "sharp";
import zlib from "zlib";
import { promisify } from "util";
import { readFile } from "fs/promises";
import { readBarcodesFromImageData, setZXingModuleOverrides } from "zxing-wasm/reader";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load WASM binary thủ công để chạy trong Node.js
const wasmBinary = await readFile(path.join(__dirname, "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm"));
setZXingModuleOverrides({ wasmBinary });

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const gzip = promisify(zlib.deflate);
const gunzip = promisify(zlib.inflate);

const CHUNK_SIZE = 1500;

app.set("view engine", "html");
app.use(express.static(path.join(__dirname, "public")));

// Serve HTML
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "templates", "index.html"));
});

// —— ENCODE ————————————————————————————————————————————————
app.post("/encode", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file" });

    const text = req.file.buffer.toString("utf-8");
    const compressed = (await gzip(Buffer.from(text, "utf-8"))).toString("base64");

    const chunks = [];
    for (let i = 0; i < compressed.length; i += CHUNK_SIZE) {
      chunks.push(compressed.slice(i, i + CHUNK_SIZE));
    }
    const total = chunks.length;

    const images = await Promise.all(
      chunks.map(async (chunk, idx) => {
        const payload = `P${idx + 1}of${total}|${chunk}`;
        const png = await bwipjs.toBuffer({
          bcid: "datamatrix",
          text: payload,
          scale: 8,
          padding: 4,
        });
        return {
          index: idx + 1,
          total,
          b64: png.toString("base64"),
          filename: `part_${String(idx + 1).padStart(2, "0")}_of_${String(total).padStart(2, "0")}.png`,
        };
      }),
    );

    res.json({
      original_size: text.length,
      compressed_size: compressed.length,
      total,
      filename: req.file.originalname,
      images,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// —— DECODE ————————————————————————————————————————————————
app.post("/decode", upload.array("files"), async (req, res) => {
  try {
    if (!req.files?.length) return res.status(400).json({ error: "No files" });

    const chunks = {};
    const errors = [];
    let total = null;

    await Promise.all(
      req.files.map(async (file) => {
        try {
          const { data, info } = await sharp(file.buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

          const results = await readBarcodesFromImageData(
            { data: new Uint8ClampedArray(data), width: info.width, height: info.height },
            { formats: ["DataMatrix"] },
          );

          if (!results.length) {
            errors.push(`${file.originalname}: không đọc được mã`);
            return;
          }

          // ✅ Loop tất cả mã trong 1 ảnh
          for (const result of results) {
            const payload = result.text;
            const [header, chunkData] = payload.split("|");
            if (!header || !chunkData) continue; // bỏ qua mã không đúng format
            const [n, t] = header.slice(1).split("of").map(Number);
            if (isNaN(n) || isNaN(t)) continue;
            total = t;
            chunks[n] = chunkData;
          }
        } catch (e) {
          errors.push(`${file.originalname}: ${e.message}`);
        }
      }),
    );

    if (total === null) return res.status(400).json({ error: "Không decode được ảnh nào", details: errors });

    const missing = [];
    for (let i = 1; i <= total; i++) if (!chunks[i]) missing.push(i);
    if (missing.length)
      return res
        .status(400)
        .json({ error: `Thiếu ${missing.length} ảnh: part ${missing.join(", ")}`, details: errors });

    const compressed = Buffer.from(Array.from({ length: total }, (_, i) => chunks[i + 1]).join(""), "base64");
    const original = (await gunzip(compressed)).toString("utf-8");

    res.json({ text: original, size: original.length, parts: total, warnings: errors });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(process.env.PORT || 5050, () => {
  console.log("Server chạy tại http://localhost:5050");
});
