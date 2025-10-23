-- ========================================
-- ADD WHOLESALE PRICING TO PRODUCTS
-- ========================================

USE factory_inventory;

-- Add wholesale price and minimum quantity columns to products table
ALTER TABLE products
ADD COLUMN wholesale_price DECIMAL(15,2) DEFAULT NULL AFTER unit_price,
ADD COLUMN wholesale_min_qty INT DEFAULT NULL AFTER wholesale_price;

-- Add comments for clarity
ALTER TABLE products 
MODIFY COLUMN unit_price DECIMAL(15,2) DEFAULT 0 COMMENT 'Regular retail price',
MODIFY COLUMN wholesale_price DECIMAL(15,2) DEFAULT NULL COMMENT 'Wholesale price (optional)',
MODIFY COLUMN wholesale_min_qty INT DEFAULT NULL COMMENT 'Minimum quantity for wholesale price (optional)';

-- Show result
SELECT 'Wholesale pricing columns added successfully' AS status;
DESCRIBE products;
