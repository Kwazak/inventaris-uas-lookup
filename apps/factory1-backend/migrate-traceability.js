/**
 * TRACEABILITY & QC MIGRATION SCRIPT
 * Creates all missing tables for:
 * 1. Product Genealogy (Parent-Child traceability)
 * 2. Batch Tracking
 * 3. Inter-Factory Returns with Disposition
 * 4. Receiving QC Inspections
 * 5. Assembly Sessions
 * 
 * Run this script on BOTH factory1_inventory and factory2_inventory databases
 */
require('dotenv').config();
const mysql = require('mysql2/promise');

const MIGRATIONS = {
  
  // 1. BATCHES TABLE - Core batch tracking
  batches: `
    CREATE TABLE IF NOT EXISTS batches (
      id INT AUTO_INCREMENT PRIMARY KEY,
      batch_number VARCHAR(50) NOT NULL UNIQUE,
      
      -- Item reference (either product or material)
      product_id INT NULL,
      material_id INT NULL,
      item_type ENUM('finished_goods', 'semi_finished', 'raw_material') NOT NULL,
      
      -- Quantity & Status
      initial_quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
      current_quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
      unit VARCHAR(20) DEFAULT 'pcs',
      status ENUM('available', 'reserved', 'in_transit', 'consumed', 'expired', 'scrapped') DEFAULT 'available',
      
      -- Dates
      manufactured_date DATE NULL,
      expiry_date DATE NULL,
      
      -- Source info
      factory_id INT NOT NULL,
      source_type ENUM('production', 'purchase', 'transfer', 'assembly', 'return') DEFAULT 'production',
      source_reference_id INT NULL,
      source_reference_type VARCHAR(50) NULL,
      
      -- Audit
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_batch_number (batch_number),
      INDEX idx_batch_product (product_id),
      INDEX idx_batch_material (material_id),
      INDEX idx_batch_factory (factory_id),
      INDEX idx_batch_status (status),
      INDEX idx_batch_item_type (item_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 2. BATCH_INVENTORY - Stock per batch per location
  batch_inventory: `
    CREATE TABLE IF NOT EXISTS batch_inventory (
      id INT AUTO_INCREMENT PRIMARY KEY,
      batch_id INT NOT NULL,
      factory_id INT NOT NULL,
      
      -- Stock levels
      quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
      reserved_quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
      available_quantity DECIMAL(15,2) GENERATED ALWAYS AS (quantity - reserved_quantity) STORED,
      
      -- Status
      status ENUM('available', 'quarantine', 'hold', 'depleted') DEFAULT 'available',
      
      -- Location within factory (optional)
      warehouse_location VARCHAR(100) NULL,
      
      -- Timestamps
      last_movement_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      UNIQUE KEY uk_batch_factory (batch_id, factory_id),
      INDEX idx_bi_factory (factory_id),
      INDEX idx_bi_status (status),
      
      FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 3. PRODUCT_GENEALOGY - Parent-Child batch relationship for traceability
  product_genealogy: `
    CREATE TABLE IF NOT EXISTS product_genealogy (
      id INT AUTO_INCREMENT PRIMARY KEY,
      
      -- Parent: Output batch (finished product)
      parent_batch_id INT NOT NULL,
      parent_batch_number VARCHAR(50) NOT NULL,
      parent_product_id INT NULL,
      parent_product_name VARCHAR(255) NULL,
      
      -- Child: Input component batch
      child_batch_id INT NOT NULL,
      child_batch_number VARCHAR(50) NOT NULL,
      child_product_id INT NULL,
      child_material_id INT NULL,
      child_item_type ENUM('finished_goods', 'semi_finished', 'raw_material') NOT NULL,
      child_item_name VARCHAR(255) NULL,
      
      -- Quantity consumed
      quantity_used DECIMAL(15,2) NOT NULL,
      unit VARCHAR(20) DEFAULT 'pcs',
      
      -- Assembly context
      assembly_session_id INT NULL,
      work_order_id INT NULL,
      assembly_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      assembled_by INT NULL,
      factory_id INT DEFAULT 2,
      
      -- Audit
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      
      INDEX idx_genealogy_parent (parent_batch_id),
      INDEX idx_genealogy_child (child_batch_id),
      INDEX idx_genealogy_assembly_date (assembly_date),
      INDEX idx_genealogy_wo (work_order_id),
      
      FOREIGN KEY (parent_batch_id) REFERENCES batches(id) ON DELETE CASCADE,
      FOREIGN KEY (child_batch_id) REFERENCES batches(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 4. INTER_FACTORY_RETURNS - Return from F2 to F1
  inter_factory_returns: `
    CREATE TABLE IF NOT EXISTS inter_factory_returns (
      id INT AUTO_INCREMENT PRIMARY KEY,
      return_number VARCHAR(50) NOT NULL UNIQUE,
      
      -- Factory reference
      from_factory_id INT NOT NULL,
      to_factory_id INT NOT NULL,
      
      -- Original transfer reference (if applicable)
      original_transfer_id INT NULL,
      
      -- Status workflow
      status ENUM('draft', 'pending_approval', 'approved', 'shipped', 'received', 'completed', 'cancelled') DEFAULT 'draft',
      
      -- Disposition status (for F1 handling)
      disposition_status ENUM(
        'pending_evaluation',
        'under_evaluation', 
        'decision_made',
        'repair_in_progress',
        'repair_completed',
        'scrapped',
        'restocked',
        'downgraded',
        'closed'
      ) DEFAULT 'pending_evaluation',
      
      disposition_decision ENUM('repair', 'scrap', 'restock', 'downgrade') NULL,
      disposition_notes TEXT NULL,
      disposition_decided_by INT NULL,
      disposition_decided_at TIMESTAMP NULL,
      
      -- Repair tracking
      repair_work_order_id INT NULL,
      
      -- Restock tracking
      restocked_at TIMESTAMP NULL,
      restocked_batch_id INT NULL,
      
      -- Scrap tracking
      scrap_confirmed_at TIMESTAMP NULL,
      scrap_reason TEXT NULL,
      
      -- Request info
      return_reason ENUM('defective', 'wrong_item', 'excess', 'quality_issue', 'other') NOT NULL,
      return_notes TEXT NULL,
      
      -- Workflow tracking
      requested_by INT NULL,
      requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      approved_by INT NULL,
      approved_at TIMESTAMP NULL,
      shipped_by INT NULL,
      shipped_at TIMESTAMP NULL,
      received_by INT NULL,
      received_at TIMESTAMP NULL,
      completed_at TIMESTAMP NULL,
      
      -- Audit
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_return_number (return_number),
      INDEX idx_return_status (status),
      INDEX idx_return_disposition (disposition_status),
      INDEX idx_return_from_factory (from_factory_id),
      INDEX idx_return_to_factory (to_factory_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 5. INTER_FACTORY_RETURN_ITEMS - Line items for returns
  inter_factory_return_items: `
    CREATE TABLE IF NOT EXISTS inter_factory_return_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      return_id INT NOT NULL,
      
      -- Item reference
      item_type ENUM('product', 'material', 'semi_finished') NOT NULL,
      product_id INT NULL,
      material_id INT NULL,
      item_name VARCHAR(255) NULL,
      
      -- Batch reference
      batch_id INT NULL,
      batch_number VARCHAR(50) NULL,
      
      -- Quantities
      quantity_returned DECIMAL(15,2) NOT NULL,
      quantity_received DECIMAL(15,2) NULL DEFAULT 0,
      unit VARCHAR(20) DEFAULT 'pcs',
      
      -- Item-level disposition (can differ from parent)
      item_disposition ENUM('repair', 'scrap', 'restock', 'downgrade', 'pending') DEFAULT 'pending',
      
      -- Defect info
      defect_type VARCHAR(100) NULL,
      defect_description TEXT NULL,
      defect_photos JSON NULL,
      
      -- Audit
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_return_item_return (return_id),
      INDEX idx_return_item_batch (batch_id),
      INDEX idx_return_item_product (product_id),
      
      FOREIGN KEY (return_id) REFERENCES inter_factory_returns(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 6. RETURN_DISPOSITION_LOG - History of disposition changes
  return_disposition_log: `
    CREATE TABLE IF NOT EXISTS return_disposition_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      return_id INT NOT NULL,
      return_item_id INT NULL,
      
      -- State transition
      previous_status VARCHAR(50) NULL,
      new_status VARCHAR(50) NOT NULL,
      
      -- Decision details
      decision ENUM('repair', 'scrap', 'restock', 'downgrade') NULL,
      decision_reason TEXT NULL,
      
      -- Quantity affected
      quantity DECIMAL(15,2) NULL,
      
      -- Audit
      performed_by INT NOT NULL,
      performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      
      INDEX idx_disposition_return (return_id),
      INDEX idx_disposition_status (new_status),
      
      FOREIGN KEY (return_id) REFERENCES inter_factory_returns(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 7. RECEIVING_QC_INSPECTIONS - QC when F2 receives transfer from F1
  receiving_qc_inspections: `
    CREATE TABLE IF NOT EXISTS receiving_qc_inspections (
      id INT AUTO_INCREMENT PRIMARY KEY,
      
      -- Transfer reference
      transfer_id INT NOT NULL,
      transfer_item_id INT NULL,
      
      -- Item inspected
      batch_id INT NULL,
      batch_number VARCHAR(50) NULL,
      product_id INT NULL,
      product_name VARCHAR(255) NULL,
      
      -- Quantities
      received_quantity DECIMAL(15,2) NOT NULL,
      inspected_quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
      passed_quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
      rejected_quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
      
      -- QC Result
      qc_status ENUM('pending', 'in_progress', 'completed') DEFAULT 'pending',
      overall_result ENUM('passed', 'partial_pass', 'rejected') NULL,
      
      -- Inspector info
      inspector_id INT NOT NULL,
      inspection_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      inspection_notes TEXT NULL,
      
      -- Defects found (JSON array)
      defects_found JSON DEFAULT NULL,
      -- Format: [{"type": "scratch", "quantity": 5, "severity": "minor"}]
      
      -- Evidence
      evidence_photos JSON NULL,
      
      -- Factory context
      receiving_factory_id INT DEFAULT 2,
      sending_factory_id INT DEFAULT 1,
      
      -- Timestamps
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_rqc_transfer (transfer_id),
      INDEX idx_rqc_batch (batch_id),
      INDEX idx_rqc_status (qc_status, overall_result),
      INDEX idx_rqc_date (inspection_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 8. ASSEMBLY_SESSIONS - Track assembly work at F2
  assembly_sessions: `
    CREATE TABLE IF NOT EXISTS assembly_sessions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      session_number VARCHAR(50) NOT NULL UNIQUE,
      
      -- Work order reference
      work_order_id INT NULL,
      
      -- Output product
      output_product_id INT NOT NULL,
      output_product_name VARCHAR(255) NULL,
      target_quantity DECIMAL(15,2) NOT NULL,
      
      -- Status
      status ENUM('awaiting_input_scan', 'inputs_scanned', 'in_progress', 'completed', 'cancelled') DEFAULT 'awaiting_input_scan',
      
      -- Output batch (created on completion)
      output_batch_id INT NULL,
      output_batch_number VARCHAR(50) NULL,
      actual_output_quantity DECIMAL(15,2) NULL,
      
      -- Tracking
      started_by INT NULL,
      started_at TIMESTAMP NULL,
      completed_by INT NULL,
      completed_at TIMESTAMP NULL,
      
      -- Factory
      factory_id INT DEFAULT 2,
      
      -- Audit
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_session_number (session_number),
      INDEX idx_session_wo (work_order_id),
      INDEX idx_session_status (status),
      INDEX idx_session_output (output_product_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 9. ASSEMBLY_INPUT_SCANS - Scanned input batches for assembly
  assembly_input_scans: `
    CREATE TABLE IF NOT EXISTS assembly_input_scans (
      id INT AUTO_INCREMENT PRIMARY KEY,
      session_id INT NOT NULL,
      
      -- Scanned batch
      batch_id INT NOT NULL,
      batch_number VARCHAR(50) NOT NULL,
      
      -- Item info
      item_type ENUM('product', 'material', 'semi_finished') NOT NULL,
      item_id INT NOT NULL,
      item_name VARCHAR(255) NULL,
      
      -- Quantity
      quantity_scanned DECIMAL(15,2) NOT NULL,
      unit VARCHAR(20) DEFAULT 'pcs',
      
      -- Scan info
      scanned_by INT NOT NULL,
      scanned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      
      -- Validation
      is_valid BOOLEAN DEFAULT TRUE,
      validation_notes TEXT NULL,
      
      INDEX idx_scan_session (session_id),
      INDEX idx_scan_batch (batch_id),
      
      FOREIGN KEY (session_id) REFERENCES assembly_sessions(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 10. INTER_FACTORY_TRANSFER_ITEMS - Line items for transfers (if missing)
  inter_factory_transfer_items: `
    CREATE TABLE IF NOT EXISTS inter_factory_transfer_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      transfer_id INT NOT NULL,
      
      -- Item reference
      item_type ENUM('product', 'material', 'semi_finished') NOT NULL,
      product_id INT NULL,
      material_id INT NULL,
      item_name VARCHAR(255) NULL,
      
      -- Batch reference
      batch_id INT NULL,
      batch_number VARCHAR(50) NULL,
      
      -- Quantities
      quantity_requested DECIMAL(15,2) NOT NULL,
      quantity_shipped DECIMAL(15,2) NULL DEFAULT 0,
      quantity_received DECIMAL(15,2) NULL DEFAULT 0,
      unit VARCHAR(20) DEFAULT 'pcs',
      
      -- QC status for this item
      qc_status ENUM('pending', 'passed', 'partial_pass', 'rejected') DEFAULT 'pending',
      qc_passed_qty DECIMAL(15,2) NULL DEFAULT 0,
      
      -- Notes
      notes TEXT NULL,
      
      -- Audit
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_transfer_item_transfer (transfer_id),
      INDEX idx_transfer_item_batch (batch_id),
      INDEX idx_transfer_item_product (product_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `,
  
  // 11. BOM_ITEMS - Bill of Materials items (if missing)
  bom_items: `
    CREATE TABLE IF NOT EXISTS bom_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      bom_id INT NOT NULL,
      
      -- Component reference
      component_type ENUM('product', 'material', 'semi_finished') NOT NULL,
      component_id INT NOT NULL,
      component_name VARCHAR(255) NULL,
      
      -- Quantity per unit of output
      quantity_per_unit DECIMAL(15,4) NOT NULL,
      unit VARCHAR(20) DEFAULT 'pcs',
      
      -- Sequence/order
      sequence_order INT DEFAULT 0,
      
      -- Is critical component?
      is_critical BOOLEAN DEFAULT FALSE,
      
      -- Notes
      notes TEXT NULL,
      
      -- Audit
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_bom_item_bom (bom_id),
      INDEX idx_bom_item_component (component_type, component_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `
};

// View for quick lookup of QC-cleared batches
const VIEWS = {
  v_qc_cleared_batches: `
    CREATE OR REPLACE VIEW v_qc_cleared_batches AS
    SELECT DISTINCT 
      rqi.batch_id,
      rqi.batch_number,
      rqi.product_id,
      rqi.passed_quantity,
      rqi.inspection_date,
      rqi.receiving_factory_id
    FROM receiving_qc_inspections rqi
    WHERE rqi.qc_status = 'completed' 
      AND rqi.overall_result IN ('passed', 'partial_pass')
      AND rqi.passed_quantity > 0
  `,
  
  v_batch_traceability: `
    CREATE OR REPLACE VIEW v_batch_traceability AS
    SELECT 
      b.id as batch_id,
      b.batch_number,
      b.item_type,
      b.status,
      b.factory_id,
      COALESCE(p.name, m.name) as item_name,
      b.current_quantity,
      (SELECT COUNT(*) FROM product_genealogy pg WHERE pg.parent_batch_id = b.id) as child_count,
      (SELECT COUNT(*) FROM product_genealogy pg WHERE pg.child_batch_id = b.id) as parent_count
    FROM batches b
    LEFT JOIN products p ON b.product_id = p.id
    LEFT JOIN raw_materials m ON b.material_id = m.id
  `
};

async function runMigration(dbName) {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
    port: process.env.DB_PORT || 3306,
    multipleStatements: true
  });

  console.log(`\n${'='.repeat(60)}`);
  console.log(`RUNNING MIGRATIONS ON: ${dbName}`);
  console.log(`${'='.repeat(60)}\n`);

  try {
    // Run table migrations
    for (const [tableName, sql] of Object.entries(MIGRATIONS)) {
      try {
        await pool.query(sql);
        console.log(`✅ ${tableName} - Created/Verified`);
      } catch (error) {
        if (error.code === 'ER_TABLE_EXISTS_ERROR') {
          console.log(`⚠️  ${tableName} - Already exists`);
        } else {
          console.error(`❌ ${tableName} - Error: ${error.message}`);
        }
      }
    }
    
    // Run view migrations
    console.log('\n📊 Creating Views...');
    for (const [viewName, sql] of Object.entries(VIEWS)) {
      try {
        await pool.query(sql);
        console.log(`✅ ${viewName} - Created/Updated`);
      } catch (error) {
        console.error(`❌ ${viewName} - Error: ${error.message}`);
      }
    }
    
    console.log(`\n✅ Migration completed for ${dbName}`);
    
  } catch (error) {
    console.error('Migration error:', error.message);
  } finally {
    await pool.end();
  }
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║     TRACEABILITY & QC SCHEMA MIGRATION                     ║');
  console.log('║     Creating all missing tables for both factories         ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  
  // Run on Factory 1
  await runMigration('factory1_inventory');
  
  // Run on Factory 2
  await runMigration('factory2_inventory');
  
  console.log('\n' + '='.repeat(60));
  console.log('ALL MIGRATIONS COMPLETED');
  console.log('='.repeat(60));
  console.log('\nNext steps:');
  console.log('1. Run check-full-schema.js to verify all tables exist');
  console.log('2. Implement API endpoints for new features');
  console.log('3. Update frontend to use new functionality');
}

main();
