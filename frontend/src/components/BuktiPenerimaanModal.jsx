import React, { useRef } from 'react';
import { Modal, Button, Space } from 'antd';
import { Description as FileTextOutlined, Print as PrinterOutlined } from '@mui/icons-material';

/**
 * BuktiPenerimaanModal - Komponen untuk menampilkan dan mencetak Bukti Penerimaan Barang (BPB)
 * Format sesuai dengan standar CV. Pan Asia Chemical
 * 
 * @param {boolean} visible - Status modal terbuka/tertutup
 * @param {function} onClose - Callback saat modal ditutup
 * @param {object} data - Data untuk BPB
 * @param {string} data.documentNumber - Nomor dokumen
 * @param {string} data.transferNumber - Nomor transfer/SJ
 * @param {Array} data.items - Array item yang diterima
 * @param {Date} data.receivedAt - Tanggal penerimaan
 * @param {object} sender - Info pengirim
 * @param {object} recipient - Info penerima
 */
const BuktiPenerimaanModal = ({
  visible,
  onClose,
  data,
  sender,
  recipient,
  companyName = 'CV. PAN ASIA CHEMICAL'
}) => {
  const printRef = useRef(null);

  // Format date for BPB
  const formatDate = (date) => {
    if (!date) return '-';
    const d = new Date(date);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  };

  // Generate BPB number
  const generateBPBNumber = () => {
    const date = new Date();
    const month = date.getMonth() + 1;
    // year is derived from date but only month is used for roman numeral
    const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    return `D3A/${romanMonths[month - 1]}/UFPR`;
  };

  // Print BPB
  const handlePrint = () => {
    const printContent = printRef.current;
    const printWindow = window.open('', '_blank');
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Bukti Penerimaan Barang - ${data?.documentNumber || generateBPBNumber()}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: Arial, sans-serif; 
            padding: 20px;
            font-size: 12px;
            background: #fff;
          }
          .bpb-container {
            width: 100%;
            max-width: 800px;
            margin: 0 auto;
            border: 1px solid #000;
            background: #f8e8f0;
          }
          .bpb-header {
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
          .info-value {
            flex: 1;
            border-bottom: 1px dotted #000;
            min-height: 18px;
          }
          .pemasok-section {
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
            padding: 8px 15px;
            display: flex;
            justify-content: space-between;
          }
          .pemasok-left, .pemasok-right {
            width: 48%;
          }
          .table-section {
            padding: 0;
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
            background: #f0d8e8;
            font-weight: bold;
            text-align: center;
          }
          .col-kode { width: 10%; }
          .col-nama { width: 35%; }
          .col-satuan { width: 10%; text-align: center; }
          .col-qty { width: 12%; text-align: center; }
          .col-harga { width: 15%; text-align: right; }
          .col-jumlah { width: 18%; text-align: right; }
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
          }
          .form-number {
            font-size: 10px;
            padding: 3px 15px;
          }
          @media print {
            body { padding: 0; background: #fff; }
            .bpb-container { border: 1px solid #000; }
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

  // Prepare items array
  const items = data?.items || [{
    kode: '-',
    nama: data?.itemName || '-',
    satuan: data?.unit || 'pcs',
    qty: data?.quantity || 0,
    harga: '-',
    jumlah: '-'
  }];

  return (
    <Modal
      title={
        <Space>
          <FileTextOutlined />
          <span>Bukti Penerimaan Barang (BPB)</span>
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
          Cetak BPB
        </Button>
      ]}
    >
      <div ref={printRef}>
        <div className="bpb-container" style={{
          border: '1px solid #000',
          background: '#f8e8f0',
          fontFamily: 'Arial, sans-serif',
          fontSize: '12px'
        }}>
          {/* Header */}
          <div style={{ padding: '10px 15px', borderBottom: '1px solid #000' }}>
            <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{companyName}</div>
            <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '16px', margin: '10px 0' }}>
              BUKTI PENERIMAAN BARANG
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div style={{ width: '48%' }}>
                <div style={{ display: 'flex', marginBottom: '3px' }}>
                  <span style={{ width: '80px' }}>No. PO</span>
                  <span>: ___________</span>
                </div>
                <div style={{ display: 'flex', marginBottom: '3px' }}>
                  <span style={{ width: '80px' }}>Tanggal PO</span>
                  <span>: ___________</span>
                </div>
              </div>
              <div style={{ width: '48%', textAlign: 'right' }}>
                <div style={{ marginBottom: '3px' }}>
                  <span>Nomor : </span>
                  <strong>{data?.bpbNumber || generateBPBNumber()}</strong>
                </div>
                <div>
                  <span>Tanggal : </span>
                  <strong>{formatDate(data?.receivedAt || new Date())}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Pemasok Section */}
          <div style={{ 
            borderBottom: '1px solid #000', 
            padding: '8px 15px',
            display: 'flex',
            justifyContent: 'space-between'
          }}>
            <div style={{ width: '48%' }}>
              <div style={{ display: 'flex', marginBottom: '3px' }}>
                <span style={{ width: '80px' }}>Pemasok</span>
                <span>: <strong>{sender?.label || 'Factory 1 - Manufacturing'}</strong></span>
              </div>
              <div style={{ display: 'flex' }}>
                <span style={{ width: '80px' }}>No. SJ (P)</span>
                <span>: <strong>{data?.transferNumber || data?.documentNumber || '-'}</strong></span>
              </div>
            </div>
            <div style={{ width: '48%' }}>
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
              Diisi Oleh Penerima
            </div>
            <div style={{ 
              width: '40%', 
              textAlign: 'center', 
              padding: '5px'
            }}>
              Diisi Oleh Bagian Akuntansi
            </div>
          </div>

          {/* Table */}
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f0d8e8' }}>
                <th style={{ border: '1px solid #000', padding: '5px', width: '10%' }}>Kode</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '35%' }}>Nama dan Spesifikasi Barang</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '10%' }}>Satuan</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '12%' }}>Banyaknya</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '15%' }}>Harga Satuan</th>
                <th style={{ border: '1px solid #000', padding: '5px', width: '18%' }}>Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index}>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>{item.kode || '-'}</td>
                  <td style={{ border: '1px solid #000', padding: '5px' }}>
                    <div><strong>{item.nama || item.itemName || '-'}</strong></div>
                    {item.sku && <div style={{ fontSize: '10px', color: '#666' }}>SKU: {item.sku}</div>}
                    {item.itemType && <div style={{ fontSize: '10px', color: '#666' }}>Type: {item.itemType}</div>}
                  </td>
                  <td style={{ border: '1px solid #000', padding: '5px', textAlign: 'center' }}>{item.satuan || item.unit || 'pcs'}</td>
                  <td style={{ border: '1px solid #000', padding: '5px', textAlign: 'center' }}>{item.qty || item.quantity || 0}</td>
                  <td style={{ border: '1px solid #000', padding: '5px', textAlign: 'right' }}>{item.harga || '-'}</td>
                  <td style={{ border: '1px solid #000', padding: '5px', textAlign: 'right' }}>{item.jumlah || '-'}</td>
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

          {/* Signature Section */}
          <div style={{ 
            display: 'flex', 
            borderTop: '1px solid #000',
            padding: '10px 15px'
          }}>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '60px' }}>Diterima Oleh,</div>
              <div style={{ borderTop: '1px solid #000', width: '80%', margin: '0 auto', paddingTop: '5px' }}>
                {recipient?.receiverName || '(__________________)'}
              </div>
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '60px' }}>Diketahui Oleh,</div>
              <div style={{ borderTop: '1px solid #000', width: '80%', margin: '0 auto', paddingTop: '5px' }}>
                (__________________)
              </div>
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '60px' }}>Dibukukan Oleh,</div>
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
            <span>PA/AB/GUD-03/</span>
            <span>BPB Asli : Akuntansi Umum; Merah : Pembelian; Kuning : Penerima; Biru : Gudang</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default BuktiPenerimaanModal;
