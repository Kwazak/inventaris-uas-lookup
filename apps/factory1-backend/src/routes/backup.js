const express = require('express');
const router = express.Router();
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { authenticate } = require('../middleware/auth');

// Middleware untuk check admin/superadmin role
const isAdmin = (req, res, next) => {
  console.log('🔐 isAdmin middleware - User:', req.user);
  console.log('🔐 role_name:', req.user.role_name);
  console.log('🔐 role_display_name:', req.user.role_display_name);
  
  const roleName = (req.user.role_name || '').toLowerCase();
  const allowedRoles = ['admin', 'superadmin', 'administrator'];
  
  if (!allowedRoles.includes(roleName)) {
    console.log('❌ Access denied for role:', roleName);
    return res.status(403).json({ 
      message: 'Access denied. Admin role required.',
      debug: { role_name: req.user.role_name, role: req.user.role }
    });
  }
  
  console.log('✅ Admin access granted for role:', roleName);
  next();
};

// Get list of backup files
router.get('/list', authenticate, isAdmin, async (req, res) => {
  try {
    const backupDir = path.join(__dirname, '..', '..', '..', '..', 'backups');
    
    // Create backup directory if not exists
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    // Read all .sql files
    const files = fs.readdirSync(backupDir)
      .filter(file => file.endsWith('.sql'))
      .map(file => {
        const filePath = path.join(backupDir, file);
        const stats = fs.statSync(filePath);
        return {
          name: file,
          size: stats.size,
          sizeKB: Math.round(stats.size / 1024 * 100) / 100,
          sizeMB: Math.round(stats.size / (1024 * 1024) * 100) / 100,
          created: stats.birthtime,
          modified: stats.mtime,
          isComplete: file.includes('complete_backup')
        };
      })
      .sort((a, b) => b.modified - a.modified); // Sort by newest first

    res.json({
      success: true,
      count: files.length,
      backups: files
    });
  } catch (error) {
    console.error('Error listing backups:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to list backup files',
      error: error.message 
    });
  }
});

// Create new backup
router.post('/create', authenticate, isAdmin, async (req, res) => {
  try {
    const scriptPath = path.join(__dirname, '..', '..', '..', '..', 'scripts', 'create-backup-automated.ps1');
    const backupDir = path.join(__dirname, '..', '..', '..', '..', 'backups');

    // Check if script exists
    if (!fs.existsSync(scriptPath)) {
      return res.status(404).json({
        success: false,
        message: 'Backup script not found'
      });
    }

    // Create backup directory if not exists
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    // Get MySQL credentials from environment
    const mysqlPassword = process.env.DB_PASSWORD || 'Kwazak_290906';
    const mysqlUser = process.env.DB_USER || 'root';

    console.log('🔧 Starting backup process...');
    console.log('Script:', scriptPath);
    console.log('Backup Dir:', backupDir);

    // Execute backup script with password parameter
    const command = `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}" -MySQLUser "${mysqlUser}" -MySQLPassword "${mysqlPassword}" -BackupDir "${backupDir}"`;

    // Run backup synchronously to get proper response
    exec(command, { timeout: 120000 }, (error, stdout, stderr) => {
      if (error) {
        console.error('❌ Backup error:', error);
        console.error('Stderr:', stderr);
        console.error('Stdout:', stdout);
      } else {
        console.log('✅ Backup completed successfully');
        console.log('Output:', stdout);
      }
    });

    // Return immediate response
    res.json({
      success: true,
      message: 'Backup process started. Please refresh in a few moments to see the new backup files.',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error creating backup:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create backup',
      error: error.message
    });
  }
});

// Download backup file
router.get('/download/:filename', authenticate, isAdmin, (req, res) => {
  try {
    const { filename } = req.params;
    const backupDir = path.join(__dirname, '..', '..', '..', '..', 'backups');
    const filePath = path.join(backupDir, filename);

    // Security: prevent path traversal
    if (!filename.endsWith('.sql') || filename.includes('..')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid filename'
      });
    }

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Backup file not found'
      });
    }

    // Send file
    res.download(filePath, filename, (err) => {
      if (err) {
        console.error('Error downloading file:', err);
        res.status(500).json({
          success: false,
          message: 'Failed to download backup file'
        });
      }
    });
  } catch (error) {
    console.error('Error in download:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to download backup',
      error: error.message
    });
  }
});

// Delete backup file
router.delete('/delete/:filename', authenticate, isAdmin, (req, res) => {
  try {
    const { filename } = req.params;
    const backupDir = path.join(__dirname, '..', '..', '..', '..', 'backups');
    const filePath = path.join(backupDir, filename);

    // Security: prevent path traversal
    if (!filename.endsWith('.sql') || filename.includes('..')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid filename'
      });
    }

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Backup file not found'
      });
    }

    // Delete file
    fs.unlinkSync(filePath);

    res.json({
      success: true,
      message: 'Backup file deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting backup:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete backup file',
      error: error.message
    });
  }
});

module.exports = router;
