'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Seeder untuk sample QC Standards
    await queryInterface.bulkInsert('qc_standards', [
      // Standards untuk Material (Raw Material)
      {
        standard_code: 'QCS-M-001-WEIGHT',
        item_type: 'material',
        item_id: 1, // Assuming material ID 1 exists
        parameter_name: 'Weight',
        specification: 'Weight measurement for incoming raw material',
        min_value: 95.0,
        max_value: 105.0,
        target_value: 100.0,
        unit: 'kg',
        test_method: 'Digital scale measurement',
        sampling_size: 5,
        is_active: true,
        notes: 'Check weight for every batch received',
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        standard_code: 'QCS-M-001-MOISTURE',
        item_type: 'material',
        item_id: 1,
        parameter_name: 'Moisture Content',
        specification: 'Moisture level check',
        min_value: 0,
        max_value: 5.0,
        target_value: 2.5,
        unit: '%',
        test_method: 'Moisture analyzer',
        sampling_size: 3,
        is_active: true,
        notes: 'Maximum 5% moisture allowed',
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        standard_code: 'QCS-M-001-COLOR',
        item_type: 'material',
        item_id: 1,
        parameter_name: 'Color',
        specification: 'Visual color inspection',
        min_value: null,
        max_value: null,
        target_value: null,
        unit: null,
        test_method: 'Visual inspection against color chart',
        sampling_size: 10,
        is_active: true,
        notes: 'Must match standard color chart',
        created_at: new Date(),
        updated_at: new Date()
      },
      // Standards untuk Product
      {
        standard_code: 'QCS-P-001-DIMENSION',
        item_type: 'product',
        item_id: 1, // Assuming product ID 1 exists
        parameter_name: 'Dimensions',
        specification: 'Length x Width x Height measurement',
        min_value: 99.0,
        max_value: 101.0,
        target_value: 100.0,
        unit: 'mm',
        test_method: 'Caliper measurement',
        sampling_size: 10,
        is_active: true,
        notes: 'Tolerance ±1mm',
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        standard_code: 'QCS-P-001-WEIGHT',
        item_type: 'product',
        item_id: 1,
        parameter_name: 'Product Weight',
        specification: 'Finished product weight',
        min_value: 450.0,
        max_value: 550.0,
        target_value: 500.0,
        unit: 'g',
        test_method: 'Digital scale',
        sampling_size: 5,
        is_active: true,
        notes: 'Net weight without packaging',
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        standard_code: 'QCS-P-001-APPEARANCE',
        item_type: 'product',
        item_id: 1,
        parameter_name: 'Visual Appearance',
        specification: 'Surface finish and appearance check',
        min_value: null,
        max_value: null,
        target_value: null,
        unit: null,
        test_method: 'Visual inspection under bright light',
        sampling_size: 20,
        is_active: true,
        notes: 'No scratches, dents, or discoloration allowed',
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        standard_code: 'QCS-P-001-FUNCTION',
        item_type: 'product',
        item_id: 1,
        parameter_name: 'Functionality Test',
        specification: 'Product functionality verification',
        min_value: null,
        max_value: null,
        target_value: null,
        unit: null,
        test_method: 'Operational test as per SOP',
        sampling_size: 5,
        is_active: true,
        notes: 'Must pass all functional tests',
        created_at: new Date(),
        updated_at: new Date()
      }
    ], {});

    console.log('✓ QC Standards seeded successfully');
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('qc_standards', null, {});
  }
};
