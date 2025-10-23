const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');

// GET /api/factories - Get all factories
exports.getAllFactories = async (req, res) => {
  try {
    const factories = await req.authDb.query(
      `SELECT id, code, name, description, address, phone, email, is_active 
       FROM factories 
       WHERE is_active = 1 
       ORDER BY code ASC`,
      { type: QueryTypes.SELECT }
    );

    res.json({
      success: true,
      data: factories
    });
  } catch (error) {
    logger.error('Error getting factories:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data pabrik',
      error: error.message
    });
  }
};

// GET /api/factories/:id - Get factory by ID
exports.getFactoryById = async (req, res) => {
  try {
    const { id } = req.params;

    const factories = await req.authDb.query(
      `SELECT id, code, name, description, address, phone, email, is_active 
       FROM factories 
       WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );

    const factory = factories[0];
    if (!factory) {
      return res.status(404).json({
        success: false,
        message: 'Pabrik tidak ditemukan'
      });
    }

    res.json({
      success: true,
      data: factory
    });
  } catch (error) {
    logger.error('Error getting factory:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data pabrik',
      error: error.message
    });
  }
};

// GET /api/factories/:id/stats - Get factory statistics
exports.getFactoryStats = async (req, res) => {
  try {
    const { id } = req.params;

    // Get factory from auth database
    const factories = await req.authDb.query(
      `SELECT id, code, name FROM factories WHERE id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    
    const factory = factories[0];
    if (!factory) {
      return res.status(404).json({
        success: false,
        message: 'Pabrik tidak ditemukan'
      });
    }

    // Get counts from factory database (we need to connect to the specific factory DB)
    // For now, we'll use the current user's factory database (req.factoryDb)
    // TODO: In multi-factory setup, we'd need to connect to the specific factory's database
    
    const materialsCountResult = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM raw_materials`,
      { type: QueryTypes.SELECT }
    );
    const materialsCount = materialsCountResult[0].count;

    const productsCountResult = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM products`,
      { type: QueryTypes.SELECT }
    );
    const productsCount = productsCountResult[0].count;

    const workOrdersCountResult = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM work_orders`,
      { type: QueryTypes.SELECT }
    );
    const workOrdersCount = workOrdersCountResult[0].count;

    const purchaseOrdersCountResult = await req.factoryDb.query(
      `SELECT COUNT(*) as count FROM purchase_orders`,
      { type: QueryTypes.SELECT }
    );
    const purchaseOrdersCount = purchaseOrdersCountResult[0].count;

    // Get users count from auth database
    const usersCountResult = await req.authDb.query(
      `SELECT COUNT(*) as count FROM users WHERE factory_id = ?`,
      { replacements: [id], type: QueryTypes.SELECT }
    );
    const usersCount = usersCountResult[0].count;

    // Get material stock value
    const materials = await req.factoryDb.query(
      `SELECT stock, unit_price FROM raw_materials`,
      { type: QueryTypes.SELECT }
    );
    const materialStockValue = materials.reduce((sum, m) => sum + (m.stock * m.unit_price), 0);

    // Get product stock value
    const products = await req.factoryDb.query(
      `SELECT stock, unit_price FROM products`,
      { type: QueryTypes.SELECT }
    );
    const productStockValue = products.reduce((sum, p) => sum + (p.stock * p.unit_price), 0);

    res.json({
      success: true,
      data: {
        factory: {
          id: factory.id,
          code: factory.code,
          name: factory.name
        },
        stats: {
          materials: {
            count: materialsCount,
            stockValue: materialStockValue
          },
          products: {
            count: productsCount,
            stockValue: productStockValue
          },
          workOrders: workOrdersCount,
          purchaseOrders: purchaseOrdersCount,
          users: usersCount,
          totalStockValue: materialStockValue + productStockValue
        }
      }
    });
  } catch (error) {
    logger.error('Error getting factory stats:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil statistik pabrik',
      error: error.message
    });
  }
};

// GET /api/factories/current - Get current user's factory
exports.getCurrentFactory = async (req, res) => {
  try {
    const user = req.user;

    // Super admin doesn't have a specific factory
    if (!user.factory_id) {
      return res.json({
        success: true,
        data: null,
        message: 'Super admin - akses semua pabrik'
      });
    }

    const factories = await req.authDb.query(
      `SELECT id, code, name, description, address, phone, email 
       FROM factories 
       WHERE id = ?`,
      { replacements: [user.factory_id], type: QueryTypes.SELECT }
    );

    const factory = factories[0];
    if (!factory) {
      return res.status(404).json({
        success: false,
        message: 'Pabrik tidak ditemukan'
      });
    }

    res.json({
      success: true,
      data: factory
    });
  } catch (error) {
    logger.error('Error getting current factory:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data pabrik',
      error: error.message
    });
  }
};

// POST /api/factories/switch - Switch factory (super admin only)
exports.switchFactory = async (req, res) => {
  try {
    const user = req.user;
    const { factory_id } = req.body;

    // Only super admin can switch
    if (user.factory_id !== null) {
      return res.status(403).json({
        success: false,
        message: 'Hanya super admin yang bisa switch pabrik'
      });
    }

    // Validate factory exists
    if (factory_id) {
      const factory = await Factory.findByPk(factory_id);
      if (!factory) {
        return res.status(404).json({
          success: false,
          message: 'Pabrik tidak ditemukan'
        });
      }
    }

    // Return factory info (we don't actually change user's factory_id in DB)
    // Frontend will manage selected factory in state/context
    const factory = factory_id ? await Factory.findByPk(factory_id) : null;

    res.json({
      success: true,
      message: factory_id ? `Switched ke ${factory.name}` : 'Switched ke semua pabrik',
      data: factory
    });
  } catch (error) {
    logger.error('Error switching factory:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal switch pabrik',
      error: error.message
    });
  }
};

// PUT /api/factories/:id - Update factory (super admin only)
exports.updateFactory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, address, phone, email, is_active } = req.body;

    const factory = await Factory.findByPk(id);
    if (!factory) {
      return res.status(404).json({
        success: false,
        message: 'Pabrik tidak ditemukan'
      });
    }

    await factory.update({
      name: name || factory.name,
      description: description !== undefined ? description : factory.description,
      address: address !== undefined ? address : factory.address,
      phone: phone !== undefined ? phone : factory.phone,
      email: email !== undefined ? email : factory.email,
      is_active: is_active !== undefined ? is_active : factory.is_active
    });

    res.json({
      success: true,
      message: 'Pabrik berhasil diupdate',
      data: factory
    });
  } catch (error) {
    logger.error('Error updating factory:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal update pabrik',
      error: error.message
    });
  }
};
