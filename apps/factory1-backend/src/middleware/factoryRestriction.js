/**
 * Middleware to restrict certain routes to specific factories
 * Used for Factory-specific business logic separation
 */

const restrictToFactory = (allowedFactories) => {
  return (req, res, next) => {
    // Get factory_id from multiple sources
    const factoryId = parseInt(req.body.factory_id || req.headers['x-factory-id'] || req.query.factory_id || req.factoryId);
    
    // If no factory ID found, let it pass (will be caught by factoryFilter)
    if (!factoryId) {
      return next();
    }
    
    // Check if current factory is allowed to use this endpoint
    if (!allowedFactories.includes(factoryId)) {
      const factoryNames = {
        1: 'Factory 1 (Manufacturing Hub)',
        2: 'Factory 2 (Retail Hub)'
      };
      
      return res.status(403).json({
        success: false,
        message: `This feature is not available for ${factoryNames[factoryId] || 'this factory'}`,
        hint: `This endpoint is only available for: ${allowedFactories.map(id => factoryNames[id]).join(', ')}`
      });
    }
    
    next();
  };
};

module.exports = {
  restrictToFactory
};
