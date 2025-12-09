const { QueryTypes } = require('sequelize');

// Get all suppliers with pagination and search
const getSuppliers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status } = req.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];
    
    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }
    
    if (search) {
      conditions.push('(name LIKE ? OR contact LIKE ? OR phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM suppliers ${where}`, 
      { replacements: params, type: QueryTypes.SELECT }
    );
    const total = countResult[0].total;
    
    // Get paginated suppliers
    const rows = await req.factoryDb.query(
      `SELECT * FROM suppliers ${where} ORDER BY name ASC LIMIT ? OFFSET ?`, 
      { 
        replacements: [...params, parseInt(limit), parseInt(offset)], 
        type: QueryTypes.SELECT 
      }
    );

    console.log(`Retrieved ${rows.length} suppliers (page ${page})`);
    
    res.status(200).json({ 
      success: true, 
      data: rows, 
      meta: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error getting suppliers:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get supplier by ID
const getSupplierById = async (req, res) => {
  try {
    const { id } = req.params;

    const suppliers = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    if (!suppliers || suppliers.length === 0) {
      console.warn(`Supplier not found: ID ${id}`);
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    const supplier = suppliers[0];

    // Get associated materials
    const materials = await req.factoryDb.query(
      `SELECT id, name, sku, stock FROM raw_materials WHERE supplier_id = ? ORDER BY name ASC`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );

    // Get recent purchase orders
    const purchaseOrders = await req.factoryDb.query(
      `SELECT id, po_number, order_date, status, total_amount FROM purchase_orders WHERE supplier_id = ? ORDER BY order_date DESC LIMIT 5`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );

    supplier.materials = materials;
    supplier.purchaseOrders = purchaseOrders;

    console.log(`Retrieved supplier: ${supplier.name} (ID: ${id})`);
    res.status(200).json({ success: true, data: supplier });
  } catch (error) {
    console.error(`Error getting supplier ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create new supplier
const createSupplier = async (req, res) => {
  const t = await req.factoryDb.transaction();
  try {
    const { name, contact, phone, address, status = 'active', materials } = req.body;

    // Validate required fields
    if (!name) {
      await t.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Supplier name is required' 
      });
    }

    const insertFields = ['name', 'contact', 'phone', 'address', 'status'];
    // Normalize undefined -> null to avoid positional replacement errors from the SQL driver
    const values = [
      name !== undefined ? name : null,
      contact !== undefined ? contact : null,
      phone !== undefined ? phone : null,
      address !== undefined ? address : null,
      status !== undefined ? status : null
    ];
    const placeholders = insertFields.map(() => '?').join(', ');

    const [insertId] = await req.factoryDb.query(
      `INSERT INTO suppliers (${insertFields.join(',')}) VALUES (${placeholders})`,
      { replacements: values, type: QueryTypes.INSERT, transaction: t }
    );

    // Some DB drivers/dialects return different shapes from raw INSERT queries.
    // To be robust, fetch the created supplier by name (most tests use unique names) to obtain the ID.
    let supplierId = insertId;
    if (!supplierId) {
      const createdRows = await req.factoryDb.query(
        `SELECT * FROM suppliers WHERE name = ? ORDER BY id DESC LIMIT 1`,
        { replacements: [name], type: QueryTypes.SELECT, transaction: t }
      );
      if (createdRows && createdRows.length > 0) {
        supplierId = createdRows[0].id;
      }
    }

    // Add materials if provided
    let materialsAdded = 0;
    if (materials && Array.isArray(materials) && materials.length > 0) {
      for (const material of materials) {
        const { material_id, price, currency = 'IDR', lead_time_days, minimum_order_qty, notes } = material;
        if (material_id) {
          // Check if material exists
          const mats = await req.factoryDb.query(
            `SELECT * FROM raw_materials WHERE id = ?`,
            { replacements: [material_id], type: QueryTypes.SELECT, transaction: t }
          );

          if (mats && mats.length > 0) {
            // Insert supplier_material
            await req.factoryDb.query(
              `INSERT INTO supplier_materials 
               (supplier_id, material_id, price, currency, lead_time_days, minimum_order_qty, notes, is_active, created_at, updated_at) 
               VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, NOW(), NOW())`,
              { 
                replacements: [
                  supplierId, 
                  material_id, 
                  price || null, 
                  currency, 
                  lead_time_days || null, 
                  minimum_order_qty || null, 
                  notes || null
                ],
                transaction: t 
              }
            );
            materialsAdded++;
          }
        }
      }
    }

    await t.commit();

    const suppliers = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ? LIMIT 1`, 
      { replacements: [supplierId], type: QueryTypes.SELECT }
    );

    const supplier = suppliers[0];
      // Ensure supplier.id is set (some drivers may return different shapes)
      if (supplier && !supplier.id) supplier.id = supplierId;

      console.log(`New supplier created: ${supplier ? supplier.name : 'UNKNOWN'} (ID: ${supplier ? supplier.id : supplierId}) with ${materialsAdded} materials`);
      res.status(201).json({ 
        success: true, 
        message: `Supplier created successfully${materialsAdded > 0 ? ` with ${materialsAdded} material(s)` : ''}`, 
        id: supplier ? supplier.id : supplierId,
        data: supplier 
      });
  } catch (error) {
    if (t && !t.finished) await t.rollback();
    console.error('Error creating supplier:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update supplier
const updateSupplier = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if supplier exists
    const existing = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (!existing || existing.length === 0) {
      console.warn(`Supplier update failed: Supplier ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    // Build update query
    const setParts = [];
    const params = [];
    const allowedFields = ['name', 'contact', 'phone', 'address', 'status'];
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        setParts.push(`${field} = ?`);
        params.push(req.body[field]);
      }
    });

    if (setParts.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'No valid fields to update' 
      });
    }

    params.push(id);

    await req.factoryDb.query(
      `UPDATE suppliers SET ${setParts.join(', ')} WHERE id = ?`, 
      { replacements: params, type: QueryTypes.UPDATE }
    );

    const updated = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );

    const supplier = updated[0];
    console.log(`Supplier updated: ${supplier.name} (ID: ${id})`);
    res.status(200).json({ 
      success: true, 
      message: 'Supplier updated successfully', 
      data: supplier 
    });
  } catch (error) {
    console.error(`Error updating supplier ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete supplier
const deleteSupplier = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if supplier exists
    const existing = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ? LIMIT 1`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (!existing || existing.length === 0) {
      console.warn(`Supplier deletion failed: Supplier ID ${id} not found`);
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    // Check for active purchase orders (pending or approved)
    const poCount = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM purchase_orders WHERE supplier_id = ? AND status IN ('pending','approved')`, 
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (poCount[0].count > 0) {
      console.warn(`Supplier deletion blocked: Supplier ID ${id} has ${poCount[0].count} active purchase orders`);
      return res.status(400).json({ 
        success: false, 
        message: `Tidak dapat menghapus pemasok. Masih ada ${poCount[0].count} pesanan pembelian aktif (pending/approved).` 
      });
    }

    // Before deleting supplier:
    // 1. Remove from supplier_materials junction table
    await req.factoryDb.query(
      `DELETE FROM supplier_materials WHERE supplier_id = ?`, 
      { replacements: [id], type: QueryTypes.DELETE }
    );

    // 2. Set supplier_id to NULL for materials (don't delete materials)
    await req.factoryDb.query(
      `UPDATE raw_materials SET supplier_id = NULL WHERE supplier_id = ?`, 
      { replacements: [id], type: QueryTypes.UPDATE }
    );

    // 3. Set supplier_id to NULL for all purchase orders (preserve history)
    await req.factoryDb.query(
      `UPDATE purchase_orders SET supplier_id = NULL WHERE supplier_id = ?`, 
      { replacements: [id], type: QueryTypes.UPDATE }
    );

    // 4. Delete the supplier
    await req.factoryDb.query(
      `DELETE FROM suppliers WHERE id = ?`, 
      { replacements: [id], type: QueryTypes.DELETE }
    );

    console.log(`Supplier deleted: ${existing[0].name} (ID: ${id})`);
    res.status(200).json({ 
      success: true, 
      message: 'Supplier deleted successfully' 
    });
  } catch (error) {
    console.error(`Error deleting supplier ID ${req.params.id}:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get materials for a specific supplier
const getSupplierMaterials = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if supplier exists
    const suppliers = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (!suppliers || suppliers.length === 0) {
      return res.status(404).json({ success: false, message: 'Supplier tidak ditemukan' });
    }

    // Get supplier materials with material details
    const materials = await req.factoryDb.query(
      `SELECT sm.*, 
              rm.id as material_id, rm.sku, rm.name as material_name, 
              rm.unit, rm.stock as current_stock, rm.unit_price
       FROM supplier_materials sm
       LEFT JOIN raw_materials rm ON sm.material_id = rm.id
       WHERE sm.supplier_id = ? AND sm.is_active = TRUE
       ORDER BY rm.name ASC`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    // Transform to nested structure expected by frontend
    const formattedMaterials = materials.map(sm => ({
      supplier_id: sm.supplier_id,
      material_id: sm.material_id,
      price: sm.price,
      currency: sm.currency,
      lead_time_days: sm.lead_time_days,
      minimum_order_qty: sm.minimum_order_qty,
      notes: sm.notes,
      Material: {
        id: sm.material_id,
        sku: sm.sku,
        name: sm.material_name,
        unit: sm.unit,
        stock: sm.current_stock,
        unit_price: sm.unit_price
      }
    }));

    console.log(`Retrieved ${formattedMaterials.length} materials for supplier ID ${id}`);
    res.status(200).json({ 
      success: true, 
      data: formattedMaterials 
    });
  } catch (error) {
    console.error(`Error getting supplier materials:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Add materials to supplier
const addSupplierMaterials = async (req, res) => {
  const t = await req.factoryDb.transaction();
  
  try {
    const { id } = req.params;
    const { material_id: singleMaterialId, price: singlePrice, currency: singleCurrency = 'IDR', lead_time_days: singleLeadTime, minimum_order_qty: singleMinOrder, notes: singleNotes, materials: materialsArray } = req.body;

    // Support two formats: single material_id or array of materials
    let materialsToProcess = [];
    if (singleMaterialId) {
      // Single material format: { material_id, price, ... }
      materialsToProcess = [{
        material_id: singleMaterialId,
        price: singlePrice,
        currency: singleCurrency,
        lead_time_days: singleLeadTime,
        minimum_order_qty: singleMinOrder,
        notes: singleNotes
      }];
    } else if (materialsArray && Array.isArray(materialsArray) && materialsArray.length > 0) {
      // Array format: { materials: [{ material_id, price, ... }, ...] }
      materialsToProcess = materialsArray;
    } else {
      await t.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Material ID atau materials array harus disediakan' 
      });
    }

    // Check if supplier exists
    const suppliers = await req.factoryDb.query(
      `SELECT * FROM suppliers WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT, transaction: t }
    );

    if (!suppliers || suppliers.length === 0) {
      await t.rollback();
      return res.status(404).json({ success: false, message: 'Supplier tidak ditemukan' });
    }

    const results = [];
    const errors = [];

    for (const material of materialsToProcess) {
      const { material_id, price, currency = 'IDR', lead_time_days, minimum_order_qty, notes } = material;

      // Check if material exists
      const mats = await req.factoryDb.query(
        `SELECT * FROM raw_materials WHERE id = ?`,
        { replacements: [material_id], type: QueryTypes.SELECT, transaction: t }
      );

      if (!mats || mats.length === 0) {
        errors.push(`Material ID ${material_id} tidak ditemukan`);
        continue;
      }
      
      const mat = mats[0];

      // Check if already exists
      const existingRecords = await req.factoryDb.query(
        `SELECT * FROM supplier_materials WHERE supplier_id = ? AND material_id = ?`,
        { replacements: [id, material_id], type: QueryTypes.SELECT, transaction: t }
      );

      if (existingRecords && existingRecords.length > 0) {
        errors.push(`Material ${mat.name} (${mat.sku}) sudah ada untuk supplier ini`);
        continue;
      }

      // Insert supplier_material
      await req.factoryDb.query(
        `INSERT INTO supplier_materials 
         (supplier_id, material_id, price, currency, lead_time_days, minimum_order_qty, notes, is_active, created_at, updated_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, NOW(), NOW())`,
        { 
          replacements: [
            id, 
            material_id, 
            price, 
            currency, 
            lead_time_days || null, 
            minimum_order_qty || null, 
            notes || null
          ],
          transaction: t 
        }
      );

      results.push({
        material_id,
        material_name: mat.name,
        sku: mat.sku
      });
    }

    await t.commit();

    if (results.length === 0 && errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Gagal menambahkan material',
        errors
      });
    }

    console.log(`Added ${results.length} materials to supplier ID ${id}`);
    res.status(201).json({ 
      success: true, 
      message: `${results.length} material berhasil ditambahkan`,
      data: results,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    if (t && !t.finished) await t.rollback();
    console.error(`Error adding supplier materials:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update supplier material details
const updateSupplierMaterial = async (req, res) => {
  try {
    const { id, materialId } = req.params;
    const { price, currency, lead_time_days, minimum_order_qty, notes, is_active } = req.body;

    // Check if exists
    const existingRecords = await req.factoryDb.query(
      `SELECT * FROM supplier_materials WHERE supplier_id = ? AND material_id = ?`,
      { replacements: [id, materialId], type: QueryTypes.SELECT }
    );

    if (!existingRecords || existingRecords.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Supplier material tidak ditemukan' 
      });
    }
    
    const existing = existingRecords[0];

    // Update
    await req.factoryDb.query(
      `UPDATE supplier_materials 
       SET price = ?, currency = ?, lead_time_days = ?, minimum_order_qty = ?, 
           notes = ?, is_active = ?, updated_at = NOW()
       WHERE supplier_id = ? AND material_id = ?`,
      { 
        replacements: [
          price !== undefined ? price : existing.price,
          currency || existing.currency,
          lead_time_days !== undefined ? lead_time_days : existing.lead_time_days,
          minimum_order_qty !== undefined ? minimum_order_qty : existing.minimum_order_qty,
          notes !== undefined ? notes : existing.notes,
          is_active !== undefined ? is_active : existing.is_active,
          id,
          materialId
        ]
      }
    );

    console.log(`Updated supplier material: Supplier ${id}, Material ${materialId}`);
    res.status(200).json({ 
      success: true, 
      message: 'Material supplier berhasil diperbarui' 
    });
  } catch (error) {
    console.error(`Error updating supplier material:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Remove material from supplier
const removeSupplierMaterial = async (req, res) => {
  try {
    const { id, materialId } = req.params;

    // Check if exists
    const existingRecords = await req.factoryDb.query(
      `SELECT * FROM supplier_materials WHERE supplier_id = ? AND material_id = ?`,
      { replacements: [id, materialId], type: QueryTypes.SELECT }
    );

    if (!existingRecords || existingRecords.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Supplier material tidak ditemukan' 
      });
    }

    // Delete
    await req.factoryDb.query(
      `DELETE FROM supplier_materials WHERE supplier_id = ? AND material_id = ?`,
      { replacements: [id, materialId] }
    );

    console.log(`Removed material ${materialId} from supplier ${id}`);
    res.status(200).json({ 
      success: true, 
      message: 'Material berhasil dihapus dari supplier' 
    });
  } catch (error) {
    console.error(`Error removing supplier material:`, error);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierMaterials,
  addSupplierMaterials,
  updateSupplierMaterial,
  removeSupplierMaterial
};
