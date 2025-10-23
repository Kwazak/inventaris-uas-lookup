# 📋 Analisis Hubungan Data Form Inspeksi QC

## 🔄 Alur Data Form Inspeksi QC

### 1️⃣ **Field: Tipe Referensi** (`reference_type`)
**Pilihan:**
- `work_order` - Inspeksi hasil produksi (Work Order)
- `purchase_order` - Inspeksi barang masuk dari supplier (PO)
- `stock` - Inspeksi stok yang ada
- `other` - Inspeksi lainnya

**Hubungan:**
```
reference_type (pilihan user)
    ↓
    ├─ work_order → AUTO SET item_type = 'product'
    ├─ purchase_order → AUTO SET item_type = 'material'
    └─ stock/other → Manual pilih item_type
```

**Logic di Frontend:**
```javascript
if (reference_type === 'work_order') {
  // Work Order = Produk hasil produksi
  item_type = 'product' (DISABLED)
} else if (reference_type === 'purchase_order') {
  // Purchase Order = Bahan baku dari supplier
  item_type = 'material' (DISABLED)
} else {
  // Stock/Other = bisa pilih manual
  item_type = USER CHOICE (ENABLED)
}
```

---

### 2️⃣ **Field: Nomor Referensi** (`reference_number`)
**Auto-Generated Format:**
```
WO-20251021-0001   (untuk Work Order)
PO-20251021-0001   (untuk Purchase Order)
ST-20251021-0001   (untuk Stock)
OT-20251021-0001   (untuk Other)
```

**Hubungan:**
- TIDAK ada relasi foreign key ke tabel lain
- Hanya untuk display/tracking purposes
- User bisa edit manual
- Ada tombol refresh untuk re-generate

---

### 3️⃣ **Field: Tipe Item** (`item_type`)
**Pilihan:**
- `material` - Bahan Baku (dari tabel `materials`)
- `product` - Produk Jadi (dari tabel `products`)

**Hubungan:**
```
item_type (pilihan user atau auto dari reference_type)
    ↓
    ├─ 'material' → Dropdown load data dari tabel materials
    └─ 'product' → Dropdown load data dari tabel products
```

**State Management:**
```javascript
// Frontend state
const [selectedItemType, setSelectedItemType] = useState('material');
const [materials, setMaterials] = useState([]);
const [products, setProducts] = useState([]);

// Saat item_type berubah
handleItemTypeChange(value) {
  setSelectedItemType(value);
  setSelectedItemId(null);
  form.setFieldsValue({ 
    item_id: undefined,  // Reset pilihan item
    items: []            // Reset inspection items
  });
}
```

---

### 4️⃣ **Field: Pilih Material/Product** (`item_id`)
**Hubungan Relasi Database:**
```sql
-- Polymorphic Relationship (Manual)
qc_inspections.item_type = 'material'
qc_inspections.item_id → materials.id (FK tidak eksplisit)

qc_inspections.item_type = 'product'
qc_inspections.item_id → products.id (FK tidak eksplisit)
```

**Data yang Ditampilkan:**
```javascript
// Jika item_type = 'material'
<Select>
  {materials.map(m => (
    <Option value={m.id}>
      {m.sku} - {m.name}
      {/* Contoh: MTR-001 - Kain Cotton Premium */}
    </Option>
  ))}
</Select>

// Jika item_type = 'product'
<Select>
  {products.map(p => (
    <Option value={p.id}>
      {p.sku} - {p.name}
      {/* Contoh: PRD-001 - Kaos Polos Hitam */}
    </Option>
  ))}
</Select>
```

**API Call:**
```javascript
// Load materials
const fetchMaterials = async () => {
  const response = await materialService.getAllMaterials({ limit: 1000 });
  setMaterials(response.data.materials || []);
};

// Load products
const fetchProducts = async () => {
  const response = await productService.getAllProducts({ limit: 1000 });
  setProducts(response.data.products || []);
};
```

---

### 5️⃣ **Field: Standar QC** (`standard_id` per item)
**Hubungan Relasi Database:**
```sql
-- QC Standards juga polymorphic
qc_standards.item_type = 'material'
qc_standards.item_id → materials.id

qc_standards.item_type = 'product'
qc_standards.item_id → products.id
```

**Filter Otomatis:**
```javascript
// Saat user pilih item_id, load standar yang sesuai
fetchStandardsForItem = async () => {
  const response = await qcService.getAllStandards({
    item_type: selectedItemType,  // 'material' atau 'product'
    item_id: selectedItemId,      // ID yang dipilih user
    limit: 1000
  });
  setStandards(response.data.standards.filter(s => s.is_active));
};
```

**Contoh Data Standards:**
```javascript
{
  id: 1,
  standard_code: "STD-MTR-001",
  item_type: "material",
  item_id: 5,  // material_id = 5 (Kain Cotton)
  parameter_name: "Ketebalan",
  min_value: 0.8,
  max_value: 1.2,
  target_value: 1.0,
  unit: "mm"
}
```

---

### 6️⃣ **Field: Item Inspeksi** (Dynamic Form.List)
**Struktur Data Item:**
```javascript
{
  standard_id: 1,                    // FK ke qc_standards
  measured_value: 1.05,              // Nilai hasil pengukuran
  result: 'pass',                    // 'pass' atau 'fail'
  remarks: "Sesuai spesifikasi"      // Catatan
}
```

**Auto-populate dari Standard:**
```javascript
// Data yang dikirim ke backend
items: values.items.map(item => {
  const standard = standards.find(s => s.id === item.standard_id);
  
  return {
    standard_id: item.standard_id,
    parameter_name: standard.parameter_name,  // Auto dari standard
    measured_value: item.measured_value,      // Input user
    min_value: standard.min_value,            // Auto dari standard
    max_value: standard.max_value,            // Auto dari standard
    target_value: standard.target_value,      // Auto dari standard
    unit: standard.unit,                      // Auto dari standard
    result: item.result,                      // Input user
    remarks: item.remarks                     // Input user
  };
})
```

---

## 🗄️ Database Schema & Relasi

### **Table: qc_inspections** (Master)
```sql
CREATE TABLE qc_inspections (
  id INT PRIMARY KEY AUTO_INCREMENT,
  inspection_number VARCHAR(50) UNIQUE,      -- Auto: QC-20251021-0001
  inspection_date DATE,
  reference_type ENUM(...),                   -- work_order, purchase_order, stock, other
  reference_id INT,                           -- ID Work Order atau PO (optional)
  reference_number VARCHAR(50),               -- Display number
  
  -- Polymorphic relationship (manual)
  item_type ENUM('material', 'product'),     
  item_id INT,                                -- materials.id atau products.id
  
  batch_number VARCHAR(50),                   -- Auto: BATCH-20251021-001
  quantity_inspected DECIMAL(15,4),
  quantity_passed DECIMAL(15,4),
  quantity_failed DECIMAL(15,4),
  
  status ENUM('pending', 'passed', 'failed', 'partial'),
  approval_status ENUM('pending', 'approved', 'rejected'),
  
  inspector_id INT,                           -- users.id (auto dari session)
  approved_by INT,                            -- users.id
  
  notes TEXT
);
```

### **Table: qc_inspection_items** (Detail)
```sql
CREATE TABLE qc_inspection_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  inspection_id INT,                          -- qc_inspections.id (FK)
  standard_id INT,                            -- qc_standards.id (FK)
  
  -- Copy dari standard (untuk history)
  parameter_name VARCHAR(100),
  specification TEXT,
  min_value DECIMAL(15,4),
  max_value DECIMAL(15,4),
  target_value DECIMAL(15,4),
  unit VARCHAR(20),
  
  -- Input dari inspector
  measured_value DECIMAL(15,4),
  result ENUM('pass', 'fail'),
  remarks TEXT,
  
  FOREIGN KEY (inspection_id) REFERENCES qc_inspections(id),
  FOREIGN KEY (standard_id) REFERENCES qc_standards(id)
);
```

### **Table: qc_standards** (Master Standards)
```sql
CREATE TABLE qc_standards (
  id INT PRIMARY KEY AUTO_INCREMENT,
  standard_code VARCHAR(50) UNIQUE,           -- STD-MTR-001, STD-PRD-001
  
  -- Polymorphic relationship (manual)
  item_type ENUM('material', 'product'),
  item_id INT,                                -- materials.id atau products.id
  
  parameter_name VARCHAR(100),                -- "Ketebalan", "Warna", "Berat"
  specification TEXT,
  min_value DECIMAL(15,4),
  max_value DECIMAL(15,4),
  target_value DECIMAL(15,4),
  unit VARCHAR(20),                           -- "mm", "kg", "cm"
  
  test_method TEXT,
  sampling_size INT,
  is_active BOOLEAN DEFAULT TRUE
);
```

### **Table: materials** (Reference)
```sql
CREATE TABLE materials (
  id INT PRIMARY KEY,
  sku VARCHAR(50) UNIQUE,
  name VARCHAR(200),
  category VARCHAR(50),
  unit VARCHAR(20),
  stock DECIMAL(15,4)
);
```

### **Table: products** (Reference)
```sql
CREATE TABLE products (
  id INT PRIMARY KEY,
  sku VARCHAR(50) UNIQUE,
  name VARCHAR(200),
  category VARCHAR(50),
  unit_price DECIMAL(15,2),
  stock INT
);
```

---

## 🔗 Alur Lengkap Pengisian Form

### **Step 1: Pilih Tipe Referensi**
```
User pilih: reference_type = "work_order"
    ↓
Frontend auto set:
    - item_type = "product" (DISABLED)
    - reference_number = "WO-20251021-0001"
```

### **Step 2: Pilih Item**
```
item_type = "product"
    ↓
API Call: GET /api/products?limit=1000
    ↓
Dropdown populate:
    [
      { id: 1, sku: "PRD-001", name: "Kaos Polos Hitam" },
      { id: 2, sku: "PRD-002", name: "Kaos V-Neck Putih" }
    ]
    ↓
User pilih: item_id = 1
```

### **Step 3: Auto-Load Standards**
```
Trigger: onChange item_id
    ↓
API Call: GET /api/qc/standards?item_type=product&item_id=1
    ↓
Response:
    [
      { 
        id: 10, 
        standard_code: "STD-PRD-001",
        parameter_name: "Ukuran Lingkar Dada",
        min_value: 48,
        max_value: 52,
        target_value: 50,
        unit: "cm"
      },
      {
        id: 11,
        parameter_name: "Berat Kain",
        min_value: 180,
        max_value: 220,
        target_value: 200,
        unit: "gsm"
      }
    ]
    ↓
Dropdown "Standar QC" ter-populate dengan data di atas
```

### **Step 4: Input Item Inspeksi**
```
User klik "Tambah Item Inspeksi"
    ↓
User pilih standard_id = 10 (Ukuran Lingkar Dada)
    ↓
Frontend auto-populate:
    - parameter_name: "Ukuran Lingkar Dada"
    - min_value: 48
    - max_value: 52
    - unit: "cm"
    ↓
User input:
    - measured_value: 49.5 (hasil pengukuran)
    - result: "pass" (karena 48 ≤ 49.5 ≤ 52)
    - remarks: "Sesuai spesifikasi"
```

### **Step 5: Submit ke Backend**
```javascript
POST /api/qc/inspections
{
  inspection_date: "2025-10-21",
  reference_type: "work_order",
  reference_number: "WO-20251021-0001",
  item_type: "product",
  item_id: 1,  // Kaos Polos Hitam
  batch_number: "BATCH-20251021-001",
  quantity_inspected: 100,
  notes: "Produksi normal",
  
  items: [
    {
      standard_id: 10,
      parameter_name: "Ukuran Lingkar Dada",
      measured_value: 49.5,
      min_value: 48,
      max_value: 52,
      target_value: 50,
      unit: "cm",
      result: "pass",
      remarks: "Sesuai spesifikasi"
    },
    {
      standard_id: 11,
      parameter_name: "Berat Kain",
      measured_value: 205,
      min_value: 180,
      max_value: 220,
      target_value: 200,
      unit: "gsm",
      result: "pass",
      remarks: "OK"
    }
  ]
}
```

### **Step 6: Backend Processing**
```javascript
// 1. Generate inspection_number
inspection_number = "QC-20251021-0001"

// 2. Auto-detect inspector dari session
inspector_id = req.user.id

// 3. Calculate status dari items
if (all items pass) → status = "passed"
if (all items fail) → status = "failed"
if (mixed) → status = "partial"

// 4. Calculate quantities
quantity_passed = sum of passed items
quantity_failed = sum of failed items

// 5. Insert ke database dengan transaction
BEGIN TRANSACTION
  INSERT qc_inspections (...)
  INSERT qc_inspection_items (...)  // Multiple rows
COMMIT
```

---

## 📊 Summary Diagram Hubungan

```
┌─────────────────────────────────────────────────────────────────┐
│                    FORM INSPEKSI QC                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────┐    ┌──────────────────┐
│ reference_type   │───▶│ Auto Logic       │
│ (work_order/PO)  │    │ Set item_type    │
└──────────────────┘    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │   item_type      │
                    │ (material/product)│
                    └──────────────────┘
                              │
                 ┌────────────┴────────────┐
                 ▼                         ▼
        ┌────────────────┐        ┌────────────────┐
        │   materials    │        │   products     │
        │   (Table)      │        │   (Table)      │
        └────────────────┘        └────────────────┘
                 │                         │
                 └────────────┬────────────┘
                              ▼
                    ┌──────────────────┐
                    │     item_id      │
                    │   (User Select)  │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  qc_standards    │
                    │ (Auto Filter by  │
                    │ item_type+item_id)│
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  inspection_items│
                    │ (Dynamic Form.List)│
                    │                  │
                    │ - standard_id    │
                    │ - measured_value │
                    │ - result (auto)  │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │   SUBMIT         │
                    │   Backend        │
                    │   Processing     │
                    └──────────────────┘
```

---

## 🎯 Key Points

### ✅ Auto-Import Data:
1. **Material/Product List** → Load saat form dibuka
2. **QC Standards** → Filter otomatis saat pilih item
3. **Standard Details** → Auto-populate (min, max, unit)
4. **Inspection Number** → Auto-generate dari backend
5. **Inspector ID** → Auto dari user session

### ✅ User Input Required:
1. Reference Type & Number
2. Item Selection (material/product)
3. Batch Number (bisa auto-generate)
4. Quantity Inspected
5. Measured Values per parameter
6. Result (pass/fail)
7. Remarks (optional)

### ✅ Smart Logic:
- Work Order → Auto set Product
- Purchase Order → Auto set Material
- Standards auto-filter by item
- Status auto-calculate dari results
- Quantities auto-sum dari items

---

## 🔧 Rekomendasi Improvement

### 1. **Tambahkan Validation**
```javascript
// Auto-calculate result based on measured_value
const checkResult = (measured, min, max) => {
  if (measured >= min && measured <= max) {
    return 'pass';
  }
  return 'fail';
};
```

### 2. **Show Standard Info di Form**
```jsx
{/* Saat pilih standard, tampilkan range */}
<Alert>
  Target: {standard.target_value} {standard.unit}
  <br />
  Range: {standard.min_value} - {standard.max_value}
</Alert>
```

### 3. **Batch Number Auto-Generate**
```javascript
// Format: BATCH-YYYYMMDD-XXX
const generateBatchNumber = () => {
  const date = new Date().toISOString().slice(0,10).replace(/-/g,'');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `BATCH-${date}-${random}`;
};
```

### 4. **Link Reference ID**
```javascript
// Jika reference_type = work_order, dropdown Work Orders
// Auto-populate item dari WO
if (reference_type === 'work_order') {
  const wo = await getWorkOrder(reference_id);
  form.setFieldsValue({
    item_type: 'product',
    item_id: wo.product_id,
    batch_number: wo.batch_number,
    quantity_inspected: wo.quantity_produced
  });
}
```

---

**Created:** 2025-10-21  
**Feature:** QC Inspection System  
**Version:** 1.0
