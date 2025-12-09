# 📸 Fitur Foto Kamera pada QC Inspection

## 🎯 Tujuan
Menambahkan kemampuan untuk mengambil foto defect menggunakan kamera atau upload dari galeri saat melakukan QC inspection, memudahkan dokumentasi visual defect.

## ✨ Fitur yang Ditambahkan

### 1. **Upload Foto dari Galeri**
- Button dengan icon upload 📤
- Support multiple file upload
- Validasi tipe file (hanya image)
- Validasi ukuran file (max 5MB)
- Preview thumbnail foto yang diupload

### 2. **Ambil Foto dengan Kamera** 📷
- Button dengan icon kamera 📸
- Langsung membuka kamera device (mobile/desktop)
- Menggunakan back camera pada mobile
- Otomatis tersimpan setelah foto diambil

### 3. **Preview & Management Foto**
- Thumbnail preview 60x60px
- Button hapus (×) pada setiap foto
- Display jumlah foto yang diupload
- Click thumbnail untuk view full size

### 4. **View Foto di Detail Inspection**
- Kolom "Foto" di tabel defects
- Thumbnail 40x40px per foto
- Click to view modal dengan foto full size
- Support multiple foto per defect

## 🔧 Implementasi Teknis

### Frontend (`QCInspections.jsx`)

#### State Management
```javascript
const [uploadedImages, setUploadedImages] = useState({});
// Format: { defect_code: [File, File, ...] }
```

#### Handler Functions

**1. Upload Handler**
```javascript
const handleImageUpload = (defectCode, file) => {
  // Validasi tipe file
  const isImage = file.type.startsWith('image/');
  if (!isImage) {
    message.error('Hanya file gambar yang diperbolehkan!');
    return false;
  }
  
  // Validasi ukuran (max 5MB)
  const isLt5M = file.size / 1024 / 1024 < 5;
  if (!isLt5M) {
    message.error('Ukuran gambar maksimal 5MB!');
    return false;
  }
  
  // Simpan ke state
  setUploadedImages(prev => ({
    ...prev,
    [defectCode]: [...(prev[defectCode] || []), file]
  }));
  
  return false; // Prevent auto upload
};
```

**2. Camera Handler**
```javascript
const handleCapturePhoto = (defectCode) => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.capture = 'environment'; // Use back camera on mobile
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      handleImageUpload(defectCode, file);
    }
  };
  input.click();
};
```

**3. Remove Handler**
```javascript
const handleRemoveImage = (defectCode, imageIndex) => {
  setUploadedImages(prev => ({
    ...prev,
    [defectCode]: (prev[defectCode] || []).filter((_, idx) => idx !== imageIndex)
  }));
};
```

#### UI Components

**Upload & Camera Buttons**
```jsx
<Space.Compact>
  <Upload
    accept="image/*"
    beforeUpload={(file) => handleImageUpload(defect.code, file)}
    showUploadList={false}
    multiple
  >
    <Button size="small" icon={<UploadOutlined />} title="Upload foto dari galeri">
      Foto ({(uploadedImages[defect.code] || []).length})
    </Button>
  </Upload>
  <Button 
    size="small" 
    icon={<CameraOutlined />}
    onClick={() => handleCapturePhoto(defect.code)}
    title="Ambil foto dengan kamera"
  />
</Space.Compact>
```

**Preview Thumbnails**
```jsx
{(uploadedImages[defect.code] || []).length > 0 && (
  <div style={{ marginTop: 6, marginLeft: 24, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
    {(uploadedImages[defect.code] || []).map((file, idx) => (
      <div 
        key={idx}
        style={{ 
          position: 'relative',
          width: 60,
          height: 60,
          border: '1px solid #d9d9d9',
          borderRadius: 4,
          overflow: 'hidden'
        }}
      >
        <img 
          src={URL.createObjectURL(file)} 
          alt="preview" 
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <Button
          size="small"
          danger
          type="text"
          onClick={() => handleRemoveImage(defect.code, idx)}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            padding: '0 4px',
            minWidth: 20,
            height: 20,
            lineHeight: '20px',
            fontSize: 12
          }}
        >
          ×
        </Button>
      </div>
    ))}
  </div>
)}
```

### Backend API

#### Upload Controller (`uploadController.js`)

**Multer Configuration**
```javascript
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/defect-images');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'defect-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});
```

**Upload Endpoint**
```javascript
exports.uploadDefectImages = [
  upload.array('images', 10), // Max 10 images
  async (req, res) => {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No images uploaded'
      });
    }

    const urls = req.files.map(file => `/uploads/defect-images/${file.filename}`);

    res.json({
      success: true,
      data: { urls, count: urls.length }
    });
  }
];
```

#### Route Registration (`upload.js`)
```javascript
router.post('/defect-images', uploadController.uploadDefectImages);
```

#### App Configuration (`app.js`)
```javascript
// Static file serving
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Route registration
const uploadRoutes = require('./routes/upload');
app.use(`${apiPrefix}/upload`, uploadRoutes);
```

### Database Schema

Kolom `image_urls` di tabel `qc_defects`:
```sql
image_urls TEXT NULL -- Comma-separated URLs: "/uploads/defect-images/img1.jpg,/uploads/defect-images/img2.jpg"
```

### Upload Flow

1. **User Action**: Click camera button atau upload button
2. **File Selection**: Choose/capture image
3. **Client Validation**: Check type & size
4. **State Storage**: Add to `uploadedImages[defectCode]`
5. **Preview Display**: Show thumbnail with delete button
6. **Form Submit**: 
   - Upload all images to `/api/upload/defect-images`
   - Get back URL array
   - Join URLs with comma
   - Save to `defects.image_urls`

## 📱 Mobile Support

### Camera Access
- `input.capture = 'environment'` menggunakan back camera
- Fallback ke front camera jika tidak tersedia
- Browser permission request otomatis

### Responsive Design
- Button size: `small` untuk mobile friendly
- Thumbnail grid dengan flexwrap
- Touch-friendly delete buttons

## 🎨 UI/UX Features

### Visual Feedback
- ✅ Upload counter: `Foto (2)`
- ✅ Thumbnail preview dengan border
- ✅ Hover effect pada thumbnail
- ✅ Delete button merah dengan hover
- ✅ Modal full-size view on click

### User Guidance
- Tooltip: "Upload foto dari galeri"
- Tooltip: "Ambil foto dengan kamera"
- Error messages untuk validasi

## 🔒 Security & Validation

### File Type Validation
```javascript
const allowedTypes = /jpeg|jpg|png|gif/;
const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
const mimetype = allowedTypes.test(file.mimetype);
```

### Size Limits
- Client: 5MB per file
- Server: 5MB per file (Multer)
- Max files: 10 per upload

### File Naming
```javascript
'defect-' + Date.now() + '-' + Math.round(Math.random() * 1E9) + '.jpg'
// Example: defect-1702123456789-123456789.jpg
```

## 📊 Data Flow

```
User Action (Camera/Upload)
    ↓
File Selection
    ↓
Frontend Validation (type, size)
    ↓
Store in uploadedImages state
    ↓
Display Thumbnail Preview
    ↓
Form Submit
    ↓
Upload to Backend API
    ↓
Multer Process & Save
    ↓
Return URLs Array
    ↓
Save to QC Defects Table
    ↓
Display in Detail View
```

## 🧪 Testing Checklist

### Upload Functionality
- [ ] Upload single image
- [ ] Upload multiple images
- [ ] Upload file > 5MB (should reject)
- [ ] Upload non-image file (should reject)
- [ ] Upload 10+ images (should accept first 10)

### Camera Functionality
- [ ] Open camera on mobile
- [ ] Open camera on desktop
- [ ] Capture photo successfully
- [ ] Photo appears in preview
- [ ] Photo quality acceptable

### Preview & Management
- [ ] Thumbnails display correctly
- [ ] Delete button works
- [ ] Counter updates correctly
- [ ] Click thumbnail shows full size

### Detail View
- [ ] Photos display in defect table
- [ ] Click thumbnail opens modal
- [ ] Multiple photos display correctly
- [ ] Empty state shows "-"

### Browser Compatibility
- [ ] Chrome (Desktop & Mobile)
- [ ] Firefox
- [ ] Safari (Desktop & Mobile)
- [ ] Edge

### Mobile Devices
- [ ] Camera opens correctly
- [ ] Back camera is default
- [ ] Touch interactions smooth
- [ ] Layout responsive

## 🚀 Deployment

### Backend Requirements
```bash
# Create upload directory
mkdir -p apps/factory1-backend/uploads/defect-images
mkdir -p apps/factory2-backend/uploads/defect-images

# Set permissions (Linux/Mac)
chmod 755 apps/*/uploads/defect-images
```

### Environment Variables
No additional variables required - uses local storage.

### Production Considerations
1. **Storage**: Consider cloud storage (S3, Azure Blob) for production
2. **CDN**: Serve images via CDN for better performance
3. **Compression**: Add image compression before upload
4. **Backup**: Include uploads folder in backup strategy

## 📝 Usage Example

### QC Inspector Workflow

1. **Open QC Form**: Click "QC" button on pending inspection
2. **Fill Quantities**: Input passed/failed quantities
3. **Select Defect Type**: Check defect from list
4. **Take Photo**: 
   - Click camera icon 📸
   - Take photo of defect
   - Photo appears as thumbnail
5. **Add More Photos**: 
   - Click upload icon 📤
   - Select multiple photos from gallery
   - All photos show as thumbnails
6. **Remove Wrong Photo**: Click × on thumbnail
7. **Submit Form**: Photos automatically uploaded with defect data
8. **View Result**: Photos visible in inspection detail

## 🔄 Future Enhancements

### Planned Features
- [ ] Image compression before upload
- [ ] Draw/annotate on photos
- [ ] Photo comparison (before/after)
- [ ] Bulk photo download
- [ ] Photo gallery view
- [ ] Cloud storage integration (S3)

### Known Limitations
- Max 10 photos per defect
- Local storage only (no cloud)
- No image editing
- No video support

## 📚 Related Documentation
- `QC_INSPECTION_FLOW.md` - Overall QC inspection process
- `DEFECT_BREAKDOWN_IMPLEMENTATION.md` - Defect breakdown feature
- `API_ENDPOINTS_REFERENCE.md` - API documentation

## ✅ Implementation Complete

**Date**: December 9, 2024  
**Status**: ✅ Ready for Testing  
**Backend**: Factory 1 & Factory 2  
**Frontend**: QC Inspections Page  
**Database**: Column `image_urls` ready  

---

**Note**: Fitur ini meningkatkan dokumentasi QC dengan bukti visual, memudahkan analisis root cause dan komunikasi antar tim.
