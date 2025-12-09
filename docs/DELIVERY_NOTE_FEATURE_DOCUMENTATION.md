# Fitur Upload Surat Jalan (Delivery Note) untuk Return to Supplier

## 📋 Ringkasan Fitur

Fitur ini memungkinkan admin/warehouse staff untuk upload surat jalan (delivery note) sebagai dokumentasi pengiriman barang return ke supplier. Surat jalan dapat berupa file PDF atau gambar (JPG/PNG).

## 🎯 Use Case

Setelah defect di-return ke supplier, admin harus:
1. Buka halaman "Return to Supplier"
2. Cari return record dengan status 'pending' atau 'in_progress'
3. Klik tombol "Surat Jalan" untuk upload delivery note
4. Pilih file PDF atau gambar surat jalan
5. Klik "Upload" untuk menyimpan

Setelah upload berhasil:
- Return record akan menyimpan URL file surat jalan
- Kolom "Document" di tabel akan menampilkan tombol "Download" (bukan "No Doc")
- User dapat download surat jalan kapan saja

---

## 🔧 Perubahan Teknis

### 1. **Frontend Changes** (`ReturnToSupplier.jsx`)

#### Imports ditambahkan:
```javascript
import { Upload, Tooltip } from 'antd';
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
```

#### State Management:
```javascript
const [deliveryNoteModalVisible, setDeliveryNoteModalVisible] = useState(false);
const [selectedReturn, setSelectedReturn] = useState(null);
const [deliveryNoteFile, setDeliveryNoteFile] = useState(null);
const [deliveryNoteUploading, setDeliveryNoteUploading] = useState(false);
```

#### Fungsi Handler:
- `handleDeliveryNoteUpload(returnRecord)` - Buka modal upload
- `handleDeliveryNoteSubmit()` - Kirim file ke backend
- `handleDownloadDeliveryNote(returnRecord)` - Download surat jalan

#### Kolom Tabel Baru:
```javascript
{
  title: 'Document',
  dataIndex: 'delivery_note_url',
  key: 'document',
  align: 'center',
  render: (delivery_note_url, record) => (
    <Tooltip title={delivery_note_url ? 'Download delivery note' : 'No delivery note uploaded'}>
      <Button
        type={delivery_note_url ? 'primary' : 'default'}
        size="small"
        icon={<DownloadOutlined />}
        disabled={!delivery_note_url}
        onClick={() => handleDownloadDeliveryNote(record)}
      >
        {delivery_note_url ? 'Download' : 'No Doc'}
      </Button>
    </Tooltip>
  )
}
```

#### Tombol Aksi Baru:
```javascript
{(record.status === 'in_progress' || record.status === 'pending') && (
  <Tooltip title="Upload delivery note for this return">
    <Button
      type="dashed"
      size="small"
      icon={<UploadOutlined />}
      onClick={() => handleDeliveryNoteUpload(record)}
    >
      Surat Jalan
    </Button>
  </Tooltip>
)}
```

#### Modal Upload:
```javascript
<Modal
  title={`Upload Surat Jalan (Delivery Note) - ${selectedReturn?.return_number || ''}`}
  open={deliveryNoteModalVisible}
  // ... footer dengan Cancel dan Upload buttons
>
  {/* Menampilkan info return dan upload component */}
  <Upload
    accept=".pdf,.jpg,.jpeg,.png"
    maxCount={1}
    beforeUpload={(file) => {
      setDeliveryNoteFile(file);
      return false;
    }}
  >
    <Button icon={<UploadOutlined />}>
      Select File (PDF or Image)
    </Button>
  </Upload>
</Modal>
```

### 2. **Backend Changes**

#### Route (`returnToSupplier.js`):
```javascript
// Tambah multer configuration untuk delivery notes
const deliveryNoteUpload = multer({
  storage: deliveryNoteStorage,
  fileFilter: deliveryNoteFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// Tambah route
router.post('/:id/upload-document', 
  authenticate, 
  deliveryNoteUpload.single('file'), 
  returnToSupplierController.uploadDeliveryNote
);
```

#### Controller (`returnToSupplierController.js`):
```javascript
exports.uploadDeliveryNote = async (req, res) => {
  // 1. Validasi file ada
  // 2. Check return record ada
  // 3. Save URL ke database
  // 4. Return success response
}
```

#### Upload Directory:
```
apps/factory1-backend/uploads/delivery-notes/
```

Format nama file: `delivery-note-{timestamp}-{random}.{ext}`

### 3. **Database Changes**

#### Migration File:
- `add-delivery-note-column.sql` - ALTER TABLE statement
- `run-add-delivery-note-migration.js` - Migration runner script

#### Kolom Baru di `return_to_supplier` table:
```sql
delivery_note_url VARCHAR(500) -- URL/path ke file surat jalan
```

---

## 📊 API Endpoints

### Upload Delivery Note
```
POST /api/return-to-supplier/:id/upload-document
Content-Type: multipart/form-data

Parameters:
- file: File (PDF/Image, max 10MB)

Response:
{
  "success": true,
  "message": "Delivery note uploaded successfully",
  "data": {
    "id": 3,
    "delivery_note_url": "/uploads/delivery-notes/delivery-note-1701518400000-123456789.pdf",
    "filename": "surat-jalan-20251201.pdf"
  }
}
```

### Get Returns (dengan delivery_note_url)
```
GET /api/return-to-supplier

Response data now includes:
{
  "id": 3,
  "return_number": "RN-20251201-0003",
  "delivery_note_url": "/uploads/delivery-notes/delivery-note-1701518400000-123456789.pdf",
  ...
}
```

---

## 🚀 Instalasi & Setup

### 1. **Jalankan Migration**
```bash
cd /path/to/project
node run-add-delivery-note-migration.js
```

### 2. **Verifikasi Kolom**
```sql
DESC return_to_supplier;
-- Harus ada kolom: delivery_note_url
```

### 3. **Restart Backend Server**
```bash
npm run dev
```

### 4. **Test di Frontend**
- Buka Return to Supplier page
- Cari return dengan status 'pending' atau 'in_progress'
- Klik tombol "Surat Jalan"
- Upload file PDF atau gambar
- Verifikasi kolom "Document" berubah jadi "Download"

---

## 📁 File Upload Structure

```
frontend/
  src/pages/inventory/
    ReturnToSupplier.jsx ← MODIFIED
      - Tambah imports: Upload, Tooltip
      - Tambah state: deliveryNoteModalVisible, selectedReturn, deliveryNoteFile, deliveryNoteUploading
      - Tambah functions: handleDeliveryNoteUpload, handleDeliveryNoteSubmit, handleDownloadDeliveryNote
      - Tambah column: Document column di table
      - Tambah button: "Surat Jalan" di Actions
      - Tambah modal: Delivery Note Upload Modal

apps/factory1-backend/
  src/routes/
    returnToSupplier.js ← MODIFIED
      - Tambah multer configuration
      - Tambah route: POST /:id/upload-document
  
  src/controllers/
    returnToSupplierController.js ← MODIFIED
      - Tambah function: uploadDeliveryNote()
      - Update exports: tambah uploadDeliveryNote
  
  uploads/
    delivery-notes/ ← NEW DIRECTORY (auto-created)

root/
  add-delivery-note-column.sql ← NEW FILE
  run-add-delivery-note-migration.js ← NEW FILE
```

---

## ⚙️ Konfigurasi

### Upload Limits
- **File Size Max**: 10MB
- **Allowed Types**: PDF, JPEG, JPG, PNG, GIF
- **Max Count**: 1 file per upload

### Directory
- **Upload Path**: `apps/factory1-backend/uploads/delivery-notes/`
- **Accessible URL**: `/uploads/delivery-notes/{filename}`

---

## 🔒 Security

✅ **Validation:**
- File type validation (hanya image & PDF)
- File size limit (10MB max)
- Multer filter untuk prevent upload file berbahaya

✅ **Authentication:**
- Semua endpoints require `authenticate` middleware

✅ **Authorization:**
- User harus authorized untuk return-to-supplier endpoints

---

## 📝 Workflow Lengkap

```
┌─────────────────────────────────────────┐
│ QC Inspector Creates Defect             │
│ + Selects corrective_action = "Return"  │
└────────────────┬────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Admin: Open Return to Supplier Page     │
│ Status: defect in 'open' state          │
└────────────────┬────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Admin: Click "Return" Button            │
│ Status changes to: 'pending'            │
│ return_to_supplier record created       │
└────────────────┬────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Admin: Click "Surat Jalan" Button       │ ← NEW FLOW
│ Open modal upload form                  │
│ Select file (PDF/Image)                 │
│ Upload file                             │
│ delivery_note_url saved to DB           │
└────────────────┬────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Admin: Can Download Surat Jalan         │
│ Document column shows "Download"        │
│ Click to download file                  │
└────────────────┬────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Admin: Mark as "Shipped" when sent      │
│ Status: 'shipped'                       │
│ Supplier receives & marks as received   │
│ Status: 'received_by_supplier'          │
└────────────────┬────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Return Complete                         │
│ Status: 'resolved' or 'closed'          │
└─────────────────────────────────────────┘
```

---

## 🐛 Troubleshooting

### Tombol "Surat Jalan" tidak muncul
- Pastikan return status adalah 'pending' atau 'in_progress'
- Cek console browser untuk error messages

### Upload gagal
- Pastikan file ukuran < 10MB
- Format harus PDF atau image (JPG/PNG)
- Check console dan network tab untuk error

### File tidak bisa download
- Pastikan delivery_note_url tidak NULL di database
- Cek apakah file masih ada di `/uploads/delivery-notes/`
- Verifikasi backend sudah running

### Directory tidak ada
- Migration script akan auto-create directory
- Pastikan backend punya write permission

---

## ✅ Testing Checklist

- [ ] Migration berhasil, kolom `delivery_note_url` ada di table
- [ ] Frontend page load tanpa error
- [ ] Tombol "Surat Jalan" muncul untuk status 'pending'/'in_progress'
- [ ] Modal upload terbuka dengan benar
- [ ] Upload file PDF/image berhasil
- [ ] Kolom "Document" berubah dari "No Doc" menjadi "Download"
- [ ] Download file berhasil
- [ ] File tersimpan di `/uploads/delivery-notes/`
- [ ] Database query return records include `delivery_note_url`

---

## 📞 Support

Untuk pertanyaan atau issue:
1. Check console browser (F12 → Console)
2. Check backend logs
3. Verifikasi database column ada
4. Run migration script ulang jika perlu

