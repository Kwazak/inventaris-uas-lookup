const { QueryTypes } = require('sequelize');

// Run supplier materials migration
const runSupplierMaterialsMigration = async (req, res) => {
  const t = await req.factoryDb.transaction();
  
  try {
    console.log('Starting supplier_materials migration...');
    
    // Create supplier_materials table
    await req.factoryDb.query(`
      CREATE TABLE IF NOT EXISTS supplier_materials (
        id INT PRIMARY KEY AUTO_INCREMENT,
        supplier_id INT NOT NULL,
        material_id INT NOT NULL,
        price DECIMAL(15,2),
        currency VARCHAR(10) DEFAULT 'IDR',
        lead_time_days INT,
        minimum_order_qty DECIMAL(10,2),
        notes TEXT,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE,
        FOREIGN KEY (material_id) REFERENCES raw_materials(id) ON DELETE CASCADE,
        UNIQUE KEY unique_supplier_material (supplier_id, material_id),
        INDEX idx_supplier_id (supplier_id),
        INDEX idx_material_id (material_id)
      )
    `, { transaction: t });
    
    console.log('✓ Table supplier_materials created');
    
    // Seed sample data
    // Get first 3 suppliers
    const suppliers = await req.factoryDb.query(
      `SELECT id FROM suppliers ORDER BY id LIMIT 3`,
      { type: QueryTypes.SELECT, transaction: t }
    );
    
    // Get materials
    const materials = await req.factoryDb.query(
      `SELECT id FROM raw_materials ORDER BY id LIMIT 14`,
      { type: QueryTypes.SELECT, transaction: t }
    );
    
    if (suppliers.length > 0 && materials.length > 0) {
      // Supplier 1 supplies materials 1,2,3
      if (suppliers[0] && materials.length >= 3) {
        await req.factoryDb.query(`
          INSERT INTO supplier_materials (supplier_id, material_id, price, lead_time_days, minimum_order_qty) 
          VALUES 
            (${suppliers[0].id}, ${materials[0].id}, 250000, 7, 10),
            (${suppliers[0].id}, ${materials[1].id}, 180000, 7, 10),
            (${suppliers[0].id}, ${materials[2].id}, 45000, 5, 50)
          ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP
        `, { transaction: t });
      }
      
      // Supplier 2 supplies materials 4,5,6
      if (suppliers[1] && materials.length >= 6) {
        await req.factoryDb.query(`
          INSERT INTO supplier_materials (supplier_id, material_id, price, lead_time_days, minimum_order_qty)
          VALUES
            (${suppliers[1].id}, ${materials[3].id}, 15000, 3, 100),
            (${suppliers[1].id}, ${materials[4].id}, 8000, 3, 200),
            (${suppliers[1].id}, ${materials[5].id}, 25000, 5, 50)
          ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP
        `, { transaction: t });
      }
      
      // Supplier 3 supplies materials 7,8,9
      if (suppliers[2] && materials.length >= 9) {
        await req.factoryDb.query(`
          INSERT INTO supplier_materials (supplier_id, material_id, price, lead_time_days, minimum_order_qty)
          VALUES
            (${suppliers[2].id}, ${materials[6].id}, 5000, 2, 200),
            (${suppliers[2].id}, ${materials[7].id}, 35000, 7, 20),
            (${suppliers[2].id}, ${materials[8].id}, 12000, 5, 100)
          ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP
        `, { transaction: t });
      }
      
      console.log('✓ Sample data seeded');
    }
    
    await t.commit();
    
    // Get count
    const countResult = await req.factoryDb.query(
      `SELECT COUNT(*) as total FROM supplier_materials`,
      { type: QueryTypes.SELECT }
    );
    
    res.status(200).json({
      success: true,
      message: 'Migration completed successfully',
      data: {
        table_created: true,
        sample_data_count: countResult[0].total
      }
    });
    
  } catch (error) {
    if (t && !t.finished) await t.rollback();
    console.error('Migration error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

module.exports = {
  runSupplierMaterialsMigration
};
