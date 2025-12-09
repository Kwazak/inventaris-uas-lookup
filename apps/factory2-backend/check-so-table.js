require('dotenv').config();
const mysql = require('mysql2/promise');

async function seedMinimal() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Kwazak_290906',
    database: 'factory2_inventory'
  });

  try {
    // Check existing columns
    const [columns] = await connection.query("SHOW COLUMNS FROM sales_orders");
    console.log('📋 Existing columns in sales_orders:');
    columns.forEach(col => console.log(`  - ${col.Field} (${col.Type})`));

    console.log('\n📋 Existing columns in sales_order_items:');
    const [itemColumns] = await connection.query("SHOW COLUMNS FROM sales_order_items");
    itemColumns.forEach(col => console.log(`  - ${col.Field} (${col.Type})`));

  } finally {
    await connection.end();
  }
}

seedMinimal();
