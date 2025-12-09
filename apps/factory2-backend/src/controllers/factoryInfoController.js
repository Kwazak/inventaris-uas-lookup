const getFactoryInfo = (req, res) => {
  const factoryId = 2; // Factory 2
  
  const factoryInfo = {
    success: true,
    data: {
      id: factoryId,
      name: 'Factory 2',
      description: 'Sales & Distribution Center',
      features: [
        'materials',
        'products',
        'bom',
        'suppliers',
        'customers', // ✅ ENABLED for Factory 2
        'purchase-orders',
        'work-orders',
        'sales-orders', // ✅ ENABLED for Factory 2
        'qc',
        'stock',
        'inter-factory-sync'
      ],
      capabilities: {
        can_manufacture: true,
        can_sell: true, // ✅ Factory 2 CAN SELL
        can_transfer: true,
        can_receive: true
      },
      config: {
        factory_type: 'sales_and_manufacturing',
        api_version: '2.0.0',
        supported_features: {
          manufacturing: true,
          sales: true, // ✅ Sales features enabled
          pos: true, // ✅ POS enabled
          inter_factory: true
        }
      }
    }
  };

  // Force 200 response by disabling ETag and cache
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    'Pragma': 'no-cache',
    'Expires': '0'
  });
  
  res.json(factoryInfo);
};

module.exports = {
  getFactoryInfo
};
