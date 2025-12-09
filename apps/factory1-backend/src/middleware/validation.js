const { body, param, query, validationResult } = require('express-validator');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: errors.array()
    });
  }
  next();
};

// User validation for creation
const validateUser = [
  body('username').notEmpty().withMessage('Username is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('full_name').notEmpty().withMessage('Full name is required'),
  // Accept both legacy role and new role_id
  body('role').isIn(['admin', 'viewer', 'staff']).withMessage('Invalid role').optional(),
  body('role_id').isInt().withMessage('Valid role_id is required').optional(),
  body('primary_facility_id').isInt().withMessage('Valid primary_facility_id is required').optional(),
  body('email').isEmail().withMessage('Valid email is required').optional(),
  // At least role or role_id must be provided
  body().custom((value, { req }) => {
    if (!req.body.role && !req.body.role_id) {
      throw new Error('Either role or role_id must be provided');
    }
    return true;
  }),
  handleValidationErrors
];

// User validation for update (all fields optional)
const validateUserUpdate = [
  body('username').notEmpty().withMessage('Username cannot be empty').optional(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters').optional(),
  body('full_name').notEmpty().withMessage('Full name cannot be empty').optional(),
  body('role').isIn(['admin', 'viewer', 'staff']).withMessage('Invalid role').optional(),
  body('role_id').isInt().withMessage('Valid role_id must be integer').optional(),
  body('primary_facility_id').isInt().withMessage('Valid primary_facility_id must be integer').optional(),
  body('email').isEmail().withMessage('Valid email is required').optional(),
  body('is_active').isBoolean().withMessage('is_active must be boolean').optional(),
  handleValidationErrors
];

// Supplier validation
const validateSupplier = [
  body('name').notEmpty().withMessage('Supplier name is required'),
  body('phone').isMobilePhone().withMessage('Valid phone number is required').optional(),
  handleValidationErrors
];

// Customer validation
const validateCustomer = [
  body('name').notEmpty().withMessage('Customer name is required'),
  body('phone').isMobilePhone().withMessage('Valid phone number is required'),
  body('type').isIn(['retail', 'wholesale']).withMessage('Invalid customer type'),
  handleValidationErrors
];

// Material validation (for CREATE)
const validateMaterial = [
  body('sku').notEmpty().withMessage('SKU is required'),
  body('name').notEmpty().withMessage('Material name is required'),
  body('unit').notEmpty().withMessage('Unit is required'),
  body('unit_price').isDecimal().withMessage('Unit price must be a decimal number'),
  body('stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  body('min_stock').isInt({ min: 0 }).withMessage('Min stock must be a non-negative integer'),
  handleValidationErrors
];

// Material validation (for UPDATE) - without stock validation
const validateMaterialUpdate = [
  body('sku').optional().notEmpty().withMessage('SKU cannot be empty'),
  body('name').optional().notEmpty().withMessage('Material name cannot be empty'),
  body('unit').optional().notEmpty().withMessage('Unit cannot be empty'),
  body('unit_price').optional().isDecimal().withMessage('Unit price must be a decimal number'),
  body('min_stock').optional().isInt({ min: 0 }).withMessage('Min stock must be a non-negative integer'),
  // Stock field validation removed - should not be updated directly
  handleValidationErrors
];

// Product validation (for CREATE)
const validateProduct = [
  body('sku').notEmpty().withMessage('SKU is required'),
  body('name').notEmpty().withMessage('Product name is required'),
  body('type').isIn(['sendal', 'boot']).withMessage('Invalid product type'),
  body('unit_price').isDecimal().withMessage('Unit price must be a decimal number'),
  body('stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  body('min_stock').isInt({ min: 0 }).withMessage('Min stock must be a non-negative integer'),
  handleValidationErrors
];

// Product validation (for UPDATE) - without stock validation
const validateProductUpdate = [
  body('sku').optional().notEmpty().withMessage('SKU cannot be empty'),
  body('name').optional().notEmpty().withMessage('Product name cannot be empty'),
  body('type').optional().isIn(['sendal', 'boot']).withMessage('Invalid product type'),
  body('unit_price').optional().isDecimal().withMessage('Unit price must be a decimal number'),
  body('min_stock').optional().isInt({ min: 0 }).withMessage('Min stock must be a non-negative integer'),
  // Stock field validation removed - should not be updated directly
  handleValidationErrors
];

// BOM validation (for create) - Support both single and batch format
const validateBOM = [
  body('product_id').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  
  // Custom validator for batch vs single mode
  body().custom((value, { req }) => {
    const { materials, material_id, quantity } = req.body;
    
    // Batch mode: materials array
    if (materials !== undefined) {
      if (!Array.isArray(materials)) {
        throw new Error('Materials must be an array');
      }
      if (materials.length === 0) {
        throw new Error('At least one material is required');
      }
      
      // Validate each material in array
      materials.forEach((mat, index) => {
        if (!mat.material_id || !Number.isInteger(mat.material_id) || mat.material_id < 1) {
          throw new Error(`Material #${index + 1}: Valid material ID is required`);
        }
        if (!mat.quantity || isNaN(mat.quantity) || parseFloat(mat.quantity) <= 0) {
          throw new Error(`Material #${index + 1}: Quantity must be a positive number`);
        }
      });
      
      return true;
    }
    
    // Single mode: material_id + quantity (legacy/edit mode)
    if (material_id !== undefined || quantity !== undefined) {
      if (!material_id || !Number.isInteger(material_id) || material_id < 1) {
        throw new Error('Valid material ID is required');
      }
      if (!quantity || isNaN(quantity) || parseFloat(quantity) <= 0) {
        throw new Error('Quantity must be a positive number');
      }
      return true;
    }
    
    // Neither format provided
    throw new Error('Either materials array or material_id+quantity must be provided');
  }),
  
  handleValidationErrors
];

// BOM validation for update (all fields optional)
const validateBOMUpdate = [
  body('product_id').isInt({ min: 1 }).withMessage('Valid product ID is required').optional(),
  body('material_id').isInt({ min: 1 }).withMessage('Valid material ID is required').optional(),
  body('quantity').isDecimal({ gt: 0 }).withMessage('Quantity must be a positive number').optional(),
  handleValidationErrors
];

// Purchase Order validation
const validatePurchaseOrder = [
  body('po_number').optional({ values: 'falsy' }).notEmpty().withMessage('PO number cannot be empty if provided'),
  body('supplier_id').isInt({ min: 1 }).withMessage('Valid supplier ID is required'),
  body('order_date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Valid order date is required (YYYY-MM-DD)'),
  body('status').optional().isIn(['pending', 'approved', 'received', 'cancelled']).withMessage('Invalid status'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.material_id').isInt({ min: 1 }).withMessage('Valid material ID is required for each item'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer for each item'),
  body('items.*.price').isFloat({ min: 0 }).withMessage('Price must be a non-negative number for each item'),
  handleValidationErrors
];

// PO Item validation
const validatePOItem = [
  body('material_id').isInt({ min: 1 }).withMessage('Valid material ID is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer'),
  body('price').isDecimal({ min: 0 }).withMessage('Price must be a non-negative decimal'),
  handleValidationErrors
];

// Work Order validation
const validateWorkOrder = [
  body('wo_number').optional({ values: 'falsy' }).notEmpty().withMessage('WO number cannot be empty if provided'),
  body('product_id').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('quantity_planned').isInt({ min: 1 }).withMessage('Planned quantity must be a positive integer'),
  body('status').optional().isIn(['pending', 'in_progress', 'completed', 'cancelled']).withMessage('Invalid status'),
  handleValidationErrors
];

const validateWorkOrderUpdate = [
  body('wo_number').optional({ values: 'falsy' }).notEmpty().withMessage('WO number cannot be empty if provided'),
  body('product_id').optional().isInt({ min: 1 }).withMessage('Valid product ID must be an integer'),
  body('quantity_planned').optional().isInt({ min: 1 }).withMessage('Planned quantity must be a positive integer'),
  body('status').optional().isIn(['pending', 'in_progress', 'completed', 'cancelled']).withMessage('Invalid status'),
  handleValidationErrors
];

// Sales Order validation
const validateSalesOrder = [
  body('so_number').optional({ values: 'falsy' }).notEmpty().withMessage('SO number cannot be empty if provided'),
  body('customer_id').isInt({ min: 1 }).withMessage('Valid customer ID is required'),
  body('order_date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Valid order date is required (YYYY-MM-DD)'),
  body('status').optional().isIn(['pending', 'confirmed', 'shipped', 'completed', 'cancelled']).withMessage('Invalid status'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('Valid product ID is required for each item'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer for each item'),
  body('items.*.price').isFloat({ min: 0 }).withMessage('Price must be a non-negative number for each item'),
  handleValidationErrors
];

// SO Item validation
const validateSOItem = [
  body('product_id').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer'),
  body('price').isDecimal({ min: 0 }).withMessage('Price must be a non-negative decimal'),
  handleValidationErrors
];

// Stock Log validation
const validateStockLog = [
  body('item_type').isIn(['material', 'product']).withMessage('Invalid item type'),
  body('item_id').isInt({ min: 1 }).withMessage('Valid item ID is required'),
  body('movement_type').isIn(['in', 'out', 'adjust']).withMessage('Invalid movement type'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer'),
  handleValidationErrors
];

// ID parameter validation
const validateId = [
  param('id').isInt({ min: 1 }).withMessage('Valid ID is required'),
  handleValidationErrors
];

// Pagination query validation
const validatePagination = [
  query('page').isInt({ min: 1 }).withMessage('Page must be a positive integer').optional(),
  query('limit').isInt({ min: 1, max: 10000 }).withMessage('Limit must be between 1 and 10000').optional(), // Increased from 100 to 10000 for development
  handleValidationErrors
];

module.exports = {
  validateUser,
  validateUserUpdate,
  validateSupplier,
  validateCustomer,
  validateMaterial,
  validateMaterialUpdate,
  validateProduct,
  validateProductUpdate,
  validateBOM,
  validateBOMUpdate,
  validatePurchaseOrder,
  validatePOItem,
  validateWorkOrder,
  validateWorkOrderUpdate,
  validateSalesOrder,
  validateSOItem,
  validateStockLog,
  validateId,
  validatePagination
};