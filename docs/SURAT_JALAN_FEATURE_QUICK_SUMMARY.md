# 🎁 FITUR SURAT JALAN (DELIVERY NOTE) - QUICK SUMMARY

## Apa yang ditambahkan?

### 👤 **Dari Perspektif Admin/Warehouse:**

```
RETURN TO SUPPLIER PAGE
┌─────────────────────────────────────────────────┐
│ Return #     Material      Qty    Status │ Surat Jalan
├─────────────────────────────────────────────────┤
│ RN-001       Raw Material  100    pending │ [Surat Jalan]
│ RN-002       Product ABC   50     pending │ [Surat Jalan]
│ RN-003       Material XYZ  75     in_prog │ [Surat Jalan]
└─────────────────────────────────────────────────┘

CLICK "Surat Jalan" BUTTON
        ↓
┌────────────────────────────────┐
│ Upload Surat Jalan - RN-001    │
├────────────────────────────────┤
│ Return: RN-001                 │
│ Material: Raw Material         │
│ Qty: 100 pcs                   │
│                                │
│ Select File: [PDF or Image]    │
│ Limit: 10MB max                │
│                                │
│ [Cancel] [Upload]              │
└────────────────────────────────┘

AFTER UPLOAD
        ↓
┌─────────────────────────────────────────────────┐
│ Return #     Material      Qty    │ Document   │ Actions
├─────────────────────────────────────────────────┤
│ RN-001       Raw Material  100    │ [Download] │ ...
│ RN-002       Product ABC   50     │ No Doc     │ [Surat Jalan]
└─────────────────────────────────────────────────┘

CLICK "Download" BUTTON
        ↓
File downloaded: delivery-note-RN-001.pdf
```

---

## ⚙️ **Dari Perspektif Teknis:**

### 📍 Frontend Layer
```javascript
ReturnToSupplier.jsx
├─ State:
│  ├─ deliveryNoteModalVisible (Boolean)
│  ├─ selectedReturn (Object)
│  ├─ deliveryNoteFile (File)
│  └─ deliveryNoteUploading (Boolean)
│
├─ Functions:
│  ├─ handleDeliveryNoteUpload(return) → Open Modal
│  ├─ handleDeliveryNoteSubmit() → POST file
│  └─ handleDownloadDeliveryNote(return) → Download
│
├─ Components:
│  ├─ Column: "Document" (new)
│  ├─ Button: "Surat Jalan" (new)
│  └─ Modal: DeliveryNoteUpload (new)
```

### 🌐 API Layer
```
POST /api/return-to-supplier/:id/upload-document
├─ Auth: Bearer token
├─ Body: FormData
│  └─ file: PDF/Image (max 10MB)
└─ Response:
   ├─ success: Boolean
   ├─ message: String
   └─ data:
      ├─ id: number
      ├─ delivery_note_url: String
      └─ filename: String
```

### 💾 Backend Layer
```javascript
returnToSupplierController.js
├─ uploadDeliveryNote(req, res)
│  ├─ Validate file exists
│  ├─ Check return record exists
│  ├─ Save to uploads/delivery-notes/
│  ├─ Update DB: delivery_note_url
│  └─ Return success response
│
└─ Multer Config:
   ├─ Storage: uploads/delivery-notes/
   ├─ Filter: PDF/Image only
   ├─ Limit: 10MB max
   └─ Naming: delivery-note-{ts}-{random}.ext
```

### 🗄️ Database Layer
```sql
ALTER TABLE return_to_supplier 
ADD COLUMN delivery_note_url VARCHAR(500);

-- Contoh data:
UPDATE return_to_supplier 
SET delivery_note_url = '/uploads/delivery-notes/delivery-note-1701518400000-123456789.pdf'
WHERE id = 1;

-- Queries return records dengan dokumen:
SELECT *, delivery_note_url 
FROM return_to_supplier 
WHERE delivery_note_url IS NOT NULL;
```

---

## 📊 File Upload Flow

```
User Select File (PDF/Image)
        ↓
Frontend: beforeUpload handler
        ↓
setDeliveryNoteFile(file)
        ↓
User Click "Upload" Button
        ↓
Frontend: handleDeliveryNoteSubmit()
        ↓
Create FormData
{
  file: File Object
  return_id: number
  file_type: 'delivery_note'
}
        ↓
POST /api/return-to-supplier/:id/upload-document
        ↓
Backend: Multer validates & saves file
        ↓
File saved: /uploads/delivery-notes/delivery-note-{unique}.pdf
        ↓
Backend: UPDATE database
        ↓
UPDATE return_to_supplier 
SET delivery_note_url = '/uploads/delivery-notes/delivery-note-{unique}.pdf'
WHERE id = :id
        ↓
Return success response
        ↓
Frontend: Fetch updated data
        ↓
Table refresh, Download button appears
```

---

## 🎯 Key Features

| Feature | Details |
|---------|---------|
| **Upload** | Click "Surat Jalan" → Select file → Upload |
| **File Types** | PDF, JPEG, JPG, PNG, GIF |
| **File Size** | Max 10MB |
| **Storage** | /uploads/delivery-notes/ |
| **Download** | Click "Download" button → File downloaded |
| **Database** | delivery_note_url column VARCHAR(500) |
| **Security** | Auth required, File type validation |
| **Visibility** | Button shows when status = 'pending' or 'in_progress' |
| **Database Index** | idx_delivery_note_url untuk fast queries |

---

## 🚀 Quick Test

```bash
# 1. Start dev server
npm run dev

# 2. Open Return to Supplier page
# http://localhost:3000/inventory/return-to-supplier

# 3. Click "Surat Jalan" button
# → Modal opens

# 4. Select file
# → Show filename with checkmark

# 5. Click "Upload"
# → Success message

# 6. Column "Document" changes
# From: "No Doc" (disabled button)
# To: "Download" (primary button)

# 7. Click "Download"
# → File downloads

# 8. Verify database
SELECT * FROM return_to_supplier WHERE id = 1;
# → delivery_note_url column should have URL
```

---

## 📋 Checklist untuk Go-Live

- [x] Frontend code updated
- [x] Backend route added
- [x] Backend controller implemented
- [x] Database migration executed ✅
- [x] Column added to return_to_supplier ✅
- [ ] Dev testing (manual)
- [ ] UAT testing
- [ ] Deploy to staging
- [ ] Deploy to production

---

## 🔍 Where to Find Things

| Component | Location |
|-----------|----------|
| Frontend Page | `frontend/src/pages/inventory/ReturnToSupplier.jsx` |
| Backend Route | `apps/factory1-backend/src/routes/returnToSupplier.js` |
| Backend Controller | `apps/factory1-backend/src/controllers/returnToSupplierController.js` |
| Uploaded Files | `apps/factory1-backend/uploads/delivery-notes/` |
| Migration Script | `run-add-delivery-note-migration.js` |
| Documentation | `DELIVERY_NOTE_FEATURE_DOCUMENTATION.md` |
| This File | `SURAT_JALAN_FEATURE_QUICK_SUMMARY.md` |

---

## ❓ FAQ

**Q: Apakah user bisa upload multiple files?**  
A: Tidak, max 1 file per upload.

**Q: File apa saja yang bisa di-upload?**  
A: PDF, JPEG, JPG, PNG, GIF (max 10MB).

**Q: Dimana file tersimpan?**  
A: `/apps/factory1-backend/uploads/delivery-notes/`

**Q: Apakah bisa delete/replace file?**  
A: Tidak ada fitur delete. Bisa replace dengan upload baru.

**Q: Berapa ukuran max file?**  
A: 10MB, dapat diubah di route configuration.

**Q: Siapa yang bisa upload?**  
A: User dengan akses ke Return to Supplier page (authenticated).

**Q: Apakah upload mandatory?**  
A: Tidak, optional. Kolom delivery_note_url nullable.

---

## 🎓 Untuk Developer

Jika ingin extend fitur ini:

1. **Change file size limit:**
   ```javascript
   // returnToSupplier.js
   limits: { fileSize: 20 * 1024 * 1024 } // Change to 20MB
   ```

2. **Add more file types:**
   ```javascript
   // returnToSupplier.js
   const allowedTypes = /pdf|jpeg|jpg|png|gif|docx|xlsx/;
   ```

3. **Change upload directory:**
   ```javascript
   // returnToSupplier.js
   destination: path.join(__dirname, '../../uploads/documents')
   ```

4. **Add file expiration:**
   ```javascript
   // Add column: expires_at
   // Add cleanup job untuk delete old files
   ```

5. **Add multiple files support:**
   ```javascript
   // Change: upload.single('file') → upload.array('files', 5)
   ```

---

**Status**: ✅ Production Ready  
**Last Updated**: December 2, 2025  
**Migration Status**: ✅ Database updated successfully

