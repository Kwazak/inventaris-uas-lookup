import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Button, Space, Modal, InputNumber, message } from 'antd';
import { EditOutlined, SaveOutlined, CloseOutlined, SettingOutlined } from '@ant-design/icons';
import './DraggableGrid.css';

const DraggableGrid = ({ children, defaultLayout, onLayoutChange }) => {
  const LAYOUT_STORAGE_KEY = 'pros-dashboard-layout-v2';

  const buildAutoLayout = () => {
    const fallbackChildren = React.Children.toArray(children);
    return fallbackChildren.map((child, index) => ({
      id: child?.props?.id || `widget-${index}`,
      x: (index % 3) * 33.33,
      y: Math.floor(index / 3) * 340,
      width: 33.33,
      height: 320,
      minWidth: 25,
      minHeight: 240
    }));
  };

  const mergeLayoutWithChildren = (baseLayout = []) => {
    const autoLayout = buildAutoLayout();
    if (autoLayout.length === 0) return baseLayout;

    const merged = autoLayout.map(defaultItem => {
      const override = baseLayout.find(item => item?.id === defaultItem.id);
      return override ? { ...defaultItem, ...override } : defaultItem;
    });

    baseLayout.forEach(item => {
      if (!merged.find(existing => existing.id === item.id)) {
        merged.push(item);
      }
    });

    return merged;
  };

  const [editMode, setEditMode] = useState(false);
  const [layout, setLayout] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return mergeLayoutWithChildren(parsed);
          }
        }
      } catch (error) {
        console.warn('Failed to parse saved dashboard layout:', error);
      }
    }

    if (defaultLayout && defaultLayout.length > 0) {
      return mergeLayoutWithChildren(defaultLayout);
    }

    return mergeLayoutWithChildren([]);
  });
  const [dragging, setDragging] = useState(null);
  const [resizing, setResizing] = useState(null);
  const [configModal, setConfigModal] = useState(false);
  const [currentConfig, setCurrentConfig] = useState(null);
  const gridRef = useRef(null);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const dragOriginRef = useRef(null);
  const resizeStartSize = useRef({ width: 0, height: 0 });

  useEffect(() => {
    if (!defaultLayout || !defaultLayout.length) return;
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (!stored) {
        setLayout(mergeLayoutWithChildren(defaultLayout));
      }
    }
  }, [defaultLayout, children]);

  const childrenSignature = useMemo(() => {
    return React.Children.toArray(children)
      .map((child, index) => child?.props?.id || `widget-${index}`)
      .join('|');
  }, [children]);

  useEffect(() => {
    setLayout(prevLayout => {
      const autoLayout = buildAutoLayout();
      const existingIds = new Set((prevLayout || []).map(item => item.id));
      const hasMissingWidget = autoLayout.some(item => !existingIds.has(item.id));
      if (!hasMissingWidget) return prevLayout;
      return mergeLayoutWithChildren(prevLayout);
    });
  }, [childrenSignature]);

  const handleDragStart = (e, itemId) => {
    if (!editMode) return;
    e.stopPropagation();
    if (!gridRef.current) return;
    const item = layout.find(l => l.id === itemId);
    if (!item) return;
    setDragging(itemId);
    dragOriginRef.current = { x: item.x, y: item.y, width: item.width, height: item.height };
    dragStartPos.current = {
      x: e.clientX - (item.x / 100) * gridRef.current.offsetWidth,
      y: e.clientY - item.y
    };
  };

  const handleDrag = (e) => {
    if (!dragging || !editMode) return;
    e.preventDefault();
    
    if (!gridRef.current) return;
    const gridWidth = gridRef.current.offsetWidth || 1;
    const newX = ((e.clientX - dragStartPos.current.x) / gridWidth) * 100;
    const newY = e.clientY - dragStartPos.current.y;

    setLayout(prev => prev.map(item => {
      if (item.id === dragging) {
        return {
          ...item,
          x: Math.max(0, Math.min(100 - item.width, newX)),
          y: Math.max(0, newY)
        };
      }
      return item;
    }));
  };

  const clampLayoutItem = (item) => {
    if (!item) return item;
    const minWidth = item.minWidth || 25;
    const minHeight = item.minHeight || 250;
    const width = Math.min(100, Math.max(minWidth, item.width));
    const x = Math.max(0, Math.min(100 - width, item.x));
    const height = Math.max(minHeight, item.height);
    const y = Math.max(0, item.y);
    return { ...item, x, y, width: Math.min(100 - x, width), height };
  };

  const getBounds = (item) => {
    if (!gridRef.current || !item) return null;
    const gridWidth = gridRef.current.offsetWidth || 1;
    const left = (item.x / 100) * gridWidth;
    const widthPx = (item.width / 100) * gridWidth;
    return {
      left,
      right: left + widthPx,
      top: item.y,
      bottom: item.y + item.height
    };
  };

  const getOverlapArea = (a, b) => {
    if (!a || !b) return 0;
    const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return xOverlap * yOverlap;
  };

  const handleDragEnd = () => {
    if (!dragging) return;

    setLayout(prev => {
      const draggedItem = prev.find(item => item.id === dragging);
      const draggedBounds = getBounds(draggedItem);
      if (!draggedItem || !draggedBounds) {
        return prev;
      }

      const swapCandidate = prev
        .filter(item => item.id !== dragging)
        .map(item => ({ item, area: getOverlapArea(draggedBounds, getBounds(item)) }))
        .filter(entry => entry.area > 0)
        .sort((a, b) => b.area - a.area)[0]?.item;

      if (!swapCandidate) {
        return prev;
      }

      const originSlot = dragOriginRef.current || draggedItem;

      return prev.map(item => {
        if (item.id === draggedItem.id) {
          return clampLayoutItem({ ...item, x: swapCandidate.x, y: swapCandidate.y, width: swapCandidate.width, height: swapCandidate.height });
        }
        if (item.id === swapCandidate.id) {
          return clampLayoutItem({ ...item, x: originSlot.x, y: originSlot.y, width: originSlot.width, height: originSlot.height });
        }
        return item;
      });
    });

    dragOriginRef.current = null;
    setDragging(null);
  };

  const handleResizeStart = (e, itemId) => {
    if (!editMode) return;
    e.stopPropagation();
    if (!gridRef.current) return;
    const item = layout.find(l => l.id === itemId);
    if (!item) return;
    setResizing(itemId);
    resizeStartSize.current = {
      width: item.width,
      height: item.height,
      startX: e.clientX,
      startY: e.clientY
    };
  };

  const handleResize = (e) => {
    if (!resizing || !editMode) return;
    e.preventDefault();

    if (!gridRef.current) return;
    const gridWidth = gridRef.current.offsetWidth || 1;
    const deltaX = e.clientX - resizeStartSize.current.startX;
    const deltaY = e.clientY - resizeStartSize.current.startY;
    
    const deltaWidthPercent = (deltaX / gridWidth) * 100;
    const newWidth = resizeStartSize.current.width + deltaWidthPercent;
    const newHeight = resizeStartSize.current.height + deltaY;

    setLayout(prev => prev.map(item => {
      if (item.id === resizing) {
        return {
          ...item,
          width: Math.max(item.minWidth || 25, Math.min(100 - item.x, newWidth)),
          height: Math.max(item.minHeight || 250, newHeight)
        };
      }
      return item;
    }));
  };

  const handleResizeEnd = () => {
    setResizing(null);
  };

  useEffect(() => {
    if (dragging) {
      document.addEventListener('mousemove', handleDrag);
      document.addEventListener('mouseup', handleDragEnd);
      return () => {
        document.removeEventListener('mousemove', handleDrag);
        document.removeEventListener('mouseup', handleDragEnd);
      };
    }
  }, [dragging]);

  useEffect(() => {
    if (resizing) {
      document.addEventListener('mousemove', handleResize);
      document.addEventListener('mouseup', handleResizeEnd);
      return () => {
        document.removeEventListener('mousemove', handleResize);
        document.removeEventListener('mouseup', handleResizeEnd);
      };
    }
  }, [resizing]);

  const handleSaveLayout = () => {
    setEditMode(false);
    if (onLayoutChange) {
      onLayoutChange(layout);
    }
    message.success('Layout berhasil disimpan');
    // Save to localStorage
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
    }
  };

  const handleCancelEdit = () => {
    setEditMode(false);
    // Reload from localStorage or default
    if (typeof window !== 'undefined') {
      const savedLayout = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (savedLayout) {
        try {
          setLayout(JSON.parse(savedLayout));
          return;
        } catch (error) {
          console.warn('Failed to restore saved layout:', error);
        }
      }
    }

    if (defaultLayout && defaultLayout.length > 0) {
      setLayout(defaultLayout);
    }
  };

  const openConfigModal = (itemId) => {
    const item = layout.find(l => l.id === itemId);
    setCurrentConfig({ ...item });
    setConfigModal(true);
  };

  const saveConfig = () => {
    setLayout(prev => prev.map(item => 
      item.id === currentConfig.id ? currentConfig : item
    ));
    setConfigModal(false);
    message.success('Konfigurasi widget berhasil diperbarui');
  };

  const computedHeight = useMemo(() => {
    if (!layout || layout.length === 0) return 600;
    const maxBottom = layout.reduce((max, item) => {
      const bottom = (item?.y || 0) + (item?.height || 0);
      return Math.max(max, bottom);
    }, 0);
    return Math.max(600, maxBottom + 60);
  }, [layout]);

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <Space>
          {!editMode ? (
            <Button 
              type="primary" 
              icon={<EditOutlined />}
              onClick={() => setEditMode(true)}
            >
              Edit Layout Dashboard
            </Button>
          ) : (
            <>
              <Button 
                type="primary" 
                icon={<SaveOutlined />}
                onClick={handleSaveLayout}
              >
                Simpan Layout
              </Button>
              <Button 
                icon={<CloseOutlined />}
                onClick={handleCancelEdit}
              >
                Batal
              </Button>
            </>
          )}
        </Space>
      </div>

      <div 
        ref={gridRef}
        className={`draggable-grid ${editMode ? 'edit-mode' : ''}`}
        style={{ 
          position: 'relative', 
          width: '100%',
          minHeight: computedHeight,
          height: computedHeight,
          paddingBottom: 32
        }}
      >
        {React.Children.map(children, (child, index) => {
          const itemId = child.props.id || `widget-${index}`;
          const itemLayout = layout.find(l => l.id === itemId) || {
            x: (index % 3) * 33.33,
            y: Math.floor(index / 3) * 350,
            width: 33.33,
            height: 350
          };

          return (
            <div
              key={itemId}
              className={`grid-item ${editMode ? 'editable' : ''} ${dragging === itemId ? 'dragging' : ''}`}
              style={{
                position: 'absolute',
                left: `${itemLayout.x}%`,
                top: `${itemLayout.y}px`,
                width: `${itemLayout.width}%`,
                height: `${itemLayout.height}px`,
                padding: '8px',
                cursor: editMode ? 'move' : 'default',
                transition: dragging === itemId || resizing === itemId ? 'none' : 'all 0.2s ease',
                zIndex: dragging === itemId || resizing === itemId ? 1000 : 1
              }}
            >
              {editMode && (
                <div className="widget-controls" style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  zIndex: 10,
                  display: 'flex',
                  gap: 4,
                  background: 'rgba(255, 255, 255, 0.95)',
                  padding: 4,
                  borderRadius: 6,
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
                }}>
                  <Button
                    size="small"
                    icon={<SettingOutlined />}
                    onClick={() => openConfigModal(itemId)}
                    style={{ 
                      height: 28,
                      padding: '0 8px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12
                    }}
                  >
                    Config
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    className="drag-handle"
                    onMouseDown={(e) => handleDragStart(e, itemId)}
                    style={{
                      cursor: 'grab',
                      height: 28,
                      padding: '0 10px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12
                    }}
                  >
                    <span style={{ letterSpacing: -1 }}>⋮⋮</span> Drag
                  </Button>
                </div>
              )}
              
              <div style={{ height: '100%', pointerEvents: editMode ? 'none' : 'auto' }}>
                {child}
              </div>

              {editMode && (
                <div
                  className="resize-handle"
                  onMouseDown={(e) => handleResizeStart(e, itemId)}
                  style={{
                    position: 'absolute',
                    right: 0,
                    bottom: 0,
                    width: '20px',
                    height: '20px',
                    cursor: 'nwse-resize',
                    background: '#1890ff',
                    borderRadius: '0 0 4px 0'
                  }}
                >
                  <div style={{
                    position: 'absolute',
                    right: '2px',
                    bottom: '2px',
                    width: '12px',
                    height: '12px',
                    borderRight: '2px solid #fff',
                    borderBottom: '2px solid #fff'
                  }} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal
        title="Konfigurasi Widget"
        open={configModal}
        onOk={saveConfig}
        onCancel={() => setConfigModal(false)}
        okText="Simpan"
        cancelText="Batal"
      >
        {currentConfig && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <div>
              <label>Posisi X (%):</label>
              <InputNumber
                min={0}
                max={100}
                value={currentConfig.x}
                onChange={(value) => setCurrentConfig({ ...currentConfig, x: value })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label>Posisi Y (px):</label>
              <InputNumber
                min={0}
                value={currentConfig.y}
                onChange={(value) => setCurrentConfig({ ...currentConfig, y: value })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label>Lebar (%):</label>
              <InputNumber
                min={currentConfig.minWidth || 25}
                max={100}
                value={currentConfig.width}
                onChange={(value) => setCurrentConfig({ ...currentConfig, width: value })}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label>Tinggi (px):</label>
              <InputNumber
                min={currentConfig.minHeight || 250}
                value={currentConfig.height}
                onChange={(value) => setCurrentConfig({ ...currentConfig, height: value })}
                style={{ width: '100%' }}
              />
            </div>
          </Space>
        )}
      </Modal>
    </>
  );
};

export default DraggableGrid;
