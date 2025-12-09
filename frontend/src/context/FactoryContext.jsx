import React, { createContext, useContext, useState, useEffect } from 'react';
import { message } from 'antd';
import api, { switchFactory as apiSwitchFactory } from '../services/api';

const FactoryContext = createContext();

export const useFactory = () => {
  const context = useContext(FactoryContext);
  if (!context) {
    throw new Error('useFactory must be used within FactoryProvider');
  }
  return context;
};

export const FactoryProvider = ({ children }) => {
  const [factories, setFactories] = useState([]);
  
  // Initialize selectedFactory from localStorage IMMEDIATELY
  const getInitialFactory = () => {
    const savedFactoryId = localStorage.getItem('selectedFactoryId');
    if (savedFactoryId) {
      const factoryId = parseInt(savedFactoryId);
      console.log('🔄 Restoring selectedFactory from localStorage:', factoryId);
      return factoryId;
    }
    
    // Fallback: try to get from user data
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        if (user.factory_id) {
          console.log('🔄 Setting selectedFactory from user.factory_id:', user.factory_id);
          return user.factory_id;
        }
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
    
    console.log('⚠️ No factory in localStorage, defaulting to null');
    return null;
  };
  
  const [selectedFactory, setSelectedFactory] = useState(getInitialFactory());
  const [currentUserFactory, setCurrentUserFactory] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load factories on mount
  useEffect(() => {
    loadFactories();
  }, []);

  // Listen to localStorage changes for user updates
  useEffect(() => {
    const updateUserInfo = () => {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          console.log('=== USER DATA UPDATED - FACTORY CONTEXT ===');
          console.log('User:', user.username);
          console.log('Factory ID:', user.factory_id);
          
          const isSuper = user.factory_id === null || user.factory_id === undefined;
          console.log('Is Super Admin:', isSuper);
          
          setIsSuperAdmin(isSuper);
          setCurrentUserFactory({
            factory_id: user.factory_id,
            factory_name: user.factory_id === 1 ? 'Factory 1' : user.factory_id === 2 ? 'Factory 2' : null
          });
          
          // Set selected factory based on user role
          if (isSuper) {
            console.log('✅ Super Admin - can select factory');
            // Keep current selection or default to null
          } else {
            console.log('👤 Regular user - locked to factory:', user.factory_id);
            setSelectedFactory(user.factory_id);
          }
        } catch (e) {
          console.error('Error parsing user from localStorage:', e);
        }
      }
    };

    // Initial load
    updateUserInfo();

    // Listen to storage events (for multi-tab sync)
    window.addEventListener('storage', updateUserInfo);
    
    // Custom event for same-tab updates
    window.addEventListener('user-updated', updateUserInfo);

    return () => {
      window.removeEventListener('storage', updateUserInfo);
      window.removeEventListener('user-updated', updateUserInfo);
    };
  }, []);

  const loadFactories = async () => {
    try {
      setLoading(true);
      
      // TODO: Backend endpoint /factories belum ada
      // Sementara hardcode factory list
      setFactories([
        { id: 1, name: 'Factory 1 - Manufacturing' },
        { id: 2, name: 'Factory 2 - Retail' }
      ]);

      console.log('✅ Factories loaded');
    } catch (error) {
      console.error('Error loading factories:', error);
      // Don't show error message since we're using hardcoded data
      // message.error('Gagal memuat data factory');
    } finally {
      setLoading(false);
    }
  };

  const switchFactory = async (factoryId) => {
    console.log('=== SWITCH FACTORY CALLED ===');
    console.log('Target Factory ID:', factoryId);
    console.log('Current isSuperAdmin:', isSuperAdmin);
    
    // Only super admin can switch
    if (!isSuperAdmin) {
      console.log('❌ User is not super admin, cannot switch');
      message.warning('Anda tidak memiliki akses untuk mengganti factory');
      return false;
    }

    console.log('✅ User is super admin, proceeding with switch...');

    try {
      // Update API baseURL first (switch axios instance to new port)
      console.log('Step 1: Updating API baseURL...');
      apiSwitchFactory(factoryId);
      console.log('✅ API baseURL updated');
      
      // Call backend to update session (optional - for logging/tracking)
      try {
        console.log('Step 2: Calling backend /factories/switch...');
        await api.post('/factories/switch', { factory_id: factoryId });
        console.log('✅ Backend notified');
      } catch (error) {
        // Ignore error if endpoint not implemented yet
        console.log('⚠️ Factory switch endpoint not available, continuing...');
      }
      
      // Update frontend state
      console.log('Step 3: Updating frontend state...');
      setSelectedFactory(factoryId);
      console.log('✅ selectedFactory updated to:', factoryId);
      
      // Dispatch event for components to reload data
      console.log('Step 4: Dispatching factory-changed event...');
      window.dispatchEvent(new CustomEvent('factory-changed', { detail: { factoryId } }));
      console.log('✅ Event dispatched');
      
      const factoryName = factoryId 
        ? factories.find(f => f.id === factoryId)?.name 
        : 'Semua Factory';
      
      console.log('✅ Switch factory complete:', factoryName);
      message.success(`Berhasil beralih ke: ${factoryName}`);
      return true;
    } catch (error) {
      console.error('❌ Error switching factory:', error);
      message.error('Gagal mengganti factory');
      return false;
    }
  };

  const getFactoryName = (factoryId) => {
    if (!factoryId) return 'Semua Factory';
    const factory = factories.find(f => f.id === factoryId);
    return factory ? factory.name : 'Unknown Factory';
  };

  const getFactoryCode = (factoryId) => {
    if (!factoryId) return 'ALL';
    const factory = factories.find(f => f.id === factoryId);
    return factory ? factory.code : 'N/A';
  };

  const value = {
    factories,
    selectedFactory,
    currentUserFactory,
    isSuperAdmin,
    loading,
    switchFactory,
    getFactoryName,
    getFactoryCode,
    reloadFactories: loadFactories
  };

  return (
    <FactoryContext.Provider value={value}>
      {children}
    </FactoryContext.Provider>
  );
};

export default FactoryContext;
