import React, { useState } from 'react';
import { Form, Input, InputNumber, Select, Button, Space, Divider, Tag, Alert, Spin } from 'antd';
import { CheckCircle as CheckCircleOutlined, Warning as WarningOutlined } from '@mui/icons-material';
import { LoadingOutlined } from '@ant-design/icons';
import { bomService } from '../../services';

const { Option } = Select;
const { TextArea } = Input;

const AssemblyOrderForm = ({ materials, products = [], onSubmit, onCancel }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [loadingBOM, setLoadingBOM] = useState(false);
  const [selectedUpper, setSelectedUpper] = useState(null);
  const [selectedBottom, setSelectedBottom] = useState(null);
  const [quantity, setQuantity] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productBOM, setProductBOM] = useState(null);

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      await onSubmit(values);
      form.resetFields();
      setSelectedUpper(null);
      setSelectedBottom(null);
      setQuantity(0);
      setSelectedProduct(null);
      setProductBOM(null);
    } catch (error) {
      console.error('Error submitting form:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleProductChange = async (productId) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setSelectedProduct(product);
      setProductBOM(null); // Reset BOM
      setSelectedUpper(null); // Reset upper
      setSelectedBottom(null); // Reset bottom
      
      // Auto-fill SKU dan nama produk
      form.setFieldsValue({
        final_product_sku: product.sku,
        final_product_name: product.name
      });

      // Fetch BOM untuk produk ini
      setLoadingBOM(true);
      try {
        const response = await bomService.getBOMs({ 
          product_id: productId,
          limit: 1 
        });
        
        console.log('=== BOM RESPONSE ===');
        console.log('Full response:', response);
        console.log('Response data:', response.data);
        
        if (response.data && response.data.length > 0) {
          const bom = response.data[0];
          setProductBOM(bom);
          console.log('BOM object:', bom);
          console.log('BOM materials:', bom.materials);
          console.log('All materials in form:', materials);
          
          // Auto-select upper dan bottom dari BOM
          if (bom.materials && bom.materials.length > 0) {
            console.log('Processing BOM materials...');
            
            // Cari upper (Semi-Finished Transfer)
            const upperMaterial = bom.materials.find(m => {
              console.log('Checking material:', m);
              const material = materials.find(mat => 
                mat.id === m.material_id || mat.sku === m.sku
              );
              console.log('Found material in materials list:', material);
              return material && material.category === 'Semi-Finished Transfer';
            });
            
            console.log('Upper material from BOM:', upperMaterial);
            
            // Cari bottom (bottom_component atau material lainnya)
            const bottomMaterial = bom.materials.find(m => {
              const material = materials.find(mat => 
                mat.id === m.material_id || mat.sku === m.sku
              );
              return material && (
                material.category === 'bottom_component' ||
                material.name?.toLowerCase().includes('bottom') ||
                material.name?.toLowerCase().includes('sol')
              );
            });
            
            // Auto-fill form
            if (upperMaterial) {
              const upper = materials.find(m => 
                m.id === upperMaterial.material_id || m.sku === upperMaterial.sku
              );
              if (upper) {
                form.setFieldsValue({ upper_source_id: upper.id });
                setSelectedUpper(upper);
              }
            }
            
            if (bottomMaterial) {
              const bottom = materials.find(m => 
                m.id === bottomMaterial.material_id || m.sku === bottomMaterial.sku
              );
              if (bottom) {
                form.setFieldsValue({ bottom_source_id: bottom.id });
                setSelectedBottom(bottom);
              }
            }
          }
        } else {
          console.warn('No BOM found for product:', product.sku);
        }
      } catch (error) {
        console.error('Error fetching BOM:', error);
      } finally {
        setLoadingBOM(false);
      }
    }
  };

  // Filter upper materials dari raw_materials dengan category Semi-Finished Transfer
  // Jika ada BOM, filter hanya material yang ada di BOM
  const upperMaterials = materials.filter(m => {
    const isSemiFinished = m.category === 'Semi-Finished Transfer';
    
    if (!productBOM || !productBOM.materials) {
      return isSemiFinished;
    }
    
    // Filter berdasarkan BOM materials
    const isInBOM = productBOM.materials.some(bomMaterial => 
      bomMaterial.material_id === m.id || 
      bomMaterial.sku === m.sku
    );
    
    return isSemiFinished && isInBOM;
  });
  
  // Filter produk finished untuk pilihan produk akhir
  // Hanya produk yang dibuat manual di F2, BUKAN import dari F1
  const finishedProducts = products.filter(p => {
    // Harus finished product
    if (p.product_type !== 'finished') return false;
    
    // SKU dari F2 dimulai dengan FG- atau SANDAL-
    // Exclude produk dengan category 'Transferred' (dari F1)
    const isF2Product = 
      (p.sku?.startsWith('FG-') || p.sku?.startsWith('SANDAL-')) &&
      p.category !== 'Transferred'; // Exclude transferred from F1
    
    return isF2Product;
  });
  
  // Filter bottom materials dari raw_materials
  // Jika ada BOM, filter hanya material yang ada di BOM
  const bottomMaterials = materials.filter(m => {
    const isBottomMaterial = 
      m.category === 'bottom_component' || 
      m.name?.toLowerCase().includes('bottom') ||
      m.name?.toLowerCase().includes('sol') ||
      m.sku?.toLowerCase().includes('bottom');
    
    if (!productBOM || !productBOM.materials) {
      return isBottomMaterial;
    }
    
    // Filter berdasarkan BOM materials
    const isInBOM = productBOM.materials.some(bomMaterial => 
      bomMaterial.material_id === m.id || 
      bomMaterial.sku === m.sku
    );
    
    return isBottomMaterial && isInBOM;
  });


  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleSubmit}
      autoComplete="off"
    >
      <Form.Item
        label="Pilih Produk Akhir"
        name="product_id"
        rules={[
          { required: true, message: 'Produk harus dipilih' }
        ]}
      >
        <Select
          showSearch
          placeholder="Pilih produk yang akan dirakit"
          optionFilterProp="children"
          onChange={handleProductChange}
          filterOption={(input, option) =>
            option.children.toLowerCase().includes(input.toLowerCase())
          }
        >
          {finishedProducts.map(product => (
            <Option key={product.id} value={product.id}>
              {product.sku} - {product.name}
            </Option>
          ))}
        </Select>
      </Form.Item>

      {selectedProduct && (
        <>
          {loadingBOM ? (
            <Alert
              message={<><Spin indicator={<LoadingOutlined spin />} size="small" /> Memuat BOM produk...</>}
              type="info"
              showIcon={false}
              style={{ marginBottom: 16 }}
            />
          ) : (
            <Alert
              message="Informasi Produk"
              description={
                <div>
                  <p><strong>SKU:</strong> {selectedProduct.sku}</p>
                  <p><strong>Nama:</strong> {selectedProduct.name}</p>
                  <p><strong>Stok Saat Ini:</strong> {selectedProduct.stock || 0} {selectedProduct.unit || 'pcs'}</p>
                  {productBOM ? (
                    <p style={{ marginBottom: 0 }}>
                      <strong>BOM:</strong> {productBOM.materials?.length || 0} material terdaftar
                    </p>
                  ) : (
                    <p style={{ marginBottom: 0, color: '#faad14' }}>
                      <WarningOutlined /> Tidak ada BOM untuk produk ini
                    </p>
                  )}
                </div>
              }
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}
        </>
      )}

      <Form.Item
        label="SKU Produk Akhir"
        name="final_product_sku"
        hidden
      >
        <Input disabled />
      </Form.Item>

      <Form.Item
        label="Nama Produk Akhir"
        name="final_product_name"
        hidden
      >
        <Input disabled />
      </Form.Item>

      <Divider>Komponen Perakitan</Divider>

      {!selectedProduct && (
        <Alert
          message="Pilih Produk Akhir Terlebih Dahulu"
          description="Silakan pilih produk akhir yang akan dirakit sebelum memilih komponen."
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Form.Item
        label="Upper (Bagian Atas)"
        name="upper_source_id"
        rules={[
          { required: true, message: 'Upper harus dipilih' }
        ]}
      >
        <Select
          showSearch
          placeholder={selectedProduct ? "Pilih upper dari stok" : "Pilih produk akhir terlebih dahulu"}
          optionFilterProp="children"
          disabled={!selectedProduct}
          onChange={(value) => {
            const material = upperMaterials.find(m => m.id === value);
            setSelectedUpper(material);
          }}
          filterOption={(input, option) =>
            option.children.toLowerCase().includes(input.toLowerCase())
          }
        >
          {upperMaterials.map(material => (
            <Option key={material.id} value={material.id}>
              {material.sku} - {material.name} 
              <Tag 
                color={material.stock > 0 ? 'green' : 'red'} 
                style={{ marginLeft: 8 }}
                icon={material.stock > 0 ? <CheckCircleOutlined /> : <WarningOutlined />}
              >
                Stok: {material.stock || 0}
              </Tag>
            </Option>
          ))}
        </Select>
      </Form.Item>

      {selectedUpper && (
        <Alert
          message={`Stok Upper Tersedia: ${selectedUpper.stock || 0} ${selectedUpper.unit || 'pcs'}`}
          type={selectedUpper.stock > 0 ? 'info' : 'warning'}
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Form.Item
        label="Bottom/Sol (Bagian Bawah)"
        name="bottom_source_id"
        rules={[
          { required: true, message: 'Bottom harus dipilih' }
        ]}
      >
        <Select
          showSearch
          placeholder={selectedProduct ? "Pilih bottom dari stok" : "Pilih produk akhir terlebih dahulu"}
          optionFilterProp="children"
          disabled={!selectedProduct}
          onChange={(value) => {
            const material = bottomMaterials.find(m => m.id === value);
            setSelectedBottom(material);
          }}
          filterOption={(input, option) =>
            option.children.toLowerCase().includes(input.toLowerCase())
          }
        >
          {bottomMaterials.map(material => (
            <Option key={material.id} value={material.id}>
              {material.sku} - {material.name}
              <Tag 
                color={material.stock > 0 ? 'green' : 'red'} 
                style={{ marginLeft: 8 }}
                icon={material.stock > 0 ? <CheckCircleOutlined /> : <WarningOutlined />}
              >
                Stok: {material.stock || 0}
              </Tag>
            </Option>
          ))}
        </Select>
      </Form.Item>

      {selectedBottom && (
        <Alert
          message={`Stok Bottom Tersedia: ${selectedBottom.stock || 0} ${selectedBottom.unit || 'kg'}`}
          type={selectedBottom.stock > 0 ? 'info' : 'warning'}
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Form.Item
        label="Jumlah Produksi"
        name="quantity"
        rules={[
          { required: true, message: 'Jumlah harus diisi' },
          { type: 'number', min: 1, message: 'Jumlah minimal 1' }
        ]}
      >
        <InputNumber
          min={1}
          style={{ width: '100%' }}
          placeholder="Masukkan jumlah yang akan dirakit"
          onChange={(value) => setQuantity(value)}
        />
      </Form.Item>

      {quantity > 0 && (selectedUpper || selectedBottom) && (
        <>
          {selectedUpper && quantity > selectedUpper.stock && (
            <Alert
              message="Peringatan: Stok Upper Tidak Cukup!"
              description={`Anda memerlukan ${quantity} unit, tetapi stok hanya ${selectedUpper.stock || 0} unit.`}
              type="error"
              showIcon
              icon={<WarningOutlined />}
              style={{ marginBottom: 16 }}
            />
          )}
          {selectedBottom && quantity > selectedBottom.stock && (
            <Alert
              message="Peringatan: Stok Bottom Tidak Cukup!"
              description={`Anda memerlukan ${quantity} kg, tetapi stok hanya ${selectedBottom.stock || 0} kg.`}
              type="error"
              showIcon
              icon={<WarningOutlined />}
              style={{ marginBottom: 16 }}
            />
          )}
          {selectedUpper && selectedBottom && quantity <= selectedUpper.stock && quantity <= selectedBottom.stock && (
            <Alert
              message="Stok Mencukupi"
              description="Semua material tersedia untuk perakitan."
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              style={{ marginBottom: 16 }}
            />
          )}
        </>
      )}

      <Form.Item
        label="Catatan"
        name="notes"
      >
        <TextArea 
          rows={3} 
          placeholder="Catatan tambahan (opsional)"
        />
      </Form.Item>

      <Form.Item style={{ marginBottom: 0 }}>
        <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
          <Button onClick={onCancel}>
            Batal
          </Button>
          <Button type="primary" htmlType="submit" loading={loading}>
            Buat Perakitan
          </Button>
        </Space>
      </Form.Item>
    </Form>
  );
};

export default AssemblyOrderForm;
