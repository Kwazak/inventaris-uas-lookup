import React, { useRef } from 'react';
import { Modal, Button, Space } from 'antd';
import { Description as FileTextOutlined, Print as PrinterOutlined } from '@mui/icons-material';

/**
 * SuratJalanModal - Komponen untuk menampilkan dan mencetak Surat Jalan
 * Format sesuai dengan standar CV. Pan Asia Chemical
 * Tampilan langsung preview seperti BPB
 */
const SuratJalanModal = ({
  visible,
  onClose,
  data,
  documentNumber,
  documentType = 'delivery-note', // 'delivery-note', 'inter-factory', 'supplier-return'
  sender,
  recipient,
  companyName = 'CV. PAN ASIA CHEMICAL'
}) => {
  const printRef = useRef(null);

  if (!data) return null;

  // Format date
  const formatDate = (date) => {
    if (!date) return '-';
    const d = new Date(date);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  };

  // Generate SJ number
  const generateSJNumber = () => {
    const date = new Date();
    const month = date.getMonth() + 1;
    const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    return `SJ/${romanMonths[month - 1]}/UFPR`;
  };

  const getDocumentTitle = () => {
    switch (documentType) {
      case 'inter-factory':
        return 'SURAT JALAN TRANSFER ANTAR PABRIK';
      case 'supplier-return':
        return 'SURAT JALAN RETUR KE SUPPLIER';
      default:
        return 'SURAT JALAN';
    }
  };

  // Get items
  const getItems = () => {
    if (data.items && Array.isArray(data.items)) {
      return data.items;
    }
    return [{
      kode: data.material_sku || data.itemSku || data.item_sku || '-',
      nama: data.material_name || data.product_name || data.itemName || data.item_name || '-',
      sku: data.material_sku || data.itemSku || data.item_sku,
      itemType: data.itemType || data.item_type,
      satuan: data.unit || 'pcs',
      qty: data.quantity || 0
    }];
  };

  const items = getItems();
  
  // Get sender/recipient labels
  const senderLabel = sender?.label || data.from_factory || 'Pengirim';
  const recipientLabel = recipient?.label || recipient?.name || data.to_factory || data.supplier_name || 'Penerima';

  // Print Surat Jalan
  const handlePrint = () => {
    const printContent = printRef.current;
    const printWindow = window.open('', '_blank');
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${getDocumentTitle()} - ${documentNumber || data.documentNumber || generateSJNumber()}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: Arial, sans-serif; 
            padding: 20px;
            font-size: 12px;
            background: #fff;
          }
          .sj-container {
            width: 100%;
            max-width: 800px;
            margin: 0 auto;
            border: 1px solid #000;
            background: #e8f4f8;
          }
          .sj-header {
            padding: 10px 15px;
            border-bottom: 1px solid #000;
          }
          .company-name {
            font-weight: bold;
            font-size: 14px;
            margin-bottom: 5px;
          }
          .document-title {
            text-align: center;
            font-weight: bold;
            font-size: 16px;
            margin: 10px 0;
          }
          .header-info {
            display: flex;
            justify-content: space-between;
            margin-top: 10px;
          }
          .header-left, .header-right {
            width: 48%;
          }
          .info-row {
            display: flex;
            margin-bottom: 3px;
          }
          .info-label {
            width: 100px;
            font-weight: normal;
          }
          .pengirim-section {
            border-bottom: 1px solid #000;
            padding: 8px 15px;
            display: flex;
            justify-content: space-between;
          }
          .section-header {
            display: flex;
            border-bottom: 1px solid #000;
            font-weight: bold;
            font-size: 11px;
          }
          .section-header-left {
            width: 60%;
            text-align: center;
            padding: 5px;
            border-right: 1px solid #000;
          }
          .section-header-right {
            width: 40%;
            text-align: center;
            padding: 5px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th, td {
            border: 1px solid #000;
            padding: 5px 8px;
            text-align: left;
            font-size: 11px;
          }
          th {
            background: #d0e8f0;
            font-weight: bold;
            text-align: center;
          }
          .signature-section {
            display: flex;
            border-top: 1px solid #000;
            padding: 10px 15px;
          }
          .signature-box {
            flex: 1;
            text-align: center;
            min-height: 80px;
          }
          .signature-title {
            font-weight: bold;
            margin-bottom: 50px;
          }
          .signature-line {
            border-top: 1px solid #000;
            width: 80%;
            margin: 0 auto;
            padding-top: 5px;
          }
          .footer-note {
            padding: 5px 15px;
            font-size: 10px;
            border-top: 1px solid #000;
            display: flex;
            justify-content: space-between;
          }
          @media print {
            body { padding: 0; background: #fff; }
            .sj-container { border: 1px solid #000; }
          }
        </style>
      </head>
      <body>
        ${printContent.innerHTML}
      </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  return (
    <Modal
      title={
        <Space>
          <FileTextOutlined />
          <span>{getDocumentTitle()}</span>
        </Space>
      }
      open={visible}
      onCancel={onClose}
      width={900}
      footer={[
        <Button key="close" onClick={onClose}>
          Tutup
        </Button>,
        <Button 
          key="print" 
          type="primary" 
          icon={<PrinterOutlined />}
          onClick={handlePrint}
        >
          Cetak Surat Jalan
        </Button>
      ]}
    >
      <div ref={printRef}>
        <div className="sj-container" style={{
          border: '1px solid #000',
          background: '#e8f4f8',
          fontFamily: 'Arial, sans-serif',
          fontSize: '12px'
        }}>
          {/* Header */}
          <div style={{ padding: '10px 15px', borderBottom: '1px solid #000' }}>
            <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{companyName}</div>
            <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '16px', margin: '10px 0' }}>
              {getDocumentTitle()}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div style={{ width: '48%' }}>
                <div style={{ display: 'flex', marginBottom: '3px' }}>
                  <span style={{ width: '80px' }}>No. Ref</span>
                  <span>: ___________</span>
                </div>
                <div style={{ display: 'flex', marginBottom: '3px' }}>
                  <span style={{ width: '80px' }}>Tanggal Ref</span>
                  <span>: ___________</span>
                </div>
              </div>
              <div style={{ width: '48%', textAlign: 'right' }}>
                <div style={{ marginBottom: '3px' }}>
                  <span>Nomor : </span>
                  <strong>{documentNumber || data.documentNumber || generateSJNumber()}</strong>
                </div>
                <div>
                  <span>Tanggal : </span>
                  <strong>{formatDate(data.shippedAt || data.transfer_date || data.created_at || new Date())}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Pengirim/Penerima Section */}
          <div style={{ 
            borderBottom: '1px solid #000', 
            padding: '8px 15px',
            display: 'flex',
            justifyContent: 'space-between'
          }}>
            <div style={{ width: '48%' }}>
              <div style={{ display: 'flex', marginBottom: '3px' }}>
                <span style={{ width: '80px' }}>Pengirim</span>
                <span>: <strong>{senderLabel}</strong></span>
              </div>
              <div style={{ display: 'flex' }}>
                <span style={{ width: '80px' }}>No. SJ</span>
                <span>: <strong>{documentNumber || data.documentNumber || '-'}</strong></span>
              </div>
            </div>
            <div style={{ width: '48%' }}>
              <div style={{ display: 'flex', marginBottom: '3px' }}>
                <span style={{ width: '80px' }}>Penerima</span>
                <span>: <strong>{recipientLabel}</strong></span>
              </div>
              <div style={{ marginBottom: '3px' }}>
                <span>Dikirim Melalui : </span>
                <span style={{ display: 'inline-block', width: '15px', height: '15px', border: '1px solid #000', marginRight: '5px' }}></span>
                <span>Truk</span>
                <span style={{ display: 'inline-block', width: '15px', height: '15px', border: '1px solid #000', marginLeft: '15px', marginRight: '5px' }}></span>
                <span>No. Polisi ________</span>
              </div>
            </div>
          </div>

          {/* Table Header */}
          <div style={{ 
            display: 'flex', 
            borderBottom: '1px solid #000',
            fontWeight: 'bold',
            fontSize: '11px'
          }}>
            <div style={{ 
              width: '60%', 
              textAlign: 'center', 
              padding: '5px',
              borderRight: '1px solid #000'
            }}>
              Diisi Oleh Pengirim
            </div>
            <div style={{ 
              width: '40%', 
              textAlign: 'center', 
              padding: '5px'
            }}>
              Diisi Oleh Penerima
            </div>
          </div>

          {/* Table */}
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#d0e8f0' }}>
                <th style={{ border: '1px solid #000', padding: '5px', width: '10%' }}>Kode</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '40%' }}>Nama dan Spesifikasi Barang</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '10%' }}>Satuan</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '12%' }}>Jumlah Kirim</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '12%' }}>Jumlah Terima</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '16%' }}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index}>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>{item.kode || item.sku || item.material_sku || item.itemSku || '-'}</td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>
                    <div><strong>{item.nama || item.material_name || item.itemName || item.product_name || '-'}</strong></div>
                    {(item.sku || item.material_sku || item.itemSku) && (
                      <div style={{ fontSize: '10px', color: '#666' }}>SKU: {item.sku || item.material_sku || item.itemSku}</div>
                    )}
                    {(item.itemType || item.item_type) && (
                      <div style={{ fontSize: '10px', color: '#1890ff' }}>Type: {item.itemType || item.item_type}</div>
                    )}
                  </td>
                  <td style={{ border: '1px solid #000', padding: '5px', textAlign: 'center' }}>{item.satuan || item.unit || 'pcs'}</td>
                  <td style={{ border: '1px solid #000', padding: '5px', textAlign: 'center' }}>{item.qty || item.quantity || 0}</td>
                  <td style={{ border: '1px solid #000', padding: '5px', textAlign: 'center' }}></td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>{item.notes || item.reason || '-'}</td>
                </tr>
              ))}
              {/* Empty rows for manual entry */}
              {[...Array(Math.max(0, 5 - items.length))].map((_, index) => (
                <tr key={`empty-${index}`}>
                  <td style={{ border: '1px solid #000', padding: '5px', height: '25px' }}>&nbsp;</td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>&nbsp;</td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>&nbsp;</td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>&nbsp;</td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>&nbsp;</td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Catatan */}
          {(data.notes || data.reason || data.request_notes) && (
            <div style={{ 
              borderTop: '1px solid #000', 
              padding: '8px 15px',
              fontSize: '11px'
            }}>
              <strong>Catatan:</strong> {data.notes || data.reason || data.request_notes}
            </div>
          )}

          {/* Signature Section */}
          <div style={{ 
            display: 'flex', 
            borderTop: '1px solid #000',
            padding: '10px 15px'
          }}>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '60px' }}>Pengirim,</div>
              <div style={{ borderTop: '1px solid #000', width: '80%', margin: '0 auto', paddingTop: '5px' }}>
                (__________________)
              </div>
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '60px' }}>Pengemudi,</div>
              <div style={{ borderTop: '1px solid #000', width: '80%', margin: '0 auto', paddingTop: '5px' }}>
                (__________________)
              </div>
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '60px' }}>Penerima,</div>
              <div style={{ borderTop: '1px solid #000', width: '80%', margin: '0 auto', paddingTop: '5px' }}>
                (__________________)
              </div>
            </div>
          </div>

          {/* Footer */}
          <div style={{ 
            borderTop: '1px solid #000', 
            padding: '5px 15px', 
            fontSize: '10px',
            display: 'flex',
            justifyContent: 'space-between'
          }}>
            <span>PA/AB/LOG-01/</span>
            <span>SJ Asli : Penerima; Merah : Pengirim; Kuning : Arsip; Biru : Pengemudi</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default SuratJalanModal;
