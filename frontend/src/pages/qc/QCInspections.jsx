import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Input,
  Card,
  Row,
  Col,
  message,
  Modal,
  Select,
  DatePicker,
  Popconfirm,
  Tooltip,
  Form,
  InputNumber,
  Divider,
  Alert,
  Checkbox,
  Upload,
  Typography
} from 'antd';
import {
  Add as PlusOutlined,
  Visibility as EyeOutlined,
  Edit as EditOutlined,
  Delete as DeleteOutlined,
  CheckCircle as CheckCircleOutlined,
  AccessTime as ClockCircleOutlined,
  Refresh as ReloadOutlined,
  RemoveCircle as MinusCircleOutlined,
  Help as QuestionCircleOutlined,
  ArrowBack as ArrowLeftOutlined,
  Warning as WarningOutlined,
  FileUpload as UploadOutlined,
  CameraAlt as CameraOutlined
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import qcService from '../../services/qcService';
import { materialService } from '../../services/materialService';
import { productService } from '../../services/productService';
import { formatDate } from '../../utils/helpers';
import ExportButton from '../../components/common/ExportButton';
import api from '../../services/api';

// Extracted Components
import InspectionStats from './InspectionStats';
import InspectionFilters from './InspectionFilters';
import DefectBreakdownForm from '../../components/qc/DefectBreakdownForm';

const { Option } = Select;
const { TextArea } = Input;
// eslint-disable-next-line no-unused-vars
const { Text } = Typography;

// Helper function to remove unnecessary decimals (15000.0000 -> 15000)
const parseQuantity = (val) => {
  if (!val && val !== 0) return 0;
  const num = parseFloat(val);
  return num % 1 === 0 ? parseInt(num) : num;
};

// Helper function to get full image URL
const getImageUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http')) return url; // Already full URL
  
  // Get factory from storage
  const factoryId = localStorage.getItem('selectedFactoryId') || '1';
  const baseUrls = {
    1: process.env.REACT_APP_FACTORY1_API_URL || 'http://localhost:5001',
    2: process.env.REACT_APP_FACTORY2_API_URL || 'http://localhost:5002'
  };
  const baseUrl = baseUrls[factoryId] || baseUrls[1];
  
  // Remove /api if present
  const cleanBaseUrl = baseUrl.replace('/api', '');
  
  // Ensure url starts with /
  const cleanUrl = url.startsWith('/') ? url : `/${url}`;
  
  return `${cleanBaseUrl}${cleanUrl}`;
};

const QCInspections = ({ itemType, productType }) => {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [defectBreakdownVisible, setDefectBreakdownVisible] = useState(false);
  const [selectedInspection, setSelectedInspection] = useState(null);
  const [form] = Form.useForm();
  const [defectReturnModalVisible, setDefectReturnModalVisible] = useState(false);
  const [selectedDefect, setSelectedDefect] = useState(null);
  const [defectReturnForm] = Form.useForm();
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [standards, setStandards] = useState([]);
  const [selectedItemType, setSelectedItemType] = useState('material');
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    completed: 0
  });
  
  // State for integrated defect breakdown in QC form
  const [defectTypes, setDefectTypes] = useState({});
  const [selectedDefects, setSelectedDefects] = useState([]);
  const [customDefects, setCustomDefects] = useState([]);
  const [defectNotes, setDefectNotes] = useState('');
  const [showCustomDefectInput, setShowCustomDefectInput] = useState(false);
  const [customDefectName, setCustomDefectName] = useState('');
  const [uploadedImages, setUploadedImages] = useState({});
  
  // State for camera modal
  const [cameraModalVisible, setCameraModalVisible] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  const [currentDefectCode, setCurrentDefectCode] = useState(null);
  const videoRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  
  // State for defect return
  const [returnCreated, setReturnCreated] = useState(false);
  const [returnTransferId, setReturnTransferId] = useState(null);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  useEffect(() => {
    console.log('🔄 QCInspections useEffect triggered');
    fetchInspections();
    fetchStats();
    fetchMaterials();
    fetchProducts();
    fetchStandards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.current, pagination.pageSize, filters, searchText, itemType]);

  useEffect(() => {
    if (selectedItemId && selectedItemType) {
      fetchStandardsForItem();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedItemId, selectedItemType]);

  // Debug: Log when materials/products state changes
  useEffect(() => {
    console.log('🔍 Materials State Changed:', materials);
    console.log('🔍 Materials Array?', Array.isArray(materials));
    console.log('🔍 Materials Length:', materials.length);
  }, [materials]);

  useEffect(() => {
    console.log('🔍 Products State Changed:', products);
    console.log('🔍 Products Array?', Array.isArray(products));
    console.log('🔍 Products Length:', products.length);
  }, [products]);

  const fetchMaterials = async () => {
    try {
      const response = await materialService.getAll({ limit: 1000 });
      console.log('📦 Materials API Response:', response);
      console.log('📦 Response.success:', response?.success);
      console.log('📦 Response.data:', response?.data);
      console.log('📦 Response.meta:', response?.meta);
      console.log('📦 Is response.data array?', Array.isArray(response?.data));
      
      // Backend returns: { success: true, data: [...], meta: {...} }
      // API interceptor returns response.data, so we get { success, data, meta }
      // We need response.data to get the actual materials array
      const materialsData = response?.data || [];
      console.log('✅ Materials Data extracted:', materialsData);
      console.log('✅ Materials Count:', materialsData.length);
      console.log('✅ First material:', materialsData[0]);
      setMaterials(Array.isArray(materialsData) ? materialsData : []);
    } catch (error) {
      console.error('❌ Error fetching materials:', error);
      console.error('❌ Error details:', error.response?.data);
      message.error('Gagal memuat data material');
      setMaterials([]);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await productService.getAll({ limit: 1000 });
      console.log('📦 Products API Response:', response);
      console.log('📦 Response.success:', response?.success);
      console.log('📦 Response.data:', response?.data);
      console.log('📦 Response.meta:', response?.meta);
      console.log('📦 Is response.data array?', Array.isArray(response?.data));
      
      // Backend returns: { success: true, data: [...], meta: {...} }
      // API interceptor returns response.data, so we get { success, data, meta }
      // We need response.data to get the actual products array
      const productsData = response?.data || [];
      console.log('✅ Products Data extracted:', productsData);
      console.log('✅ Products Count:', productsData.length);
      console.log('✅ First product:', productsData[0]);
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (error) {
      console.error('❌ Error fetching products:', error);
      console.error('❌ Error details:', error.response?.data);
      message.error('Gagal memuat data product');
      setProducts([]);
    }
  };

  const fetchStandards = async () => {
    try {
      const response = await qcService.getAllStandards({ limit: 1000 });
      const standardsData = response.data?.standards || [];
      setStandards(standardsData);
    } catch (error) {
      console.error('Error fetching standards:', error);
    }
  };

  const fetchStandardsForItem = async () => {
    try {
      const response = await qcService.getAllStandards({
        item_type: selectedItemType,
        item_id: selectedItemId,
        limit: 1000
      });
      const standardsData = response.data?.standards || [];
      setStandards(standardsData.filter(s => s.is_active));
    } catch (error) {
      console.error('Error fetching standards for item:', error);
    }
  };

  const fetchInspections = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
        ...filters
      };

      if (searchText) {
        params.search = searchText;
      }

      // Add itemType filter
      if (itemType !== 'all') {
        params.item_type = itemType;
      }

      // Add productType filter - untuk memisahkan finished vs semi-finished
      if (productType) {
        params.product_type = productType;
      }

      const response = await qcService.getAllInspections(params);

      console.log('📦 QC Inspections API Response:', response);
      
      // Handle response structure after axios interceptor unwrap
      // Backend returns: {success: true, data: {inspections: [...], pagination: {}}}
      // After interceptor: {success: true, data: {inspections: [...], pagination: {}}}
      const inspectionsData = response?.data?.inspections || response?.inspections || [];
      const paginationData = response?.data?.pagination || response?.pagination || { total: 0 };

      setInspections(inspectionsData);
      setPagination(prev => ({
        ...prev,
        total: paginationData.total || 0
      }));
    } catch (error) {
      message.error('Gagal memuat data inspeksi QC');
      console.error('Error fetching inspections:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const params = {};
      if (itemType && itemType !== 'all') {
        params.item_type = itemType;
      }
      
      // Add productType filter untuk stats
      if (productType) {
        params.product_type = productType;
      }
      
      const response = await qcService.getStatistics(params);
      console.log('📊 Stats API Response:', response);
      
      // Backend returns: { success, data: { totalInspections, inspectionsByStatus, ... } }
      const data = response?.data || {};
      const byStatus = data.inspectionsByStatus || [];
      
      setStats({
        total: data.totalInspections || 0,
        pending: byStatus.find(s => s.status === 'pending')?.count || 0,
        completed: byStatus.find(s => s.status === 'completed')?.count || 0
      });
    } catch (error) {
      console.error('❌ Error fetching stats:', error);
      // Set default values on error
      setStats({
        total: 0,
        pending: 0,
        completed: 0
      });
    }
  };

  const handleSearch = (value) => {
    setSearchText(value);
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const handleClearFilters = () => {
    setFilters({});
    setSearchText('');
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const handleTableChange = (newPagination) => {
    setPagination(prev => ({
      ...prev,
      current: newPagination.current,
      pageSize: newPagination.pageSize
    }));
  };

  const handleDelete = async (id) => {
    try {
      await qcService.deleteInspection(id);
      message.success('Inspeksi berhasil dihapus');
      fetchInspections();
      fetchStats();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menghapus inspeksi');
    }
  };

  // eslint-disable-next-line no-unused-vars
  const handleApprove = async (id) => {
    try {
      await qcService.approveInspection(id, { approval_status: 'approved' });
      message.success('Inspeksi berhasil disetujui');
      fetchInspections();
      fetchStats();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyetujui inspeksi');
    }
  };

  const handleViewDetail = async (record) => {
    try {
      setLoading(true);
      const response = await qcService.getInspectionById(record.id);
      console.log('📋 Inspection Detail:', response);
      
      const inspectionData = response?.data || response;
      
      // Fetch defects for this inspection if there are failed items
      if (inspectionData.quantity_failed > 0) {
        try {
          const defectsResponse = await qcService.getAllDefects({ inspection_id: record.id });
          console.log('🐛 Defects for inspection:', defectsResponse);
          const allDefects = defectsResponse?.data?.defects || defectsResponse?.defects || [];
          
          // FILTER: Hanya ambil defects yang inspection_id-nya sesuai
          const filteredDefects = allDefects.filter(d => 
            String(d.inspection_id) === String(record.id)
          );
          
          console.log(`✅ Filtered defects for inspection ${record.id}: ${filteredDefects.length} of ${allDefects.length}`);
          inspectionData.defects = filteredDefects;
        } catch (error) {
          console.error('Error fetching defects:', error);
          inspectionData.defects = [];
        }
      } else {
        inspectionData.defects = [];
      }
      
      setSelectedInspection(inspectionData);
      setDetailModalVisible(true);
    } catch (error) {
      message.error('Gagal memuat detail inspeksi');
      console.error('Error fetching inspection detail:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (record) => {
    try {
      setLoading(true);
      const response = await qcService.getInspectionById(record.id);
      console.log('✏️ Inspection for Edit:', response);
      
      const inspectionData = response?.data || response;
      setSelectedInspection(inspectionData);
      
      // Reset defect states
      setSelectedDefects([]);
      setCustomDefects([]);
      setDefectNotes('');
      setUploadedImages({});
      setShowCustomDefectInput(false);
      setCustomDefectName('');
      
      // Fetch defect types for this item type
      await fetchDefectTypesForEdit(inspectionData.item_type);
      
      // Populate form with inspection data
      form.setFieldsValue({
        inspection_date: inspectionData.inspection_date ? dayjs(inspectionData.inspection_date) : null,
        reference_type: inspectionData.reference_type,
        reference_number: inspectionData.reference_number,
        item_type: inspectionData.item_type,
        item_id: inspectionData.item_id,
        batch_number: inspectionData.batch_number,
        quantity_inspected: parseQuantity(inspectionData.quantity_inspected),
        quantity_passed: parseQuantity(inspectionData.quantity_passed || 0),
        quantity_failed: parseQuantity(inspectionData.quantity_failed || 0),
        notes: inspectionData.notes
      });
      
      setEditModalVisible(true);
    } catch (error) {
      message.error('Gagal memuat data inspeksi');
      console.error('Error fetching inspection for edit:', error);
    } finally {
      setLoading(false);
    }
  };
  
  // Fetch defect types for the QC edit form
  const fetchDefectTypesForEdit = async (itemType) => {
    try {
      const response = await api.get('/qc/defect-types', {
        params: { item_type: itemType || 'product' }
      });
      console.log('🔍 Defect Types Response for', itemType, ':', response);
      const types = response.data?.data || response.data || {};
      setDefectTypes(types);
    } catch (error) {
      console.error('❌ Error fetching defect types:', error);
    }
  };
  
  // Toggle defect selection in QC form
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
          defect_category: 'minor'
        }
      ]);
    } else {
      setSelectedDefects(selectedDefects.filter(d => d.defect_code !== defect.code));
    }
  };
  
  // Update defect quantity
  const handleDefectQuantityChange = (defectCode, value) => {
    setSelectedDefects(
      selectedDefects.map(d => 
        d.defect_code === defectCode ? { ...d, quantity: value || 0 } : d
      )
    );
    setCustomDefects(
      customDefects.map(d => 
        d.defect_code === defectCode ? { ...d, quantity: value || 0 } : d
      )
    );
  };
  
  // Update defect severity
  const handleDefectSeverityChange = (defectCode, value) => {
    setSelectedDefects(
      selectedDefects.map(d => 
        d.defect_code === defectCode ? { ...d, defect_category: value } : d
      )
    );
    setCustomDefects(
      customDefects.map(d => 
        d.defect_code === defectCode ? { ...d, defect_category: value } : d
      )
    );
  };
  
  // Add custom defect
  const handleAddCustomDefect = () => {
    if (!customDefectName.trim()) {
      message.warning('Masukkan nama defect terlebih dahulu');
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
    setShowCustomDefectInput(false);
  };
  
  // Get defect category label
  const getDefectCategoryLabel = (key, itemType) => {
    const materialLabels = {
      physical: '🔸 DEFECT FISIK',
      dimensional: '📏 DEFECT DIMENSI',
      visual: '👁️ DEFECT VISUAL',
      quality: '⭐ DEFECT KUALITAS',
      packaging: '📦 DEFECT KEMASAN',
      other: '📋 LAINNYA'
    };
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
    const labels = itemType === 'material' ? materialLabels : productLabels;
    return labels[key] || key.toUpperCase();
  };
  
  // Handle image upload for defect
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

  // Handle remove uploaded image
  const handleRemoveImage = (defectCode, imageIndex) => {
    setUploadedImages(prev => ({
      ...prev,
      [defectCode]: (prev[defectCode] || []).filter((_, idx) => idx !== imageIndex)
    }));
  };

  // Handle capture photo from camera
  const handleCapturePhoto = async (defectCode) => {
    setCurrentDefectCode(defectCode);
    setCameraModalVisible(true);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment', // Prefer back camera
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      setCameraStream(stream);
      
      // Wait for video element to be ready
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch (error) {
      console.error('Error accessing camera:', error);
      message.error('Tidak dapat mengakses kamera. Pastikan permission sudah diberikan.');
      setCameraModalVisible(false);
    }
  };

  // Take photo from camera
  const handleTakePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    
    // Set canvas size to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Draw video frame to canvas
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Convert canvas to blob
    canvas.toBlob((blob) => {
      if (blob) {
        // Create file from blob
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        handleImageUpload(currentDefectCode, file);
        message.success('Foto berhasil diambil!');
      }
    }, 'image/jpeg', 0.9);
  };

  // Close camera modal and stop stream
  const handleCloseCameraModal = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setCameraModalVisible(false);
    setCurrentDefectCode(null);
  };

  // eslint-disable-next-line no-unused-vars
  const handleReject = (record) => {
    Modal.confirm({
      title: 'Tolak Inspeksi',
      content: (
        <Input.TextArea
          placeholder="Masukkan alasan penolakan..."
          rows={4}
          id="rejection-reason"
        />
      ),
      onOk: async () => {
        const reason = document.getElementById('rejection-reason').value;
        if (!reason) {
          message.error('Alasan penolakan harus diisi');
          return Promise.reject();
        }
        
        try {
          await qcService.approveInspection(record.id, {
            approval_status: 'rejected',
            rejection_reason: reason
          });
          message.success('Inspeksi berhasil ditolak');
          fetchInspections();
          fetchStats();
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menolak inspeksi');
          return Promise.reject();
        }
      }
    });
  };

  // eslint-disable-next-line no-unused-vars
  const handleDefectBreakdown = async (record) => {
    if (!record.quantity_failed || record.quantity_failed <= 0) {
      message.warning('Tidak ada rejected quantity untuk breakdown defect');
      return;
    }
    
    // Selalu fetch fresh defects untuk inspection ini
    let inspectionWithDefects = { ...record };
    try {
      console.log('🔍 Fetching defects for inspection:', record.id);
      const defectsResponse = await qcService.getAllDefects({ inspection_id: record.id });
      console.log('📦 Defects Response:', defectsResponse);
      const allDefects = defectsResponse?.data?.defects || defectsResponse?.defects || [];
      // Filter hanya defects yang memiliki inspection_id sesuai
      const defectsData = allDefects.filter(d => d.inspection_id === record.id);
      console.log('✅ Defects Data for inspection', record.id, ':', defectsData.length, '(filtered from', allDefects.length, ')');
      inspectionWithDefects.defects = defectsData;
    } catch (error) {
      console.error('Error fetching defects:', error);
      inspectionWithDefects.defects = [];
    }
    
    console.log('🎯 Final inspection with defects:', inspectionWithDefects);
    setSelectedInspection(inspectionWithDefects);
    setDefectBreakdownVisible(true);
  };

  const handleDefectBreakdownSuccess = () => {
    setDefectBreakdownVisible(false);
    setSelectedInspection(null);
    message.success('Defect breakdown berhasil disimpan');
    fetchInspections();
  };

  // eslint-disable-next-line no-unused-vars
  const handleReturnToF1 = async (defect) => {
    console.log('🔄 Return to F1 for defect:', defect);
    setSelectedDefect(defect);
    setReturnCreated(false);
    setReturnTransferId(null);
    defectReturnForm.resetFields();
    setDefectReturnModalVisible(true);
  };

  const handleDefectReturnSubmit = async () => {
    try {
      const values = await defectReturnForm.validateFields();
      
      console.log('🔄 Creating return for defect:', selectedDefect.id);
      console.log('📝 Notes:', values.notes);
      
      // Create return transfer - API endpoint yang benar
      const response = await api.post(`/qc/defects/${selectedDefect.id}/return-to-f1`, {
        notes: values.notes
      });
      
      console.log('✅ Return created:', response);
      
      // Simpan transfer_id untuk generate surat jalan
      const transferId = response?.data?.transfer_id || response?.transfer_id;
      setReturnTransferId(transferId);
      setReturnCreated(true);

      message.success('Permintaan return ke F1 berhasil dibuat!');
      
      // Refresh inspection detail
      if (selectedInspection) {
        const detailResponse = await qcService.getInspectionById(selectedInspection.id);
        const inspectionData = detailResponse?.data || detailResponse;
        
        // Fetch and filter defects
        if (inspectionData.quantity_failed > 0) {
          try {
            const defectsResponse = await qcService.getAllDefects({ inspection_id: selectedInspection.id });
            const allDefects = defectsResponse?.data?.defects || defectsResponse?.defects || [];
            const filteredDefects = allDefects.filter(d => 
              String(d.inspection_id) === String(selectedInspection.id)
            );
            inspectionData.defects = filteredDefects;
          } catch (error) {
            console.error('Error fetching defects:', error);
            inspectionData.defects = [];
          }
        }
        
        setSelectedInspection(inspectionData);
      }
    } catch (error) {
      console.error('❌ Error creating defect return:', error);
      console.error('Error response:', error.response);
      message.error(error.response?.data?.message || 'Gagal membuat permintaan return');
    }
  };

  const generateReferenceNumber = (referenceType) => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    
    const prefixMap = {
      work_order: 'WO',
      purchase_order: 'PO',
      stock: 'STK',
      other: 'REF'
    };
    
    const prefix = prefixMap[referenceType] || 'REF';
    return `${prefix}-${year}${month}${day}-${random}`;
  };

  const generateBatchNumber = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    
    return `BATCH-${year}${month}${day}-${random}`;
  };

  // eslint-disable-next-line no-unused-vars
  const handleOpenModal = () => {
    setModalVisible(true);
    form.resetFields();
    setSelectedItemType('material');
    setSelectedItemId(null);
    
    // Auto-generate batch number dan reference number (default to work_order)
    const batchNumber = generateBatchNumber();
    const referenceNumber = generateReferenceNumber('work_order');
    
    form.setFieldsValue({
      batch_number: batchNumber,
      reference_number: referenceNumber,
      inspection_date: null,
      reference_type: 'work_order',
      item_type: 'product'
    });
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    form.resetFields();
    setSelectedItemType('material');
    setSelectedItemId(null);
  };

  const handleReferenceTypeChange = (value) => {
    const newReferenceNumber = generateReferenceNumber(value);
    
    // Auto-set item type based on reference type
    let autoItemType = null;
    if (value === 'work_order') {
      // Work Order → Product (hasil produksi)
      autoItemType = 'product';
    } else if (value === 'purchase_order') {
      // Purchase Order → Material (bahan baku dari supplier)
      autoItemType = 'material';
    }
    
    const updates = { reference_number: newReferenceNumber };
    
    if (autoItemType) {
      updates.item_type = autoItemType;
      setSelectedItemType(autoItemType);
      setSelectedItemId(null);
      updates.item_id = undefined;
      updates.items = [];
    }
    
    form.setFieldsValue(updates);
  };

  // eslint-disable-next-line no-unused-vars
  const handleItemTypeChange = (value) => {
    setSelectedItemType(value);
    setSelectedItemId(null);
    form.setFieldsValue({ item_id: undefined, items: [] });
  };

  const handleItemChange = (value) => {
    setSelectedItemId(value);
    form.setFieldsValue({ items: [] });
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      // Transform data sesuai dengan API
      const inspectionData = {
        inspection_date: values.inspection_date.format('YYYY-MM-DD'),
        reference_type: values.reference_type,
        reference_number: values.reference_number,
        item_type: values.item_type,
        item_id: values.item_id,
        batch_number: values.batch_number,
        quantity_inspected: values.quantity_inspected,
        notes: values.notes,
        items: values.items.map(item => ({
          standard_id: item.standard_id,
          parameter_name: standards.find(s => s.id === item.standard_id)?.parameter_name,
          measured_value: item.measured_value,
          min_value: standards.find(s => s.id === item.standard_id)?.min_value,
          max_value: standards.find(s => s.id === item.standard_id)?.max_value,
          target_value: standards.find(s => s.id === item.standard_id)?.target_value,
          unit: standards.find(s => s.id === item.standard_id)?.unit,
          result: item.result,
          remarks: item.remarks
        }))
      };

      await qcService.createInspection(inspectionData);
      message.success('Inspeksi QC berhasil dibuat');
      handleCloseModal();
      fetchInspections();
      fetchStats();
    } catch (error) {
      if (error.errorFields) {
        message.error('Mohon lengkapi semua field yang wajib diisi');
      } else {
        message.error(error.response?.data?.message || 'Gagal membuat inspeksi QC');
      }
    }
  };

  const getStatusTag = (status) => {
    const config = {
      pending: { color: 'orange', icon: <ClockCircleOutlined />, text: 'PENDING' },
      completed: { color: 'green', icon: <CheckCircleOutlined />, text: 'SELESAI' }
    };
    const statusConfig = config[status] || config.pending;
    return (
      <Tag color={statusConfig.color} icon={statusConfig.icon}>
        {statusConfig.text}
      </Tag>
    );
  };

  const getApprovalTag = (status) => {
    const config = {
      pending: { color: 'orange', text: 'MENUNGGU' },
      approved: { color: 'green', text: 'DISETUJUI' },
      rejected: { color: 'red', text: 'DITOLAK' }
    };
    const statusConfig = config[status] || config.pending;
    return <Tag color={statusConfig.color}>{statusConfig.text}</Tag>;
  };

  const columns = [
    {
      title: 'No. Inspeksi',
      dataIndex: 'inspection_number',
      key: 'inspection_number',
      width: 160,
      fixed: 'left',
      render: (text) => <strong>{text}</strong>
    },
    {
      title: 'Tanggal',
      dataIndex: 'inspection_date',
      key: 'inspection_date',
      width: 120,
      sorter: (a, b) => new Date(a.inspection_date) - new Date(b.inspection_date),
      defaultSortOrder: 'descend',
      render: (date) => formatDate(date)
    },
    {
      title: 'Item',
      key: 'item',
      width: 200,
      render: (_, record) => {
        // Use item_name and item_sku from backend JOIN query
        const itemName = record.item_name || record.item?.name || '-';
        const itemSku = record.item_sku || record.item?.sku || '-';
        
        return (
          <div>
            <div><strong>{itemName}</strong></div>
            <div style={{ fontSize: '12px', color: '#888' }}>
              {itemSku}
            </div>
          </div>
        );
      }
    },
    {
      title: 'Referensi',
      key: 'reference',
      width: 150,
      render: (_, record) => (
        <div>
          <div style={{ fontSize: '12px', color: '#888' }}>
            {qcService.getReferenceTypeLabel(record.reference_type)}
          </div>
          <div>{record.reference_number || '-'}</div>
        </div>
      )
    },
    {
      title: 'Batch',
      dataIndex: 'batch_number',
      key: 'batch_number',
      width: 120
    },
    {
      title: 'Qty Inspeksi',
      key: 'quantity',
      width: 120,
      render: (_, record) => (
        <div>
          <div>{parseFloat(record.quantity_inspected || 0).toFixed(2)}</div>
          <div style={{ fontSize: '12px', color: '#888' }}>{record.item_unit || record.unit || 'pcs'}</div>
        </div>
      )
    },
    {
      title: 'Hasil',
      key: 'result',
      width: 140,
      render: (_, record) => (
        <div>
          <div style={{ color: 'green' }}>✓ {parseFloat(record.quantity_passed || 0).toFixed(2)}</div>
          <div style={{ color: 'red' }}>✗ {parseFloat(record.quantity_failed || 0).toFixed(2)}</div>
        </div>
      )
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => getStatusTag(status)
    },
    {
      title: 'Approval',
      dataIndex: 'approval_status',
      key: 'approval_status',
      width: 120,
      render: (status) => getApprovalTag(status)
    },
    {
      title: 'Inspector',
      key: 'inspector',
      width: 150,
      render: (_, record) => record.inspector?.full_name || record.inspector?.name || '-'
    },
    {
      title: 'Aksi',
      key: 'action',
      fixed: 'right',
      width: 200,
      render: (_, record) => {
        // Cek apakah QC sudah diisi (status bukan pending)
        const isQCFilled = record.status !== 'pending';
        
        return (
          <Space size="small">
            <Tooltip title="Lihat Detail">
              <Button
                type="primary"
                ghost
                size="small"
                icon={<EyeOutlined />}
                onClick={() => handleViewDetail(record)}
              />
            </Tooltip>
            
            {/* Tombol QC hanya tampil jika status masih pending */}
            {record.status === 'pending' && (
              <Tooltip title="Edit & Input Hasil QC">
                <Button
                  type="primary"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                >
                  QC
                </Button>
              </Tooltip>
            )}
            
            {/* Tombol Delete hanya tampil jika status masih pending */}
            {record.status === 'pending' && (
              <Tooltip title="Hapus">
                <Popconfirm
                  title="Apakah Anda yakin ingin menghapus inspeksi ini?"
                  onConfirm={() => handleDelete(record.id)}
                  okText="Ya"
                  cancelText="Tidak"
                >
                  <Button
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                  />
                </Popconfirm>
              </Tooltip>
            )}
            
            {/* Tag Selesai jika QC sudah diisi */}
            {isQCFilled && (
              <Tag color="green">Selesai</Tag>
            )}
          </Space>
        );
      }
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={() => navigate('/qc/quality-control')}
            type="text"
          >
            Back to QC Dashboard
          </Button>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
            Inspeksi Quality Control {
              itemType === 'material' ? '- Bahan Baku' : 
              itemType === 'semi_finished' ? '- Semi-Finished' : 
              itemType === 'product' ? '- Produk Jadi' : 
              ''
            }
          </h1>
          <p style={{ color: '#888' }}>Kelola dan monitor inspeksi kualitas</p>
        </Space>
      </div>

      {/* Statistics Cards */}
      <InspectionStats stats={stats} />

      {/* Filters and Actions */}
      <InspectionFilters
        filters={filters}
        searchText={searchText}
        onFilterChange={handleFilterChange}
        onSearch={handleSearch}
        onSearchChange={setSearchText}
        onRefresh={fetchInspections}
        onClearFilters={handleClearFilters}
      />

      {/* Create New Button - HIDDEN: Inspections auto-created from PO/WO */}
      {/* <Card style={{ marginBottom: '16px' }}>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleOpenModal}
          size="large"
        >
          Buat Inspeksi Baru
        </Button>
      </Card> */}

      {/* Table */}
      <Card
        extra={
          <ExportButton
            data={inspections.map(insp => ({
              inspection_number: insp.inspection_number || '-',
              inspection_date: formatDate(insp.inspection_date),
              reference_type: qcService.getReferenceTypeLabel(insp.reference_type) || '-',
              reference_number: insp.reference_number || '-',
              batch_number: insp.batch_number || '-',
              item_type: insp.item_type === 'material' ? 'Material' : insp.item_type === 'product' ? 'Product' : 'Semi-Finished',
              item_name: insp.item_name || '-',
              item_sku: insp.item_sku || '-',
              quantity_inspected: insp.quantity_inspected || 0,
              quantity_passed: insp.quantity_passed || 0,
              quantity_failed: insp.quantity_failed || 0,
              unit: insp.item_unit || insp.unit || 'pcs',
              status: insp.status === 'pending' ? 'Pending' : 'Completed',
              approval_status: insp.approval_status === 'pending' ? 'Pending' : insp.approval_status === 'approved' ? 'Approved' : 'Rejected',
              inspector_name: insp.inspector?.full_name || insp.inspector?.name || '-',
              approver_name: insp.approver?.full_name || insp.approver?.name || '-',
              notes: insp.notes || '-'
            }))}
            filename="qc_inspections_materials"
            title="QC Inspections - Materials"
            columns={[
              { key: 'inspection_number', header: 'Inspection No' },
              { key: 'inspection_date', header: 'Date' },
              { key: 'reference_type', header: 'Reference Type' },
              { key: 'reference_number', header: 'Reference No' },
              { key: 'batch_number', header: 'Batch No' },
              { key: 'item_type', header: 'Item Type' },
              { key: 'item_name', header: 'Item Name' },
              { key: 'item_sku', header: 'Item SKU' },
              { key: 'quantity_inspected', header: 'Qty Inspected' },
              { key: 'quantity_passed', header: 'Qty Passed' },
              { key: 'quantity_failed', header: 'Qty Failed' },
              { key: 'unit', header: 'Unit' },
              { key: 'status', header: 'Status' },
              { key: 'approval_status', header: 'Approval' },
              { key: 'inspector_name', header: 'Inspector' },
              { key: 'approver_name', header: 'Approver' },
              { key: 'notes', header: 'Notes' }
            ]}
            disabled={loading || inspections.length === 0}
          />
        }
      >
        <Table
          columns={columns}
          dataSource={inspections}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} inspeksi`,
            pageSizeOptions: ['10', '20', '50', '100']
          }}
          onChange={handleTableChange}
          scroll={{ x: 1800 }}
          size="small"
        />
      </Card>

      {/* Create Inspection Modal */}
      <Modal
        title="Buat Inspeksi QC Baru"
        open={modalVisible}
        onCancel={handleCloseModal}
        onOk={handleSubmit}
        width={900}
        okText="Simpan"
        cancelText="Batal"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            inspection_date: null,
            reference_type: 'work_order',
            item_type: 'product'
          }}
        >
          <Alert
            message="Informasi"
            description={
              <div>
                <p><strong>Tipe Referensi QC:</strong></p>
                <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
                  <li><strong>Work Order:</strong> Inspeksi produk hasil produksi → Item <strong>Product</strong></li>
                  <li><strong>Purchase Order:</strong> Inspeksi material dari supplier → Item <strong>Material</strong></li>
                </ul>
              </div>
            }
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="inspection_date"
                label="Tanggal Inspeksi"
                rules={[{ required: true, message: 'Tanggal harus diisi' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="reference_type"
                label="Tipe Referensi"
                rules={[{ required: true, message: 'Tipe referensi harus diisi' }]}
                tooltip={{
                  title: 'Work Order untuk inspeksi produk hasil produksi, Purchase Order untuk inspeksi material yang dibeli',
                  icon: <QuestionCircleOutlined />
                }}
              >
                <Select onChange={handleReferenceTypeChange}>
                  <Option value="work_order">Work Order (Produk)</Option>
                  <Option value="purchase_order">Purchase Order (Material)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="reference_number"
                label="Nomor Referensi"
              >
                <Input 
                  placeholder="Auto-generated" 
                  addonAfter={
                    <ReloadOutlined 
                      onClick={() => {
                        const refType = form.getFieldValue('reference_type') || 'stock';
                        const newRef = generateReferenceNumber(refType);
                        form.setFieldsValue({ reference_number: newRef });
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                  }
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            {/* Hidden field for item_type - determined by reference_type */}
            <Form.Item name="item_type" hidden>
              <Input />
            </Form.Item>
            
            <Col span={24}>
              <Form.Item
                name="item_id"
                label={selectedItemType === 'material' ? 'Pilih Material' : 'Pilih Product'}
                rules={[{ required: true, message: 'Item harus diisi' }]}
              >
                <Select
                  showSearch
                  placeholder={
                    selectedItemType === 'material' 
                      ? 'Pilih bahan baku yang akan diinspeksi' 
                      : 'Pilih produk yang akan diinspeksi'
                  }
                  optionFilterProp="children"
                  onChange={handleItemChange}
                  notFoundContent={
                    <div style={{ padding: '20px', textAlign: 'center' }}>
                      <p>Tidak ada data</p>
                      <small>
                        {selectedItemType === 'material' 
                          ? `Belum ada material (${materials.length} items loaded)` 
                          : `Belum ada product (${products.length} items loaded)`}
                      </small>
                      <br />
                      <small style={{ color: '#999' }}>
                        Debug: Type={selectedItemType}, Materials={materials.length}, Products={products.length}
                      </small>
                    </div>
                  }
                  onFocus={() => {
                    console.log('🔽 Dropdown focused');
                    console.log('   Selected Type:', selectedItemType);
                    console.log('   Materials:', materials);
                    console.log('   Products:', products);
                    console.log('   Materials Count:', materials.length);
                    console.log('   Products Count:', products.length);
                  }}
                >
                  {(() => {
                    console.log('🎨 Rendering dropdown options');
                    console.log('   Type:', selectedItemType);
                    console.log('   Materials available:', materials.length);
                    console.log('   Products available:', products.length);
                    
                    if (selectedItemType === 'material') {
                      console.log('   Rendering materials:', materials);
                      return materials.map(m => (
                        <Option key={m.id} value={m.id}>
                          {m.sku} - {m.name}
                        </Option>
                      ));
                    } else {
                      console.log('   Rendering products:', products);
                      return products.map(p => (
                        <Option key={p.id} value={p.id}>
                          {p.sku} - {p.name}
                        </Option>
                      ));
                    }
                  })()}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="quantity_inspected"
                label="Jumlah Diperiksa"
                rules={[{ required: true, message: 'Jumlah harus diisi' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  placeholder="Contoh: 100"
                />
              </Form.Item>
            </Col>
          </Row>

          {/* Hidden field for batch_number - auto generated */}
          <Form.Item name="batch_number" hidden>
            <Input />
          </Form.Item>

          <Form.Item
            name="notes"
            label="Catatan"
          >
            <TextArea rows={3} placeholder="Catatan tambahan (opsional)" />
          </Form.Item>

          <Divider>Item Inspeksi</Divider>

          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <Card
                    key={key}
                    size="small"
                    style={{ marginBottom: 8 }}
                    extra={
                      <MinusCircleOutlined
                        onClick={() => remove(name)}
                        style={{ color: 'red' }}
                      />
                    }
                  >
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, 'standard_id']}
                          label="Standar QC"
                          rules={[{ required: true, message: 'Standar harus diisi' }]}
                        >
                          <Select
                            placeholder="Pilih standar QC"
                            showSearch
                            optionFilterProp="children"
                          >
                            {standards.map(s => (
                              <Option key={s.id} value={s.id}>
                                {s.standard_code} - {s.parameter_name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'measured_value']}
                          label="Nilai Terukur"
                          rules={[{ required: true, message: 'Nilai harus diisi' }]}
                        >
                          <InputNumber style={{ width: '100%' }} placeholder="15.5" />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'result']}
                          label="Hasil"
                          rules={[{ required: true, message: 'Hasil harus diisi' }]}
                        >
                          <Select>
                            <Option value="pass">Pass</Option>
                            <Option value="fail">Fail</Option>
                            <Option value="na">N/A</Option>
                          </Select>
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row>
                      <Col span={24}>
                        <Form.Item
                          {...restField}
                          name={[name, 'remarks']}
                          label="Keterangan"
                        >
                          <Input placeholder="Keterangan tambahan (opsional)" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </Card>
                ))}
                <Button
                  type="dashed"
                  onClick={() => add()}
                  block
                  icon={<PlusOutlined />}
                  disabled={!selectedItemId}
                >
                  Tambah Item Inspeksi
                </Button>
                {!selectedItemId && (
                  <Alert
                    message="Pilih item terlebih dahulu untuk menambah item inspeksi"
                    type="warning"
                    showIcon
                    style={{ marginTop: 8 }}
                  />
                )}
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        title="Detail Inspeksi QC"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setSelectedInspection(null);
        }}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            Tutup
          </Button>
        ]}
        width={800}
      >
        {selectedInspection && (
          <div>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <p><strong>Nomor Inspeksi:</strong> {selectedInspection.inspection_number}</p>
                <p><strong>Tanggal:</strong> {formatDate(selectedInspection.inspection_date)}</p>
                <p><strong>Referensi:</strong> {selectedInspection.reference_number || '-'}</p>
              </Col>
              <Col span={12}>
                <p><strong>Tipe Item:</strong> {
                  selectedInspection.item_type === 'material' ? 'Material' : 
                  selectedInspection.item_type === 'semi_finished' ? 'Semi-Finished' : 
                  'Produk'
                }</p>
                <p><strong>Batch:</strong> {selectedInspection.batch_number || '-'}</p>
                <p><strong>Status:</strong> <Tag color={getStatusColor(selectedInspection.status)}>{selectedInspection.status}</Tag></p>
              </Col>
            </Row>
            
            <Divider />
            
            <Row gutter={[16, 16]}>
              <Col span={8}>
                <p><strong>Jumlah Diperiksa:</strong> {selectedInspection.quantity_inspected}</p>
              </Col>
              <Col span={8}>
                <p><strong>Lolos:</strong> <span style={{color: 'green', fontWeight: 'bold'}}>{selectedInspection.quantity_passed || 0}</span></p>
              </Col>
              <Col span={8}>
                <p><strong>Gagal:</strong> <span style={{color: 'red', fontWeight: 'bold'}}>{selectedInspection.quantity_failed || 0}</span></p>
              </Col>
            </Row>

            {selectedInspection.items && selectedInspection.items.length > 0 && (
              <>
                <Divider>Item Inspeksi</Divider>
                <Table
                  dataSource={selectedInspection.items}
                  columns={[
                    { title: 'Parameter', dataIndex: 'parameter_name', key: 'parameter' },
                    { title: 'Nilai Target', dataIndex: 'target_value', key: 'target' },
                    { title: 'Nilai Terukur', dataIndex: 'measured_value', key: 'measured' },
                    { 
                      title: 'Hasil', 
                      dataIndex: 'result',
                      key: 'result',
                      render: (result) => (
                        <Tag color={result === 'pass' ? 'green' : result === 'fail' ? 'red' : 'default'}>
                          {result === 'pass' ? 'Lolos' : result === 'fail' ? 'Gagal' : 'N/A'}
                        </Tag>
                      )
                    }
                  ]}
                  pagination={false}
                  size="small"
                />
              </>
            )}

            {/* Defects Section - Show for F2 only */}
            {selectedInspection.defects && selectedInspection.defects.length > 0 && (
              <>
                <Divider>Defect Items</Divider>
                <Alert
                  message="Item defect dari Factory 1 yang ditemukan saat QC di Factory 2"
                  description="Item defect dapat dikembalikan ke Factory 1 untuk analisis dan perbaikan."
                  type="warning"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
                <Table
                  dataSource={selectedInspection.defects}
                  rowKey="id"
                  columns={[
                    { 
                      title: 'Tipe Defect', 
                      dataIndex: 'defect_type', 
                      key: 'type',
                      width: 150
                    },
                    { 
                      title: 'Kategori', 
                      dataIndex: 'defect_category', 
                      key: 'category',
                      width: 100,
                      render: (cat) => (
                        <Tag color={cat === 'critical' ? 'red' : cat === 'major' ? 'orange' : 'blue'}>
                          {cat?.toUpperCase()}
                        </Tag>
                      )
                    },
                    { 
                      title: 'Quantity', 
                      dataIndex: 'quantity', 
                      key: 'quantity',
                      width: 100
                    },
                    {
                      title: 'Foto',
                      dataIndex: 'image_urls',
                      key: 'images',
                      width: 120,
                      render: (imageUrls) => {
                        console.log('🖼️ Image URLs raw:', imageUrls);
                        if (!imageUrls) return '-';
                        const urls = imageUrls.split(',').filter(url => url.trim());
                        console.log('🖼️ Image URLs split:', urls);
                        if (urls.length === 0) return '-';
                        return (
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {urls.map((url, idx) => {
                              const fullUrl = getImageUrl(url.trim());
                              console.log('🖼️ Full URL:', fullUrl);
                              return (
                                <img 
                                  key={idx}
                                  src={fullUrl}
                                  alt={`defect-${idx}`}
                                  style={{ 
                                    width: 40, 
                                    height: 40, 
                                    objectFit: 'cover', 
                                    borderRadius: 4,
                                    border: '1px solid #d9d9d9',
                                    cursor: 'pointer'
                                  }}
                                  onError={(e) => {
                                    console.error('❌ Failed to load image:', fullUrl);
                                    e.target.style.display = 'none';
                                  }}
                                  onClick={() => {
                                    Modal.info({
                                      title: 'Foto Defect',
                                      width: 800,
                                      content: (
                                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
                                          {urls.map((imgUrl, i) => (
                                            <img 
                                              key={i}
                                              src={getImageUrl(imgUrl.trim())}
                                              alt={`defect-full-${i}`}
                                              style={{ maxWidth: '100%', borderRadius: 4 }}
                                              onError={(e) => {
                                                console.error('❌ Failed to load full image:', getImageUrl(imgUrl.trim()));
                                                e.target.alt = 'Gambar tidak dapat dimuat';
                                              }}
                                            />
                                          ))}
                                        </div>
                                      ),
                                      okText: 'Tutup'
                                    });
                                  }}
                                />
                              );
                            })}
                          </div>
                        );
                      }
                    },
                    { 
                      title: 'Tindakan', 
                      dataIndex: 'corrective_action', 
                      key: 'action',
                      width: 150,
                      render: (action) => action ? (
                        <Tag color="green">{action}</Tag>
                      ) : (
                        <Tag color="orange">Belum ditindaklanjuti</Tag>
                      )
                    }
                  ]}
                  pagination={false}
                  size="small"
                />
              </>
            )}

            {selectedInspection.notes && (
              <>
                <Divider>Catatan</Divider>
                <p>{selectedInspection.notes}</p>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Edit Modal */}
      <Modal
        title="Edit Inspeksi QC"
        open={editModalVisible}
        onCancel={() => {
          setEditModalVisible(false);
          setSelectedInspection(null);
          form.resetFields();
          setSelectedDefects([]);
          setCustomDefects([]);
          setDefectNotes('');
          setUploadedImages({});
        }}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            
            // Validasi total quantity
            const inspected = values.quantity_inspected || 0;
            const passed = values.quantity_passed || 0;
            const failed = values.quantity_failed || 0;
            
            if (passed + failed !== inspected) {
              message.error(`Total Approved (${passed}) + Rejected (${failed}) harus sama dengan Jumlah Diperiksa (${inspected})`);
              return;
            }
            
            // Jika ada failed items, validasi defect breakdown
            const allDefects = [...selectedDefects, ...customDefects];
            const totalDefectQty = allDefects.reduce((sum, d) => sum + (parseInt(d.quantity) || 0), 0);
            
            if (failed > 0) {
              if (allDefects.length === 0) {
                message.error('Silakan pilih minimal 1 jenis defect untuk item yang reject');
                return;
              }
              if (totalDefectQty !== failed) {
                message.error(`Total defect (${totalDefectQty}) harus sama dengan jumlah reject (${failed})`);
                return;
              }
            }

            // Jika ada quantity_passed atau quantity_failed, complete inspection
            if (passed > 0 || failed > 0) {
              await qcService.completeInspection(selectedInspection.id, {
                quantity_passed: passed,
                quantity_failed: failed,
                notes: values.notes
              });
              
              // Jika ada failed items, simpan defect breakdown
              if (failed > 0 && allDefects.length > 0) {
                console.log('📸 Uploaded Images State:', uploadedImages);
                console.log('📋 All Defects:', allDefects);
                
                // Upload images first and get URLs
                const defectsToSave = await Promise.all(
                  allDefects.map(async (d) => {
                    let imageUrls = [];
                    const images = uploadedImages[d.defect_code] || [];
                    
                    console.log(`📸 Processing defect: ${d.defect_type}, Code: ${d.defect_code}`);
                    console.log(`📸 Images for this defect:`, images);
                    
                    if (images.length > 0) {
                      try {
                        const formData = new FormData();
                        images.forEach((file, idx) => {
                          console.log(`📸 Adding image ${idx}:`, file.name, file.size);
                          formData.append('images', file);
                        });
                        
                        console.log('📤 Uploading images to /upload/defect-images...');
                        const uploadRes = await api.post('/upload/defect-images', formData, {
                          headers: { 'Content-Type': 'multipart/form-data' }
                        });
                        
                        console.log('✅ Upload response:', uploadRes);
                        
                        if (uploadRes?.data?.urls) {
                          imageUrls = uploadRes.data.urls;
                        } else if (uploadRes?.urls) {
                          imageUrls = uploadRes.urls;
                        } else if (Array.isArray(uploadRes)) {
                          imageUrls = uploadRes;
                        }
                        
                        console.log('✅ Final imageUrls:', imageUrls);
                      } catch (uploadError) {
                        console.error('❌ Error uploading images for defect:', d.defect_type, uploadError);
                        message.warning(`Gagal upload foto untuk ${d.defect_type}`);
                      }
                    }
                    
                    const defectData = {
                      defect_type: d.defect_type,
                      defect_category: d.defect_category,
                      description: d.description,
                      quantity: d.quantity,
                      location: `Inspection ${selectedInspection.inspection_number}`,
                      image_urls: imageUrls.join(',')
                    };
                    
                    console.log('💾 Defect data to save:', defectData);
                    return defectData;
                  })
                );
                
                console.log('💾 All defects to save:', defectsToSave);
                
                await api.post('/qc/defects/batch', {
                  inspection_id: selectedInspection.id,
                  defects: defectsToSave,
                  notes: defectNotes
                });
              }
              
              message.success(`QC Inspection completed! ${passed} produk lolos, ${failed} produk reject.`);
            } else {
              // Hanya update info dasar
              await qcService.updateInspection(selectedInspection.id, values);
              message.success('Inspeksi berhasil diperbarui');
            }
            
            setEditModalVisible(false);
            setSelectedInspection(null);
            form.resetFields();
            setSelectedDefects([]);
            setCustomDefects([]);
            setDefectNotes('');
            setUploadedImages({});
            fetchInspections();
            fetchStats();
          } catch (error) {
            message.error(error.response?.data?.message || 'Gagal memperbarui inspeksi');
            console.error('Error updating inspection:', error);
          }
        }}
        width={900}
        okText="Simpan"
        cancelText="Batal"
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
      >
        <Form
          form={form}
          layout="vertical"
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="inspection_date"
                label="Tanggal Inspeksi"
                rules={[{ required: true, message: 'Tanggal harus diisi' }]}
              >
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="reference_type"
                label="Tipe Referensi"
                rules={[{ required: true, message: 'Tipe referensi harus diisi' }]}
              >
                <Select disabled>
                  <Option value="work_order">Work Order</Option>
                  <Option value="purchase_order">Purchase Order</Option>
                  <Option value="stock">Stock</Option>
                  <Option value="other">Lainnya</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            {/* Hidden fields - read-only in edit mode */}
            <Form.Item name="reference_type" hidden>
              <Input />
            </Form.Item>
            <Form.Item name="reference_number" hidden>
              <Input />
            </Form.Item>
            <Form.Item name="batch_number" hidden>
              <Input />
            </Form.Item>
            <Form.Item name="item_type" hidden>
              <Input />
            </Form.Item>
            
            <Col span={24}>
              <Form.Item
                name="quantity_inspected"
                label="Jumlah Diperiksa"
                rules={[{ required: true, message: 'Jumlah harus diisi' }]}
              >
                <InputNumber 
                  style={{ width: '100%' }} 
                  min={0}
                  placeholder="0"
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider>Hasil QC Inspection</Divider>

          <Alert
            message="Input jumlah yang lolos (Approved) atau ditolak (Rejected). Field satunya akan otomatis terisi dengan sisa quantity."
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="inspector_name"
                label="Nama Inspector"
              >
                <Input placeholder="Nama inspector QC" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="inspection_date"
                label="Tanggal Inspeksi"
              >
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="quantity_passed"
                label="Jumlah Lolos (Approved)"
                rules={[
                  { required: true, message: 'Jumlah lolos harus diisi' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const inspected = getFieldValue('quantity_inspected') || 0;
                      if (value > inspected) {
                        return Promise.reject(new Error(`Tidak boleh lebih dari ${inspected}`));
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <InputNumber 
                  style={{ width: '100%' }} 
                  min={0}
                  placeholder="0"
                  onChange={(value) => {
                    // Auto-calculate quantity_failed
                    const inspected = parseQuantity(form.getFieldValue('quantity_inspected') || 0);
                    const passed = parseQuantity(value || 0);
                    const failed = parseQuantity(inspected - passed);
                    form.setFieldsValue({ quantity_failed: failed });
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="quantity_failed"
                label="Jumlah Reject (Failed)"
                rules={[
                  { required: true, message: 'Jumlah reject harus diisi' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const inspected = getFieldValue('quantity_inspected') || 0;
                      if (value > inspected) {
                        return Promise.reject(new Error(`Tidak boleh lebih dari ${inspected}`));
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <InputNumber 
                  style={{ width: '100%' }} 
                  min={0}
                  placeholder="0"
                  onChange={(value) => {
                    // Auto-calculate quantity_passed
                    const inspected = parseQuantity(form.getFieldValue('quantity_inspected') || 0);
                    const failed = parseQuantity(value || 0);
                    const passed = parseQuantity(inspected - failed);
                    form.setFieldsValue({ quantity_passed: passed });
                  }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => 
              prevValues.quantity_passed !== currentValues.quantity_passed ||
              prevValues.quantity_failed !== currentValues.quantity_failed ||
              prevValues.quantity_inspected !== currentValues.quantity_inspected
            }
          >
            {({ getFieldValue }) => {
              const inspected = getFieldValue('quantity_inspected') || 0;
              const passed = getFieldValue('quantity_passed') || 0;
              const failed = getFieldValue('quantity_failed') || 0;
              const total = passed + failed;
              const isValid = total === inspected;
              
              return (
                <Alert
                  message={
                    <div>
                      <strong>Total: {total} / {inspected}</strong>
                      {isValid ? ' ✓ Valid' : ' ✗ Belum sesuai'}
                    </div>
                  }
                  type={isValid ? 'success' : 'warning'}
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              );
            }}
          </Form.Item>

          {/* Integrated Defect Breakdown - Show when quantity_failed > 0 */}
          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => 
              prevValues.quantity_failed !== currentValues.quantity_failed
            }
          >
            {({ getFieldValue }) => {
              const failed = getFieldValue('quantity_failed') || 0;
              
              if (failed <= 0) return null;
              
              const allDefects = [...selectedDefects, ...customDefects];
              const totalDefectQty = allDefects.reduce((sum, d) => sum + (parseInt(d.quantity) || 0), 0);
              const isDefectValid = totalDefectQty === failed;
              
              return (
                <>
                  <Divider>Defect Breakdown (Wajib diisi)</Divider>
                  
                  <Alert
                    message={
                      <Space>
                        <span>Total Defect: <strong>{totalDefectQty} / {failed}</strong></span>
                        {isDefectValid ? (
                          <Tag color="green" icon={<CheckCircleOutlined />}>Valid</Tag>
                        ) : (
                          <Tag color="orange" icon={<WarningOutlined />}>
                            {totalDefectQty > failed ? 'Kelebihan' : 'Kurang'} {Math.abs(totalDefectQty - failed)}
                          </Tag>
                        )}
                      </Space>
                    }
                    type={isDefectValid ? 'success' : 'warning'}
                    style={{ marginBottom: 16 }}
                  />
                  
                  {/* Defect Types Selection */}
                  <div style={{ maxHeight: '300px', overflowY: 'auto', marginBottom: 16, border: '1px solid #d9d9d9', borderRadius: 4, padding: 12 }}>
                    {Object.keys(defectTypes).length === 0 ? (
                      <div style={{ padding: 20, textAlign: 'center', color: '#999' }}>
                        Loading defect types...
                      </div>
                    ) : (
                      Object.keys(defectTypes).map(categoryKey => (
                        <div key={categoryKey} style={{ marginBottom: 12 }}>
                          <div style={{ 
                            background: '#fafafa', 
                            padding: '6px 10px', 
                            borderRadius: 4,
                            fontWeight: 'bold',
                            marginBottom: 6,
                            fontSize: '13px'
                          }}>
                            {getDefectCategoryLabel(categoryKey, selectedInspection?.item_type)}
                          </div>
                          
                          {defectTypes[categoryKey]?.map(defect => {
                            const isSelected = selectedDefects.some(d => d.defect_code === defect.code);
                            const selectedDefect = selectedDefects.find(d => d.defect_code === defect.code);
                            
                            return (
                              <div 
                                key={defect.code}
                                style={{ 
                                  padding: '6px 10px',
                                  borderBottom: '1px solid #f0f0f0'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                  <Checkbox
                                    checked={isSelected}
                                    onChange={(e) => handleDefectToggle(categoryKey, defect, e.target.checked)}
                                  >
                                    <span style={{ fontWeight: isSelected ? 'bold' : 'normal', fontSize: '13px' }}>
                                      {defect.name}
                                    </span>
                                  </Checkbox>
                                  
                                  <div style={{ flex: 1 }} />
                                  
                                  {isSelected && (
                                    <>
                                      <InputNumber
                                        size="small"
                                        min={0}
                                        max={failed}
                                        value={selectedDefect?.quantity}
                                        onChange={(val) => handleDefectQuantityChange(defect.code, val)}
                                        placeholder="Qty"
                                        style={{ width: 70 }}
                                      />
                                      <Select
                                        size="small"
                                        value={selectedDefect?.defect_category}
                                        onChange={(val) => handleDefectSeverityChange(defect.code, val)}
                                        style={{ width: 90 }}
                                      >
                                        <Option value="minor">Minor</Option>
                                        <Option value="major">Major</Option>
                                        <Option value="critical">Critical</Option>
                                      </Select>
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
                                    </>
                                  )}
                                </div>
                                
                                {/* Show uploaded images */}
                                {isSelected && (uploadedImages[defect.code] || []).length > 0 && (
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
                              </div>
                            );
                          })}
                        </div>
                      ))
                    )}
                    
                    {/* Custom Defects */}
                    {customDefects.map((defect, idx) => (
                      <div 
                        key={defect.defect_code}
                        style={{ 
                          padding: '6px 10px',
                          borderBottom: '1px solid #f0f0f0',
                          background: '#fffbe6'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Tag color="orange">Custom</Tag>
                          <span style={{ fontWeight: 'bold', fontSize: '13px' }}>{defect.defect_type}</span>
                          <div style={{ flex: 1 }} />
                          <InputNumber
                            size="small"
                            min={0}
                            max={failed}
                            value={defect.quantity}
                            onChange={(val) => handleDefectQuantityChange(defect.defect_code, val)}
                            placeholder="Qty"
                            style={{ width: 70 }}
                          />
                          <Select
                            size="small"
                            value={defect.defect_category}
                            onChange={(val) => handleDefectSeverityChange(defect.defect_code, val)}
                            style={{ width: 90 }}
                          >
                            <Option value="minor">Minor</Option>
                            <Option value="major">Major</Option>
                            <Option value="critical">Critical</Option>
                          </Select>
                          <Space.Compact>
                            <Upload
                              accept="image/*"
                              beforeUpload={(file) => handleImageUpload(defect.defect_code, file)}
                              showUploadList={false}
                              multiple
                            >
                              <Button size="small" icon={<UploadOutlined />} title="Upload foto dari galeri">
                                Foto ({(uploadedImages[defect.defect_code] || []).length})
                              </Button>
                            </Upload>
                            <Button 
                              size="small" 
                              icon={<CameraOutlined />}
                              onClick={() => handleCapturePhoto(defect.defect_code)}
                              title="Ambil foto dengan kamera"
                            />
                          </Space.Compact>
                          <Button 
                            size="small" 
                            danger 
                            onClick={() => setCustomDefects(customDefects.filter((_, i) => i !== idx))}
                          >
                            ×
                          </Button>
                        </div>
                        
                        {/* Show uploaded images */}
                        {(uploadedImages[defect.defect_code] || []).length > 0 && (
                          <div style={{ marginTop: 6, marginLeft: 24, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {(uploadedImages[defect.defect_code] || []).map((file, fileIdx) => (
                              <div 
                                key={fileIdx}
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
                                  onClick={() => handleRemoveImage(defect.defect_code, fileIdx)}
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
                      </div>
                    ))}
                  </div>
                  
                  {/* Add Custom Defect */}
                  <div style={{ marginBottom: 16 }}>
                    {showCustomDefectInput ? (
                      <Space>
                        <Input
                          size="small"
                          placeholder="Nama defect custom"
                          value={customDefectName}
                          onChange={(e) => setCustomDefectName(e.target.value)}
                          onPressEnter={handleAddCustomDefect}
                          style={{ width: 200 }}
                        />
                        <Button size="small" type="primary" onClick={handleAddCustomDefect}>Tambah</Button>
                        <Button size="small" onClick={() => { setShowCustomDefectInput(false); setCustomDefectName(''); }}>Batal</Button>
                      </Space>
                    ) : (
                      <Button 
                        size="small" 
                        type="dashed" 
                        icon={<PlusOutlined />}
                        onClick={() => setShowCustomDefectInput(true)}
                      >
                        Tambah Defect Lainnya
                      </Button>
                    )}
                  </div>
                  
                  <Form.Item label="Catatan Defect">
                    <TextArea 
                      rows={2} 
                      placeholder="Catatan tambahan tentang defect..."
                      value={defectNotes}
                      onChange={(e) => setDefectNotes(e.target.value)}
                    />
                  </Form.Item>
                </>
              );
            }}
          </Form.Item>

          <Form.Item
            name="notes"
            label="Catatan"
          >
            <TextArea rows={4} placeholder="Catatan inspeksi dan alasan reject (jika ada)..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Defect Breakdown Form */}
      <DefectBreakdownForm
        visible={defectBreakdownVisible}
        onCancel={() => {
          setDefectBreakdownVisible(false);
          setSelectedInspection(null);
        }}
        onSuccess={handleDefectBreakdownSuccess}
        inspectionId={selectedInspection?.id}
        inspectionNumber={selectedInspection?.inspection_number}
        rejectedQty={selectedInspection?.quantity_failed || 0}
        itemType={selectedInspection?.item_type || 'product'}
        existingDefects={selectedInspection?.defects || []}
      />

      {/* Defect Return to F1 Modal */}
      <Modal
        title="Return Defect ke Factory 1"
        open={defectReturnModalVisible}
        onCancel={() => {
          setDefectReturnModalVisible(false);
          setSelectedDefect(null);
          setReturnCreated(false);
          setReturnTransferId(null);
          defectReturnForm.resetFields();
        }}
        footer={[
          <Button 
            key="cancel" 
            onClick={() => {
              setDefectReturnModalVisible(false);
              setSelectedDefect(null);
              setReturnCreated(false);
              setReturnTransferId(null);
              defectReturnForm.resetFields();
            }}
          >
            {returnCreated ? 'Tutup' : 'Batal'}
          </Button>,
          !returnCreated && (
            <Button 
              key="submit" 
              type="primary" 
              onClick={handleDefectReturnSubmit}
            >
              Buat Permintaan Return
            </Button>
          )
        ]}
        width={600}
      >
        {selectedDefect && (
          <div>
            <Alert
              message="Informasi Defect"
              description={
                <div>
                  <p><strong>Tipe:</strong> {selectedDefect.defect_type}</p>
                  <p><strong>Kategori:</strong> <Tag color={selectedDefect.defect_category === 'critical' ? 'red' : selectedDefect.defect_category === 'major' ? 'orange' : 'blue'}>{selectedDefect.defect_category?.toUpperCase()}</Tag></p>
                  <p><strong>Quantity:</strong> {selectedDefect.quantity} pcs</p>
                  {selectedDefect.description && <p><strong>Deskripsi:</strong> {selectedDefect.description}</p>}
                </div>
              }
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
            />

            {!returnCreated ? (
              <>
                <Alert
                  message="Proses Return"
                  description="Permintaan return akan dibuat dengan status PENDING. Supervisor/Admin akan mereview dan menyetujui di halaman Returns Management."
                  type="warning"
                  showIcon
                  style={{ marginBottom: 16 }}
                />

                <Form
                  form={defectReturnForm}
                  layout="vertical"
                >
                  <Form.Item
                    name="notes"
                    label="Catatan Return (Opsional)"
                  >
                    <TextArea 
                      rows={4} 
                      placeholder="Catatan tambahan mengenai defect dan alasan return ke F1..."
                    />
                  </Form.Item>
                </Form>
              </>
            ) : (
              <Alert
                message="Permintaan Return Berhasil Dibuat!"
                description={
                  <div>
                    <p>Transfer ID: <strong>{returnTransferId}</strong></p>
                    <p>Status: <Tag color="orange">PENDING</Tag></p>
                    <p style={{ marginTop: 8 }}>
                      Permintaan return akan direview oleh Supervisor/Admin di halaman <strong>Returns Management</strong>.
                      Setelah disetujui dan status menjadi <strong>SHIPPED</strong>, Surat Jalan dapat digenerate dari halaman tersebut.
                    </p>
                  </div>
                }
                type="success"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}
          </div>
        )}
      </Modal>

      {/* Camera Modal */}
      <Modal
        title="Ambil Foto Defect"
        open={cameraModalVisible}
        onCancel={handleCloseCameraModal}
        footer={[
          <Button key="cancel" onClick={handleCloseCameraModal}>
            Batal
          </Button>,
          <Button key="capture" type="primary" onClick={handleTakePhoto}>
            📸 Ambil Foto
          </Button>
        ]}
        width={700}
        centered
      >
        <div style={{ textAlign: 'center' }}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            style={{
              width: '100%',
              maxWidth: '640px',
              height: 'auto',
              borderRadius: 8,
              backgroundColor: '#000',
              marginBottom: 16
            }}
          />
          <canvas ref={canvasRef} style={{ display: 'none' }} />
          <Alert
            message="Tips"
            description="Posisikan kamera dengan baik untuk hasil foto yang jelas. Klik tombol 'Ambil Foto' untuk mengambil gambar."
            type="info"
            showIcon
          />
        </div>
      </Modal>
    </div>
  );
};

// Helper function for status color
const getStatusColor = (status) => {
  const colors = {
    'pending': 'orange',
    'in_progress': 'blue',
    'completed': 'green',
    'cancelled': 'red',
    'passed': 'green',
    'failed': 'red',
    'partial': 'orange'
  };
  return colors[status] || 'default';
};

export default QCInspections;
