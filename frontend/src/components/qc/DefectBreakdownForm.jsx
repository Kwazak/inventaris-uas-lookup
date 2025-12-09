import React, { useState, useEffect, useCallback } from 'react';
import { Modal, Checkbox, InputNumber, Select, Input, Button, Divider, Tag, Alert, Space, Typography, Upload, message } from 'antd';
import { Check as CheckOutlined, Warning as WarningOutlined, Add as PlusOutlined, FileUpload as UploadOutlined, Delete as DeleteOutlined } from '@mui/icons-material';
import api from '../../services/api';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

const DefectBreakdownForm = ({ 
  visible, 
  onCancel, 
  onSuccess,
  inspectionId,
  inspectionNumber,
  rejectedQty = 0,
  itemType = 'product', // material, semi_finished, or product
  existingDefects = [] // Defects yang sudah tersimpan
}) => {
  const [defectTypes, setDefectTypes] = useState({});
  const [selectedDefects, setSelectedDefects] = useState([]);
  const [customDefects, setCustomDefects] = useState([]); // User-added defects
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customDefectName, setCustomDefectName] = useState('');
  const [uploadedImages, setUploadedImages] = useState({}); // { defect_code: [file1, file2] }

  const fetchDefectTypes = useCallback(async () => {
    try {
      const response = await api.get('/qc/defect-types', {
        params: { item_type: itemType }
      });
      console.log('🔍 Defect Types Response for', itemType, ':', response);
      
      // Handle different response structures
      const types = response.data?.data || response.data || {};
      console.log('🔍 Final defect types:', types);
      setDefectTypes(types);
    } catch (error) {
      console.error('❌ Error fetching defect types:', error);
      message.error('Gagal mengambil daftar defect types');
    }
  }, [itemType]);

  // Fetch defect types on mount
  useEffect(() => {
    if (visible) {
      fetchDefectTypes();
      setShowCustomInput(false);
      setCustomDefectName('');
      setUploadedImages({});
    }
  }, [visible, itemType, fetchDefectTypes]);

  // Load existing defects SETELAH defectTypes di-fetch
  useEffect(() => {
    if (visible && Object.keys(defectTypes).length > 0) {
      if (existingDefects && existingDefects.length > 0) {
        console.log('🔍 Loading existing defects:', existingDefects);
        
        // Group defects by defect_type untuk menggabungkan yang duplikat
        const groupedDefects = {};
        
        existingDefects.forEach(d => {
          const key = d.defect_type;
          if (!groupedDefects[key]) {
            // Cari matching defect dari defectTypes berdasarkan name
            let matchedDefect = null;
            for (const category in defectTypes) {
              const found = defectTypes[category].find(dt => dt.name === d.defect_type);
              if (found) {
                matchedDefect = { category, ...found };
                break;
              }
            }
            
            groupedDefects[key] = {
              category: matchedDefect?.category || d.category || 'other',
              defect_type: d.defect_type,
              defect_code: matchedDefect?.code || d.defect_code || key.replace(/\s+/g, '_').toLowerCase(),
              description: matchedDefect?.description || d.description || '',
              quantity: 0,
              defect_category: d.defect_category || 'minor'
            };
          }
          // Parse quantity dengan benar - handle string dan number
          const qty = parseFloat(d.quantity) || 0;
          groupedDefects[key].quantity += qty;
        });
        
        const formattedDefects = Object.values(groupedDefects);
        console.log('✅ Formatted defects:', formattedDefects);
        setSelectedDefects(formattedDefects);
        setNotes(existingDefects[0]?.notes || '');
      } else {
        // Reset states jika tidak ada existing defects
        setSelectedDefects([]);
        setCustomDefects([]);
        setNotes('');
      }
    }
  }, [visible, defectTypes, existingDefects]);

  // Calculate total entered quantity (include custom defects)
  const allDefects = [...selectedDefects, ...customDefects];
  const totalEntered = allDefects.reduce((sum, d) => sum + (parseInt(d.quantity) || 0), 0);
  const isValidTotal = totalEntered === rejectedQty;

  // Add custom defect
  const handleAddCustomDefect = () => {
    if (!customDefectName.trim()) {
      Modal.warning({ title: 'Nama Defect Kosong', content: 'Masukkan nama defect terlebih dahulu' });
      return;
    }

    const newDefect = {
      category: 'other',
      defect_type: customDefectName,
      defect_code: `CUSTOM_${Date.now()}`,
      description: `Custom defect: ${customDefectName}`,
      quantity: 0,
      defect_category: 'minor'
    };

    setCustomDefects([...customDefects, newDefect]);
    setCustomDefectName('');
    setShowCustomInput(false);
  };

  // Toggle defect selection
  const handleDefectToggle = (category, defect, checked) => {
    if (checked) {
      setSelectedDefects([
        ...selectedDefects,
        {
          category,
          defect_type: defect.name,
          defect_code: defect.code,
          description: defect.description,
          quantity: 0,
          defect_category: 'minor' // default severity
        }
      ]);
    } else {
      setSelectedDefects(selectedDefects.filter(d => d.defect_code !== defect.code));
    }
  };

  // Update defect quantity (support both predefined and custom)
  const handleQuantityChange = (defectCode, value) => {
    setSelectedDefects(
      selectedDefects.map(d => 
        d.defect_code === defectCode 
          ? { ...d, quantity: value || 0 }
          : d
      )
    );
    setCustomDefects(
      customDefects.map(d => 
        d.defect_code === defectCode 
          ? { ...d, quantity: value || 0 }
          : d
      )
    );
  };

  // Update defect severity (support both predefined and custom)
  const handleSeverityChange = (defectCode, value) => {
    setSelectedDefects(
      selectedDefects.map(d => 
        d.defect_code === defectCode 
          ? { ...d, defect_category: value }
          : d
      )
    );
    setCustomDefects(
      customDefects.map(d => 
        d.defect_code === defectCode 
          ? { ...d, defect_category: value }
          : d
      )
    );
  };

  // Handle image upload
  const handleImageUpload = (defectCode, file) => {
    const isImage = file.type.startsWith('image/');
    if (!isImage) {
      message.error('Hanya file gambar yang diperbolehkan!');
      return false;
    }
    
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      message.error('Ukuran gambar maksimal 5MB!');
      return false;
    }

    setUploadedImages(prev => ({
      ...prev,
      [defectCode]: [...(prev[defectCode] || []), file]
    }));
    
    return false; // Prevent auto upload
  };

  // Remove uploaded image
  const handleRemoveImage = (defectCode, fileIndex) => {
    setUploadedImages(prev => ({
      ...prev,
      [defectCode]: (prev[defectCode] || []).filter((_, idx) => idx !== fileIndex)
    }));
  };

  // Submit defects
  const handleSubmit = async () => {
    if (!isValidTotal) {
      Modal.warning({
        title: 'Total Quantity Tidak Sesuai',
        content: `Total defect yang diinput (${totalEntered}) harus sama dengan jumlah rejected (${rejectedQty})`
      });
      return;
    }

    if (allDefects.length === 0) {
      Modal.warning({
        title: 'Tidak Ada Defect',
        content: 'Pilih minimal 1 jenis defect'
      });
      return;
    }

    setLoading(true);
    try {
      // Upload images first and get URLs
      const defectsWithImages = await Promise.all(
        allDefects.map(async (d) => {
          let imageUrls = [];
          const images = uploadedImages[d.defect_code] || [];
          
          if (images.length > 0) {
            try {
              const formData = new FormData();
              images.forEach(file => {
                formData.append('images', file.originFileObj || file);
              });
              
              const uploadRes = await api.post('/upload/defect-images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
              });
              
              console.log('Upload response:', uploadRes);
              
              // Axios interceptor already extracts .data, so uploadRes is the actual data
              // Response structure: { success: true, data: { urls: [...], count: 2 } }
              if (uploadRes?.data?.urls) {
                imageUrls = uploadRes.data.urls;
              } else if (uploadRes?.urls) {
                imageUrls = uploadRes.urls;
              } else if (Array.isArray(uploadRes)) {
                imageUrls = uploadRes;
              }
            } catch (uploadError) {
              console.error('Error uploading images for defect:', d.defect_type, uploadError);
              message.warning(`Gagal upload foto untuk ${d.defect_type}`);
            }
          }
          
          return {
            defect_type: d.defect_type,
            defect_category: d.defect_category,
            description: d.description,
            quantity: d.quantity,
            location: `Inspection ${inspectionNumber}`,
            image_urls: imageUrls.join(',')
          };
        })
      );

      await api.post('/qc/defects/batch', {
        inspection_id: inspectionId,
        defects: defectsWithImages,
        notes
      });

      message.success(`${allDefects.length} defect berhasil disimpan`);

      // Reset and close
      setSelectedDefects([]);
      setCustomDefects([]);
      setNotes('');
      setUploadedImages({});
      onSuccess();
    } catch (error) {
      console.error('Error saving defects:', error);
      Modal.error({
        title: 'Gagal',
        content: error.response?.data?.message || error.message || 'Gagal menyimpan defect'
      });
    } finally {
      setLoading(false);
    }
  };

  // Get category label
  const getCategoryLabel = (key) => {
    // Labels for raw material defects
    const materialLabels = {
      physical: '🔸 DEFECT FISIK',
      dimensional: '📏 DEFECT DIMENSI',
      visual: '👁️ DEFECT VISUAL',
      quality: '⭐ DEFECT KUALITAS',
      packaging: '📦 DEFECT KEMASAN',
      other: '📋 LAINNYA'
    };

    // Labels for finished product defects
    const productLabels = {
      upper: '🔸 UPPER DEFECT',
      sole: '👟 SOLE DEFECT',
      stitching: '🧵 STITCHING DEFECT',
      finishing: '✨ FINISHING DEFECT',
      sizing: '📏 SIZING DEFECT',
      assembly: '🔧 ASSEMBLY DEFECT',
      packaging: '📦 PACKAGING DEFECT',
      functional: '⚙️ FUNCTIONAL DEFECT',
      other: '📋 OTHER DEFECT'
    };

    // Use appropriate labels based on item type
    const labels = itemType === 'material' ? materialLabels : productLabels;
    return labels[key] || key.toUpperCase();
  };

  // Get severity color
  const getSeverityColor = (severity) => {
    const colors = {
      critical: 'red',
      major: 'orange',
      minor: 'blue'
    };
    return colors[severity] || 'default';
  };

  return (
    <Modal
      title={
        <div>
          <div style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8 }}>
            DEFECT BREAKDOWN - Inspection #{inspectionNumber}
          </div>
          <div style={{ fontSize: 14, fontWeight: 'normal', color: '#666' }}>
            <Space>
              <Tag color={itemType === 'material' ? 'blue' : itemType === 'semi_finished' ? 'orange' : 'green'}>
                {itemType === 'material' ? 'BAHAN BAKU' : itemType === 'semi_finished' ? 'SEMI-FINISHED' : 'PRODUK JADI'}
              </Tag>
              <span>Total Rejected: <strong>{rejectedQty}</strong> units</span>
            </Space>
          </div>
        </div>
      }
      open={visible}
      onCancel={onCancel}
      width={700}
      footer={[
        <Button key="cancel" onClick={onCancel}>
          Cancel
        </Button>,
        <Button 
          key="submit" 
          type="primary" 
          onClick={handleSubmit} 
          loading={loading}
          disabled={!isValidTotal || allDefects.length === 0}
        >
          Save
        </Button>
      ]}
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
    >
      {/* Total Counter */}
      <Alert
        message={
          <Space>
            <span>Total Entered: <strong>{totalEntered} / {rejectedQty}</strong></span>
            {isValidTotal ? (
              <Tag color="green" icon={<CheckOutlined />}>Valid</Tag>
            ) : (
              <Tag color="orange" icon={<WarningOutlined />}>
                {totalEntered > rejectedQty ? 'Kelebihan' : 'Kurang'} {Math.abs(totalEntered - rejectedQty)}
              </Tag>
            )}
          </Space>
        }
        type={isValidTotal ? 'success' : 'warning'}
        style={{ marginBottom: 16 }}
      />

      {/* Defect Categories */}
      <div style={{ maxHeight: '400px', overflowY: 'auto', marginBottom: 16 }}>
        {Object.keys(defectTypes).length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#999' }}>
            Loading defect types... atau tidak ada kategori defect
          </div>
        ) : (
          Object.keys(defectTypes).map(categoryKey => (
            <div key={categoryKey} style={{ marginBottom: 16 }}>
              <div style={{ 
                background: '#fafafa', 
                padding: '8px 12px', 
                borderRadius: 4,
                fontWeight: 'bold',
                marginBottom: 8
              }}>
                {getCategoryLabel(categoryKey)}
              </div>
              
              {defectTypes[categoryKey] && defectTypes[categoryKey].map(defect => {
                const isSelected = selectedDefects.some(d => d.defect_code === defect.code);
                const selectedDefect = selectedDefects.find(d => d.defect_code === defect.code);

                return (
                  <div 
                    key={defect.code}
                    style={{ 
                      padding: '8px 12px',
                      borderBottom: '1px solid #f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12
                    }}
                  >
                    <Checkbox
                      checked={isSelected}
                      onChange={(e) => handleDefectToggle(categoryKey, defect, e.target.checked)}
                    >
                      <span style={{ fontWeight: isSelected ? 'bold' : 'normal' }}>
                        {defect.name}
                      </span>
                    </Checkbox>
                    
                    <div style={{ flex: 1 }} />
                    
                    {isSelected && (
                      <>
                        <InputNumber
                          min={0}
                          max={rejectedQty}
                          value={selectedDefect?.quantity}
                          onChange={(value) => handleQuantityChange(defect.code, value)}
                          placeholder="Qty"
                          style={{ width: 80 }}
                        />
                        <Select
                          value={selectedDefect?.defect_category}
                          onChange={(value) => handleSeverityChange(defect.code, value)}
                          style={{ width: 120 }}
                        >
                          <Option value="minor">
                            <Tag color={getSeverityColor('minor')}>Minor</Tag>
                          </Option>
                          <Option value="major">
                            <Tag color={getSeverityColor('major')}>Major</Tag>
                          </Option>
                          <Option value="critical">
                            <Tag color={getSeverityColor('critical')}>Critical</Tag>
                          </Option>
                        </Select>
                        <Upload
                          beforeUpload={(file) => handleImageUpload(defect.code, file)}
                          showUploadList={false}
                          accept="image/*"
                        >
                          <Button size="small" icon={<UploadOutlined />}>
                            Foto ({(uploadedImages[defect.code] || []).length})
                          </Button>
                        </Upload>
                      </>
                    )}
                  </div>
                );
              })}
              
              {/* Show uploaded images preview for this category */}
              {Object.keys(uploadedImages).some(code => 
                defectTypes[categoryKey].some(d => d.code === code) && uploadedImages[code]?.length > 0
              ) && (
                <div style={{ padding: '8px 12px', background: '#f9f9f9' }}>
                  {defectTypes[categoryKey].map(defect => {
                    const images = uploadedImages[defect.code] || [];
                    if (images.length === 0) return null;
                    
                    return (
                      <div key={defect.code} style={{ marginBottom: 8 }}>
                        <Text type="secondary" style={{ fontSize: 12 }}>{defect.name}:</Text>
                        <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                          {images.map((file, idx) => (
                            <div key={idx} style={{ position: 'relative' }}>
                              <img
                                src={URL.createObjectURL(file.originFileObj || file)}
                                alt="preview"
                                style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 4 }}
                              />
                              <Button
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                style={{
                                  position: 'absolute',
                                  top: -8,
                                  right: -8,
                                  padding: '0 4px',
                                  minWidth: 20,
                                  height: 20
                                }}
                                onClick={() => handleRemoveImage(defect.code, idx)}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}

        {/* Custom Defects Section */}
        {customDefects.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ 
              background: '#fff7e6', 
              padding: '8px 12px', 
              borderRadius: 4,
              fontWeight: 'bold',
              marginBottom: 8,
              borderLeft: '3px solid #fa8c16'
            }}>
              ⚠️ CUSTOM DEFECTS (User Added)
            </div>
            
            {customDefects.map((defect, idx) => {
              const customImages = uploadedImages[defect.defect_code] || [];
              return (
                <div 
                  key={defect.defect_code}
                  style={{ 
                    background: '#fffbf0'
                  }}
                >
                  <div
                    style={{ 
                      padding: '8px 12px',
                      borderBottom: '1px solid #f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12
                    }}
                  >
                    <Checkbox checked disabled>
                      <span style={{ fontWeight: 'bold', color: '#fa8c16' }}>
                        {defect.defect_type}
                      </span>
                    </Checkbox>
                    
                    <div style={{ flex: 1 }} />
                    
                    <InputNumber
                      min={0}
                      max={rejectedQty}
                      value={defect.quantity}
                      onChange={(value) => handleQuantityChange(defect.defect_code, value)}
                      placeholder="Qty"
                      style={{ width: 80 }}
                    />
                    <Select
                      value={defect.defect_category}
                      onChange={(value) => handleSeverityChange(defect.defect_code, value)}
                      style={{ width: 120 }}
                    >
                      <Option value="minor">
                        <Tag color={getSeverityColor('minor')}>Minor</Tag>
                      </Option>
                      <Option value="major">
                        <Tag color={getSeverityColor('major')}>Major</Tag>
                      </Option>
                      <Option value="critical">
                        <Tag color={getSeverityColor('critical')}>Critical</Tag>
                      </Option>
                    </Select>
                    <Upload
                      beforeUpload={(file) => handleImageUpload(defect.defect_code, file)}
                      showUploadList={false}
                      accept="image/*"
                    >
                      <Button size="small" icon={<UploadOutlined />}>
                        Foto ({(uploadedImages[defect.defect_code] || []).length})
                      </Button>
                    </Upload>
                  </div>
                  {customImages.length > 0 && (
                    <div style={{ padding: '8px 12px', background: '#f9f9f9' }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>{defect.defect_type}:</Text>
                      <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                        {customImages.map((file, imgIdx) => (
                          <div key={imgIdx} style={{ position: 'relative' }}>
                            <img
                              src={URL.createObjectURL(file.originFileObj || file)}
                              alt="preview"
                              style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 4 }}
                            />
                            <Button
                              danger
                              size="small"
                              icon={<DeleteOutlined />}
                              style={{
                                position: 'absolute',
                                top: -8,
                                right: -8,
                                padding: '0 4px',
                                minWidth: 20,
                                height: 20
                              }}
                              onClick={() => handleRemoveImage(defect.defect_code, imgIdx)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add Custom Defect Button/Input */}
        <div style={{ marginTop: 16, padding: '8px 12px', background: '#f5f5f5', borderRadius: 4 }}>
          {!showCustomInput ? (
            <Button 
              type="dashed" 
              icon={<PlusOutlined />}
              onClick={() => setShowCustomInput(true)}
              block
            >
              Tambah Defect Custom (untuk defect minoritas)
            </Button>
          ) : (
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder="Nama defect custom..."
                value={customDefectName}
                onChange={(e) => setCustomDefectName(e.target.value)}
                onPressEnter={handleAddCustomDefect}
                autoFocus
              />
              <Button type="primary" onClick={handleAddCustomDefect}>
                Tambah
              </Button>
              <Button onClick={() => {
                setShowCustomInput(false);
                setCustomDefectName('');
              }}>
                Batal
              </Button>
            </Space.Compact>
          )}
        </div>
      </div>

      <Divider />

      {/* Notes */}
      <div style={{ marginTop: 16 }}>
        <div style={{ marginBottom: 8, fontWeight: 'bold' }}>Notes:</div>
        <TextArea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Additional notes about the defects..."
        />
      </div>

      {/* Selected Defects Summary */}
      {allDefects.length > 0 && (
        <div style={{ marginTop: 16, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
          <div style={{ fontWeight: 'bold', marginBottom: 8 }}>Selected Defects:</div>
          {allDefects.map((d, idx) => (
            <div key={idx} style={{ fontSize: 12, marginBottom: 4 }}>
              • {d.defect_type}: <strong>{d.quantity}</strong> units 
              <Tag color={getSeverityColor(d.defect_category)} style={{ marginLeft: 8 }}>
                {d.defect_category}
              </Tag>
              {d.defect_code && d.defect_code.startsWith('CUSTOM_') && (
                <Tag color="orange" style={{ marginLeft: 4 }}>CUSTOM</Tag>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};

export default DefectBreakdownForm;
