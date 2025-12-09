# Fitur Supplier Materials

## Overview
Fitur ini memungkinkan user untuk mengelola relasi antara supplier dan material yang mereka supply, termasuk informasi harga, lead time, dan minimum order quantity.

## Database Schema

### Table: `supplier_materials`
```sql
CREATE TABLE supplier_materials (
  id INT PRIMARY KEY AUTO_INCREMENT,
  supplier_id INT NOT NULL,
  material_id INT NOT NULL,
  price DECIMAL(15,2),
  currency VARCHAR(10) DEFAULT 'IDR',
  lead_time_days INT,
  minimum_order_qty DECIMAL(10,2),
  notes TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
  FOREIGN KEY (material_id) REFERENCES raw_materials(id),
  UNIQUE KEY (supplier_id, material_id)
);
```

## API Endpoints

### 1. Get Supplier Materials
```
GET /api/suppliers/:id/materials
```
Response:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "supplier_id": 1,
      "material_id": 1,
      "material_name": "Kulit Sapi Premium",
      "sku": "F1-KULIT-001",
      "price": 250000,
      "currency": "IDR",
      "lead_time_days": 7,
      "minimum_order_qty": 10,
      "unit": "m2"
    }
  ]
}
```

### 2. Add Materials to Supplier
```
POST /api/suppliers/:id/materials
```
Request Body:
```json
{
  "materials": [
    {
      "material_id": 1,
      "price": 250000,
      "currency": "IDR",
      "lead_time_days": 7,
      "minimum_order_qty": 10,
      "notes": "Premium quality"
    }
  ]
}
```

### 3. Update Supplier Material
```
PUT /api/suppliers/:id/materials/:materialId
```
Request Body:
```json
{
  "price": 260000,
  "lead_time_days": 5
}
```

### 4. Remove Material from Supplier
```
DELETE /api/suppliers/:id/materials/:materialId
```

## Frontend Usage

### 1. Create Supplier with Materials
```jsx
import SupplierMaterialsForm from '../../components/forms/SupplierMaterialsForm';

<SupplierMaterialsForm
  form={form}
  initialValues={null}
  allMaterials={materials}
  onSubmit={handleSubmit}
  onCancel={handleCancel}
  isEdit={false}
/>
```

### 2. Use Service
```javascript
import { supplierService } from '../../services';

// Get materials
const materials = await supplierService.getMaterials(supplierId);

// Add materials
await supplierService.addMaterials(supplierId, {
  materials: [
    { material_id: 1, price: 250000, lead_time_days: 7 }
  ]
});
```

## Migration

Run migration to create table:
```bash
# Via API (recommended)
node test-supplier-materials-migration.js

# Direct SQL (if needed)
mysql -u root -p factory1_inventory < backend/migrations/add_supplier_materials_table.sql
```

## Benefits

1. **Simplified PO Creation**: User tinggal pilih supplier dan akan melihat material yang mereka supply
2. **Price Tracking**: Harga material per supplier tersimpan untuk referensi
3. **Lead Time Management**: Informasi lead time membantu planning procurement
4. **Multi-Material Support**: Bisa add multiple materials sekaligus saat create supplier

## Next Steps

1. Restart backend: `cd apps/factory1-backend && npm start`
2. Run migration: `node test-supplier-materials-migration.js`
3. Update Suppliers page untuk gunakan SupplierMaterialsForm
4. Update PO form untuk auto-load materials dari supplier yang dipilih
