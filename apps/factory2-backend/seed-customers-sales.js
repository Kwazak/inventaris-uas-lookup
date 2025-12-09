require('dotenv').config();
const mysql = require('mysql2/promise');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Kwazak_290906',
  port: process.env.DB_PORT || 3306,
  database: 'factory2_inventory'
};

async function seedCustomersAndSalesOrders() {
  let connection;
  
  try {
    console.log('🔌 Connecting to factory2_inventory...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Connected!\n');

    // Check if customers already exist
    const [existingCustomers] = await connection.query('SELECT COUNT(*) as count FROM customers');
    
    if (existingCustomers[0].count > 0) {
      console.log(`ℹ️  Found ${existingCustomers[0].count} existing customers. Skipping customer seeding...`);
    } else {
      console.log('📝 Creating customers...');
      
      const customers = [
        ['CV Toko Makmur', 'Budi Santoso', '081234567891', 'budi@tokomakmur.com', 'Jl. Raya Surabaya No. 123', 'Surabaya', 'Jawa Timur', '60123', 'active'],
        ['PT Retail Indonesia', 'Siti Aminah', '081234567892', 'siti@retailindonesia.com', 'Jl. Pasar Besar No. 45', 'Bandung', 'Jawa Barat', '40111', 'active'],
        ['Toko Sepatu Sejahtera', 'Ahmad Wijaya', '081234567893', 'ahmad@sepatusejahtera.com', 'Jl. Malioboro No. 78', 'Yogyakarta', 'DI Yogyakarta', '55271', 'active'],
        ['CV Karya Mandiri', 'Dewi Lestari', '081234567894', 'dewi@karyamandiri.co.id', 'Jl. Gajah Mada No. 234', 'Jakarta', 'DKI Jakarta', '10130', 'active'],
        ['PT Maju Jaya', 'Hendra Kusuma', '081234567895', 'hendra@majujaya.com', 'Jl. Sudirman No. 567', 'Medan', 'Sumatera Utara', '20111', 'active'],
        ['Toko Bahan Sejahtera', 'Rina Marlina', '081234567896', 'rina@bahansejahtera.com', 'Jl. Asia Afrika No. 89', 'Bandung', 'Jawa Barat', '40261', 'active'],
        ['CV Berkah Jaya', 'Agus Prasetyo', '081234567897', 'agus@berkahjaya.co.id', 'Jl. Diponegoro No. 145', 'Semarang', 'Jawa Tengah', '50241', 'active'],
        ['PT Indo Sejahtera', 'Maya Sari', '081234567898', 'maya@indosejahtera.com', 'Jl. Pemuda No. 321', 'Jakarta', 'DKI Jakarta', '13220', 'active'],
        ['Toko Sepatu Merdeka', 'Bambang Suryanto', '081234567899', 'bambang@sepatumerdeka.com', 'Jl. Veteran No. 456', 'Surabaya', 'Jawa Timur', '60174', 'active'],
        ['CV Harapan Jaya', 'Linda Wijayanti', '081234567800', 'linda@harapanjaya.co.id', 'Jl. Gatot Subroto No. 789', 'Jakarta', 'DKI Jakarta', '12930', 'active']
      ];

      for (const customer of customers) {
        await connection.query(
          `INSERT INTO customers (name, contact_person, phone, email, address, city, province, postal_code, status, factory_id, created_at, updated_at) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 2, NOW(), NOW())`,
          customer
        );
      }
      
      console.log(`✅ Created ${customers.length} customers\n`);
    }

    // Get all customers and products for sales orders
    const [customers] = await connection.query('SELECT id, name FROM customers LIMIT 10');
    const [products] = await connection.query('SELECT id, name, unit_price FROM products WHERE unit_price > 0 LIMIT 10');
    
    console.log(`📊 Found ${customers.length} customers and ${products.length} products\n`);

    if (customers.length === 0) {
      console.log('⚠️  No customers found. Cannot create sales orders.');
      return;
    }

    if (products.length === 0) {
      console.log('⚠️  No products found. Cannot create sales orders.');
      return;
    }

    // Check if sales orders already exist
    const [existingSalesOrders] = await connection.query('SELECT COUNT(*) as count FROM sales_orders WHERE factory_id = 2');
    
    if (existingSalesOrders[0].count > 0) {
      console.log(`ℹ️  Found ${existingSalesOrders[0].count} existing sales orders. Skipping sales order seeding...`);
    } else {
      console.log('📝 Creating sales orders...');
      
      const statuses = ['pending', 'confirmed', 'processing', 'completed'];
      const paymentStatuses = ['unpaid', 'partial', 'paid'];
      let soCount = 0;

      for (let i = 0; i < customers.length; i++) {
        const customer = customers[i];
        const numOrders = Math.floor(Math.random() * 3) + 1; // 1-3 orders per customer

        for (let j = 0; j < numOrders; j++) {
          const status = statuses[Math.floor(Math.random() * statuses.length)];
          const paymentStatus = paymentStatuses[Math.floor(Math.random() * paymentStatuses.length)];
          const orderDate = new Date(2024, 9, Math.floor(Math.random() * 27) + 1); // October 2024
          
          // Random delivery date 7-30 days after order
          const deliveryDate = new Date(orderDate);
          deliveryDate.setDate(deliveryDate.getDate() + Math.floor(Math.random() * 24) + 7);

          const orderNumber = `SO-F2-${String(soCount + 1).padStart(5, '0')}`;

          // Insert sales order
          const [result] = await connection.query(
            `INSERT INTO sales_orders 
             (order_number, customer_id, order_date, delivery_date, status, payment_status, 
              notes, factory_id, created_at, updated_at) 
             VALUES (?, ?, ?, ?, ?, ?, ?, 2, NOW(), NOW())`,
            [
              orderNumber,
              customer.id,
              orderDate,
              deliveryDate,
              status,
              paymentStatus,
              `Pesanan dari ${customer.name}`,
            ]
          );

          const salesOrderId = result.insertId;

          // Add 2-4 items per order
          const numItems = Math.floor(Math.random() * 3) + 2;
          let totalAmount = 0;

          for (let k = 0; k < numItems; k++) {
            const product = products[Math.floor(Math.random() * products.length)];
            const quantity = Math.floor(Math.random() * 50) + 10; // 10-59 units
            const unitPrice = parseFloat(product.unit_price || 0);
            const subtotal = quantity * unitPrice;
            totalAmount += subtotal;

            await connection.query(
              `INSERT INTO sales_order_items 
               (sales_order_id, product_id, quantity, unit_price, subtotal, created_at, updated_at) 
               VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
              [salesOrderId, product.id, quantity, unitPrice, subtotal]
            );
          }

          // Update total amount
          await connection.query(
            'UPDATE sales_orders SET total_amount = ? WHERE id = ?',
            [totalAmount, salesOrderId]
          );

          soCount++;
        }
      }
      
      console.log(`✅ Created ${soCount} sales orders with items\n`);
    }

    // Summary
    const [customerCount] = await connection.query('SELECT COUNT(*) as count FROM customers WHERE factory_id = 2');
    const [salesOrderCount] = await connection.query('SELECT COUNT(*) as count FROM sales_orders WHERE factory_id = 2');
    const [orderItemCount] = await connection.query(
      'SELECT COUNT(*) as count FROM sales_order_items soi JOIN sales_orders so ON soi.sales_order_id = so.id WHERE so.factory_id = 2'
    );

    console.log('📊 FINAL SUMMARY');
    console.log('================');
    console.log(`✅ Customers: ${customerCount[0].count}`);
    console.log(`✅ Sales Orders: ${salesOrderCount[0].count}`);
    console.log(`✅ Order Items: ${orderItemCount[0].count}`);

    // Show sample data
    const [sampleOrders] = await connection.query(`
      SELECT 
        so.order_number,
        c.name as customer_name,
        so.order_date,
        so.total_amount,
        so.status,
        so.payment_status,
        COUNT(soi.id) as item_count
      FROM sales_orders so
      JOIN customers c ON so.customer_id = c.id
      LEFT JOIN sales_order_items soi ON so.id = soi.sales_order_id
      WHERE so.factory_id = 2
      GROUP BY so.id
      ORDER BY so.created_at DESC
      LIMIT 5
    `);

    console.log('\n📋 Sample Sales Orders:');
    sampleOrders.forEach(order => {
      console.log(`  ${order.order_number} - ${order.customer_name}`);
      console.log(`    Date: ${order.order_date.toISOString().split('T')[0]}, Items: ${order.item_count}, Total: Rp ${order.total_amount?.toLocaleString('id-ID') || 0}`);
      console.log(`    Status: ${order.status}, Payment: ${order.payment_status}`);
    });

    console.log('\n✅ Seed completed successfully!');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  } finally {
    if (connection) {
      await connection.end();
      console.log('\n🔌 Connection closed');
    }
  }
}

// Run the seeding
seedCustomersAndSalesOrders();
