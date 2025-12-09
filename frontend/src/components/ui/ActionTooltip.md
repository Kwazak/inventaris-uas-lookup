# ActionTooltip Component

Komponen reusable untuk menampilkan tooltip pada tombol aksi di seluruh aplikasi.

## Lokasi
`frontend/src/components/ui/ActionTooltip.jsx`

## Import
```jsx
import { ActionTooltip } from '../../components/ui';
```

## Penggunaan

### Basic Usage
```jsx
<ActionTooltip title="Edit">
  <Button 
    type="primary" 
    icon={<EditOutlined />} 
    onClick={handleEdit}
  />
</ActionTooltip>
```

### Dengan Placement
```jsx
<ActionTooltip title="Delete" placement="left">
  <Button 
    danger
    icon={<DeleteOutlined />} 
    onClick={handleDelete}
  />
</ActionTooltip>
```

## Props

| Prop | Type | Default | Deskripsi |
|------|------|---------|-----------|
| title | string | - | Teks yang ditampilkan pada tooltip |
| placement | string | 'top' | Posisi tooltip ('top', 'left', 'right', 'bottom') |
| children | ReactNode | - | Element yang dibungkus (biasanya Button) |

## File yang Menggunakan

### Halaman Inventori
- `Products.jsx` - Tombol edit produk
- `Materials.jsx` - Tombol edit bahan baku
- `SemiFinishedGoods.jsx` - Tombol edit barang setengah jadi

### Halaman Manajemen
- `Suppliers.jsx` - Tombol edit pemasok
- `Customer.jsx` - Tombol edit pelanggan
- `BOM.jsx` - Tombol edit BOM (main & nested table)

### Halaman Transaksi
- `PurchaseOrders.jsx` - Tombol edit purchase order
- `SalesOrders.jsx` - Tombol edit sales order
- `WorkOrder.jsx` - Tombol edit work order

### Halaman QC
- `QCStandards.jsx` - Tombol edit & hapus standar QC
- `QCInspections.jsx` - Tombol edit inspeksi QC (sudah ada sebelumnya)

### Halaman User & Admin
- `UserManagement.jsx` - Tombol edit user
- `AdminManagement.jsx` - Tombol edit user & role
- `RoleManagement.jsx` - Tombol edit role
- `RoleAndPermissionManagement.jsx` - Tombol edit role

## Keuntungan

1. **Konsistensi** - Semua tooltip menggunakan styling yang sama
2. **Maintainability** - Perubahan tooltip dapat dilakukan di satu tempat
3. **Reusability** - Dapat digunakan di berbagai halaman dengan mudah
4. **Performance** - Tidak perlu import Tooltip dari antd di setiap file

## Catatan

- Komponen ini mem-wrap Tooltip dari Ant Design
- Mendukung semua props dari Tooltip Ant Design melalui spread operator
- Placement default adalah 'top', bisa disesuaikan sesuai kebutuhan
