# Export Functionality Guide

Export button telah ditambahkan ke aplikasi Factory Inventory System untuk memungkinkan export data ke format CSV dan PDF.

## Komponen yang Tersedia

### 1. ExportButton Component
Location: `frontend/src/components/common/ExportButton.jsx`

Komponen reusable untuk menambahkan export functionality ke halaman manapun.

### 2. Export Utilities
Location: `frontend/src/utils/exportUtils.js`

Berisi fungsi helper untuk export:
- `exportToCSV()` - Export data ke CSV
- `exportToPDF()` - Export data ke PDF  
- `formatNumber()` - Format number untuk export
- `formatDate()` - Format date untuk export
- `formatDateTime()` - Format datetime untuk export
- `formatCurrency()` - Format currency untuk export

## Cara Menggunakan ExportButton

### Import Component

```jsx
import ExportButton from '../../components/common/ExportButton';
```

### Basic Usage

```jsx
<ExportButton
  data={yourData}
  filename="export_filename"
  title="Document Title"
  columns={[
    { key: 'id', header: 'ID' },
    { key: 'name', header: 'Name' },
    { key: 'qty', header: 'Quantity' }
  ]}
/>
```

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `data` | Array | Yes | Array of objects to export |
| `filename` | String | Yes | Base filename (without extension) |
| `title` | String | Yes | Title for PDF document |
| `columns` | Array | Yes | Column definitions [{key, header}] |
| `pdfOptions` | Object | No | PDF customization options |
| `disabled` | Boolean | No | Disable button (default: false) |
| `type` | String | No | Button type (default: 'default') |
| `size` | String | No | Button size (default: 'middle') |

### PDF Options

```jsx
pdfOptions={{
  orientation: 'landscape', // or 'portrait'
  pageSize: 'a4', // or 'letter', 'a3'
  fontSize: 8,
  headerColor: [41, 128, 185], // RGB array
  showFooter: true
}}
```

## Contoh Implementasi

### Halaman dengan Table

```jsx
import React, { useState, useEffect } from 'react';
import { Table, Card } from 'antd';
import ExportButton from '../../components/common/ExportButton';

const MyPage = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id' },
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'Qty', dataIndex: 'qty', key: 'qty' }
  ];

  const exportColumns = [
    { key: 'id', header: 'ID' },
    { key: 'name', header: 'Name' },
    { key: 'qty', header: 'Quantity' }
  ];

  return (
    <Card
      title="My Data"
      extra={
        <ExportButton
          data={data}
          filename="my_data"
          title="My Data Report"
          columns={exportColumns}
          disabled={loading || data.length === 0}
        />
      }
    >
      <Table
        columns={columns}
        dataSource={data}
        loading={loading}
      />
    </Card>
  );
};
```

### Dengan Multiple Buttons

```jsx
<Space>
  <ExportButton
    data={data}
    filename="export"
    title="Report"
    columns={exportColumns}
  />
  <Button type="primary" onClick={handleRefresh}>
    Refresh
  </Button>
</Space>
```

## Halaman yang Sudah Ditambahkan Export

✅ Returns Management
- Tab: Returns from F2
- Tab: Return to Supplier

## Halaman yang Perlu Ditambahkan Export

Tambahkan ExportButton ke halaman-halaman berikut:

### Inventory Management
- [ ] Materials
- [ ] Products  
- [ ] BOM (Bill of Materials)
- [ ] Suppliers
- [ ] Customers (if enabled)

### Transactions
- [ ] Purchase Orders
- [ ] Sales Orders (if enabled)
- [ ] Work Orders
- [ ] Stock Movements
- [ ] Inter-Factory Transfers

### Quality Control
- [ ] QC Standards
- [ ] QC Inspections - Materials
- [ ] QC Inspections - Products
- [ ] QC Inspections - Semi-Finished

### Reports (if exists)
- [ ] Stock Report
- [ ] Production Report
- [ ] QC Report

## Format Data untuk Export

### Data dengan Nested Objects

Jika data memiliki nested objects, flatten terlebih dahulu:

```jsx
const exportData = data.map(item => ({
  id: item.id,
  name: item.name,
  supplier_name: item.supplier?.name || '-',
  created_date: new Date(item.created_at).toLocaleDateString()
}));
```

### Data dengan Special Formatting

```jsx
import { formatNumber, formatCurrency, formatDate } from '../../utils/exportUtils';

const exportData = data.map(item => ({
  ...item,
  qty: formatNumber(item.qty),
  price: formatCurrency(item.price),
  date: formatDate(item.date)
}));
```

## Tips

1. **Column Order**: Urutkan columns sesuai prioritas yang ingin ditampilkan
2. **Large Data**: Untuk data besar (>1000 rows), consider pagination atau filter
3. **File Naming**: Gunakan nama file yang deskriptif dan include timestamp
4. **Disable State**: Disable button saat loading atau tidak ada data
5. **PDF Orientation**: Gunakan 'landscape' untuk table dengan banyak kolom

## Troubleshooting

### Export button tidak muncul
- Pastikan import ExportButton sudah benar
- Check console untuk error messages

### CSV format tidak benar
- Pastikan data adalah array of objects
- Check column keys match data keys

### PDF tidak generate
- Check console untuk error
- Verify jspdf dan jspdf-autotable terinstall
- Pastikan columns definition benar

### Data tidak sesuai
- Flatten nested objects terlebih dahulu
- Format data sebelum pass ke ExportButton

## Dependencies

```json
{
  "jspdf": "^2.5.1",
  "jspdf-autotable": "^3.8.2"
}
```

Sudah terinstall di: `frontend/package.json`
