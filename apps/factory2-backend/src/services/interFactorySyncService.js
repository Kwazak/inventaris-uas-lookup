const { Sequelize, QueryTypes } = require('sequelize');
const logger = require('../config/logger');

/**
 * Inter-Factory Synchronization Service
 * Handles data sync between Factory 1 and Factory 2
 */

class InterFactorySyncService {
  constructor(sourceDb, targetDb, sourceFactoryId, targetFactoryId) {
    this.sourceDb = sourceDb;
    this.targetDb = targetDb;
    this.sourceFactoryId = sourceFactoryId;
    this.targetFactoryId = targetFactoryId;
  }

  /**
   * Sync materials from source to target factory
   */
  async syncMaterials() {
    try {
      logger.info(`Syncing materials: Factory ${this.sourceFactoryId} -> Factory ${this.targetFactoryId}`);

      // Get materials from source
      const materials = await this.sourceDb.query(
        'SELECT * FROM raw_materials WHERE status = "active"',
        { type: QueryTypes.SELECT }
      );

      let synced = 0;
      let errors = 0;

      for (const material of materials) {
        try {
          // Check if exists in target
          const existing = await this.targetDb.query(
            'SELECT id FROM raw_materials WHERE id = ?',
            { replacements: [material.id], type: QueryTypes.SELECT }
          );

          if (existing.length > 0) {
            // Update existing
            await this.targetDb.query(
              `UPDATE raw_materials SET 
                name = ?, sku = ?, unit = ?, min_stock = ?, 
                unit_price = ?, status = ?, updated_at = NOW()
               WHERE id = ?`,
              {
                replacements: [
                  material.name, material.sku, material.unit,
                  material.min_stock, material.unit_price,
                  material.status, material.id
                ],
                type: QueryTypes.UPDATE
              }
            );
          } else {
            // Insert new
            await this.targetDb.query(
              `INSERT INTO raw_materials 
                (id, name, sku, unit, stock_quantity, min_stock, unit_price, supplier_id, status, created_at, updated_at)
               VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, NOW())`,
              {
                replacements: [
                  material.id, material.name, material.sku, material.unit,
                  material.min_stock, material.unit_price,
                  material.supplier_id, material.status, material.created_at
                ],
                type: QueryTypes.INSERT
              }
            );
          }

          // Log sync
          await this.logSync('material_transfer', 'raw_materials', material.id, 'insert', 'completed');
          synced++;
        } catch (error) {
          logger.error(`Error syncing material ${material.id}:`, error);
          await this.logSync('material_transfer', 'raw_materials', material.id, 'insert', 'failed', error.message);
          errors++;
        }
      }

      logger.info(`Materials sync completed: ${synced} synced, ${errors} errors`);
      return { synced, errors, total: materials.length };
    } catch (error) {
      logger.error('Error syncing materials:', error);
      throw error;
    }
  }

  /**
   * Sync products from source to target factory
   */
  async syncProducts() {
    try {
      logger.info(`Syncing products: Factory ${this.sourceFactoryId} -> Factory ${this.targetFactoryId}`);

      const products = await this.sourceDb.query(
        'SELECT * FROM products WHERE status = "active"',
        { type: QueryTypes.SELECT }
      );

      let synced = 0;
      let errors = 0;

      for (const product of products) {
        try {
          const existing = await this.targetDb.query(
            'SELECT id FROM products WHERE id = ?',
            { replacements: [product.id], type: QueryTypes.SELECT }
          );

          if (existing.length > 0) {
            await this.targetDb.query(
              `UPDATE products SET 
                name = ?, sku = ?, product_type = ?, unit = ?, min_stock = ?, 
                selling_price = ?, status = ?, updated_at = NOW()
               WHERE id = ?`,
              {
                replacements: [
                  product.name, product.sku, product.product_type || 'semi_finished',
                  product.unit, product.min_stock, product.selling_price,
                  product.status, product.id
                ],
                type: QueryTypes.UPDATE
              }
            );
          } else {
            await this.targetDb.query(
              `INSERT INTO products 
                (id, name, sku, product_type, unit, stock_quantity, min_stock, selling_price, status, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, NOW())`,
              {
                replacements: [
                  product.id, product.name, product.sku, product.product_type || 'semi_finished',
                  product.unit, product.min_stock, product.selling_price,
                  product.status, product.created_at
                ],
                type: QueryTypes.INSERT
              }
            );
          }

          await this.logSync('product_transfer', 'products', product.id, 'insert', 'completed');
          synced++;
        } catch (error) {
          logger.error(`Error syncing product ${product.id}:`, error);
          await this.logSync('product_transfer', 'products', product.id, 'insert', 'failed', error.message);
          errors++;
        }
      }

      logger.info(`Products sync completed: ${synced} synced, ${errors} errors`);
      return { synced, errors, total: products.length };
    } catch (error) {
      logger.error('Error syncing products:', error);
      throw error;
    }
  }

  /**
   * Transfer material stock from source to target
   */
  async transferMaterial(materialId, quantity, reason = 'Inter-factory transfer') {
    const transaction1 = await this.sourceDb.transaction();
    const transaction2 = await this.targetDb.transaction();

    try {
      // Check source stock
      const [sourceMaterial] = await this.sourceDb.query(
        'SELECT * FROM raw_materials WHERE id = ? FOR UPDATE',
        { replacements: [materialId], type: QueryTypes.SELECT, transaction: transaction1 }
      );

      if (!sourceMaterial || sourceMaterial.stock_quantity < quantity) {
        throw new Error('Insufficient stock in source factory');
      }

      // Reduce stock in source
      await this.sourceDb.query(
        'UPDATE raw_materials SET stock_quantity = stock_quantity - ? WHERE id = ?',
        { replacements: [quantity, materialId], type: QueryTypes.UPDATE, transaction: transaction1 }
      );

      // Record stock movement in source
      await this.sourceDb.query(
        `INSERT INTO stock_movements 
          (item_type, item_id, movement_type, quantity, reference_type, reference_id, notes, created_at)
         VALUES ('material', ?, 'out', ?, 'transfer', ?, ?, NOW())`,
        {
          replacements: [materialId, quantity, this.targetFactoryId, reason],
          type: QueryTypes.INSERT,
          transaction: transaction1
        }
      );

      // Increase stock in target
      await this.targetDb.query(
        'UPDATE raw_materials SET stock_quantity = stock_quantity + ? WHERE id = ?',
        { replacements: [quantity, materialId], type: QueryTypes.UPDATE, transaction: transaction2 }
      );

      // Record stock movement in target
      await this.targetDb.query(
        `INSERT INTO stock_movements 
          (item_type, item_id, movement_type, quantity, reference_type, reference_id, notes, created_at)
         VALUES ('material', ?, 'in', ?, 'transfer', ?, ?, NOW())`,
        {
          replacements: [materialId, quantity, this.sourceFactoryId, reason],
          type: QueryTypes.INSERT,
          transaction: transaction2
        }
      );

      // Generate transfer number
      const transferNumber = `TRF-${Date.now()}`;

      // Create transfer record in both databases
      const transferData = {
        transfer_number: transferNumber,
        source_factory_id: this.sourceFactoryId,
        target_factory_id: this.targetFactoryId,
        item_type: 'material',
        item_id: materialId,
        quantity: quantity,
        unit: sourceMaterial.unit,
        reason: reason,
        status: 'received',
        received_at: new Date()
      };

      await this.sourceDb.query(
        `INSERT INTO inter_factory_transfers 
          (transfer_number, source_factory_id, target_factory_id, item_type, item_id, quantity, unit, reason, status, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        {
          replacements: Object.values(transferData),
          type: QueryTypes.INSERT,
          transaction: transaction1
        }
      );

      await this.targetDb.query(
        `INSERT INTO inter_factory_transfers 
          (transfer_number, source_factory_id, target_factory_id, item_type, item_id, quantity, unit, reason, status, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        {
          replacements: Object.values(transferData),
          type: QueryTypes.INSERT,
          transaction: transaction2
        }
      );

      await transaction1.commit();
      await transaction2.commit();

      logger.info(`Material transfer completed: ${quantity} units of material ${materialId} from F${this.sourceFactoryId} to F${this.targetFactoryId}`);

      return {
        success: true,
        transferNumber,
        message: 'Transfer completed successfully'
      };
    } catch (error) {
      await transaction1.rollback();
      await transaction2.rollback();
      logger.error('Error transferring material:', error);
      throw error;
    }
  }

  /**
   * Log sync operation
   */
  async logSync(syncType, entityType, entityId, action, status, errorMessage = null) {
    try {
      await this.targetDb.query(
        `INSERT INTO inter_factory_sync_log 
          (sync_type, source_factory_id, target_factory_id, entity_type, entity_id, action, status, error_message, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        {
          replacements: [syncType, this.sourceFactoryId, this.targetFactoryId, entityType, entityId, action, status, errorMessage],
          type: QueryTypes.INSERT
        }
      );
    } catch (error) {
      logger.error('Error logging sync:', error);
    }
  }

  /**
   * Full sync - materials and products
   */
  async fullSync() {
    try {
      logger.info(`Starting full sync: Factory ${this.sourceFactoryId} -> Factory ${this.targetFactoryId}`);

      const materialsResult = await this.syncMaterials();
      const productsResult = await this.syncProducts();

      // Update last sync time
      await this.targetDb.query(
        'UPDATE inter_factory_sync_config SET last_sync_at = NOW() WHERE factory_id = ?',
        { replacements: [this.targetFactoryId], type: QueryTypes.UPDATE }
      );

      logger.info('Full sync completed');

      return {
        success: true,
        materials: materialsResult,
        products: productsResult
      };
    } catch (error) {
      logger.error('Error in full sync:', error);
      throw error;
    }
  }
}

module.exports = InterFactorySyncService;
