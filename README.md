# DataMatrix Encode/Decode

## Cài đặt

```bash
npm install
```

## Chạy

```bash
node app.js
```

Mở trình duyệt tại: http://localhost:5050

## Cấu trúc

```
datamatrix-app/
├── app.js              # Server Node.js (Express)
├── package.json
├── README.md
└── templates/
    ├── index.html      # Trang Encode (upload file → ảnh DataMatrix)
    └── decode.html     # Trang Decode (upload ảnh → text gốc)
```

## Luồng hoạt động

### Encode
1. Upload file text (UTF-8)
2. Server nén bằng zlib + encode base85
3. Chia thành chunks 1500 ký tự
4. Mỗi chunk → 1 ảnh DataMatrix PNG
5. Trả về danh sách ảnh để tải về

### Decode
1. Upload nhiều ảnh DataMatrix
2. Server đọc payload từng ảnh
3. Ghép chunks theo thứ tự
4. Giải nén → text gốc

## Dependencies

| Package | Mục đích |
|---------|----------|
| express | Web server |
| multer | Xử lý file upload |
| base85 | Base85 encode/decode (RFC 1924) |
| bwip-js | Tạo ảnh DataMatrix |
| zxing-wasm | Đọc ảnh DataMatrix |
| sharp | Xử lý ảnh (nếu cần) |
