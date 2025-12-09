const getFactoryInfo = (req, res) => {
  const factoryId = 1; // Factory 1
  
  const factoryInfo = {
    success: true,
    data: {
      id: factoryId,
      name: 'Factory 1',
      description: 'Manufacturing Hub (Production Only)',
      features: [
        'materials',
        'products',
        'bom',
        'suppliers',
        'purchase-orders',
        'work-orders',
        'qc',
        'stock',
        'inter-factory-sync'
        // NO customers, NO sales-orders - Production only
      ],
      capabilities: {
        can_manufacture: true,
        can_sell: false, // Factory 1 cannot sell
        can_transfer: true,
        can_receive: true
      },
      config: {
        factory_type: 'manufacturing',
        api_version: '2.0.0',
        supported_features: {
          manufacturing: true,
          sales: false, // No sales features
          pos: false,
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
