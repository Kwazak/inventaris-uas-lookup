import React, { useMemo, useState } from 'react';
import { Card, Select } from 'antd';

const TreemapChart = ({ loading, sunburstData }) => {
  const [tooltip, setTooltip] = useState(null);
  const [sortOrder, setSortOrder] = useState('value_desc');
  
  const COLORS = [
    '#1890ff', '#52c41a', '#faad14', '#f5222d', 
    '#722ed1', '#13c2c2', '#eb2f96', '#fa8c16'
  ];

  const HEADER_HEIGHT = 26;

  const hexToRgb = (hex) => {
    const normalized = hex.replace('#', '');
    const bigint = parseInt(normalized, 16);
    return {
      r: (bigint >> 16) & 255,
      g: (bigint >> 8) & 255,
      b: bigint & 255
    };
  };

  const mixColor = (hex, mixHex, amount = 0.2) => {
    const base = hexToRgb(hex);
    const mix = hexToRgb(mixHex);
    const clamp = (v) => Math.max(0, Math.min(255, v));
    const r = clamp(Math.round(base.r * (1 - amount) + mix.r * amount));
    const g = clamp(Math.round(base.g * (1 - amount) + mix.g * amount));
    const b = clamp(Math.round(base.b * (1 - amount) + mix.b * amount));
    return `rgb(${r}, ${g}, ${b})`;
  };

  const lighten = (hex, amount = 0.2) => mixColor(hex, '#ffffff', amount);
  const darken = (hex, amount = 0.2) => mixColor(hex, '#000000', amount);

  // Normalize input: accept either array or new analytics payload { sunburst: { children: [...] } }
  const treemapDataRaw = Array.isArray(sunburstData)
    ? sunburstData
    : sunburstData?.sunburst?.children || [];

  const treemapData = useMemo(() => {
    const parents = Array.isArray(treemapDataRaw) ? treemapDataRaw : [];

    const processedParents = parents
      .map(parent => ({
        ...parent,
        value: Number(parent.value || parent.children?.reduce((sum, child) => sum + (child.value || 0), 0) || 0),
        children: (parent.children || [])
          .filter(child => (child?.value || 0) > 0)
          .map(child => ({
            ...child,
            value: Number(child.value || 0)
          }))
      }))
      .filter(parent => parent.value > 0);

    const sortFn = sortOrder === 'name_asc'
      ? (a, b) => String(a.name || '').localeCompare(String(b.name || ''))
      : (a, b) => (b.value || 0) - (a.value || 0);

    const sortedParents = processedParents.sort(sortFn);

    return sortedParents.map(parent => ({
      ...parent,
      children: [...(parent.children || [])].sort(sortFn)
    }));
  }, [treemapDataRaw, sortOrder]);

  const totalTreemapValue = useMemo(
    () => treemapData.reduce((sum, item) => sum + (item.value || 0), 0),
    [treemapData]
  );

  // Custom squarify-like layout with header reservation - filter out empty children
  const computeLayout = (data, x, y, width, height) => {
    // Filter out items with zero or null values
    const validData = data.filter(item => item && (item.value || 0) > 0);
    
    const totalValue = validData.reduce((sum, item) => sum + (item.value || 0), 0);
    if (totalValue === 0) return [];

    const result = [];
    let currentX = x;
    let currentY = y;
    let remainingWidth = width;
    let remainingHeight = height;

    validData.forEach((item, index) => {
      const ratio = item.value / totalValue;
      let itemWidth, itemHeight;

      if (remainingWidth > remainingHeight) {
        itemWidth = ratio * width;
        itemHeight = remainingHeight;
        result.push({
          ...item,
          x: currentX,
          y: currentY,
          width: itemWidth,
          height: itemHeight,
          index
        });
        currentX += itemWidth;
        remainingWidth -= itemWidth;
      } else {
        itemWidth = remainingWidth;
        itemHeight = ratio * height;
        result.push({
          ...item,
          x: currentX,
          y: currentY,
          width: itemWidth,
          height: itemHeight,
          index
        });
        currentY += itemHeight;
        remainingHeight -= itemHeight;
      }
    });

    return result;
  };

  const CustomizedContent = ({ x, y, width, height, name, value, depth, index, children, parentTotal }) => {
    if (!name || !value) return null;

    const safeName = String(name || '');
    if (!safeName) return null;

    const minWidthForText = 50;
    const minHeightForText = 32;
    const shouldShowText = width > minWidthForText && height > minHeightForText;

    const fontSize = Math.min(width / 9, height / 3.5, 14);
    const baseColor = COLORS[index % COLORS.length];
    const isParent = depth === 1; // top-level category

    const handleMouseEnter = (e) => {
      const percentage = parentTotal ? ((value / parentTotal) * 100).toFixed(1) : 0;
      setTooltip({
        x: e.clientX,
        y: e.clientY,
        name: safeName,
        value: value,
        percentage: percentage
      });
    };

    const handleMouseLeave = () => {
      setTooltip(null);
    };

    // For parent: create dedicated header strip and adjust children layout
    if (isParent && children && children.length > 0) {
      const headerFill = darken(baseColor, 0.25);
      const bodyFill = darken(baseColor, 0.15);
      const strokeColor = '#ffffff';
      const strokeWidth = 3;
      
      // Calculate child blocks below header
      const bodyY = y + HEADER_HEIGHT;
      const bodyHeight = Math.max(0, height - HEADER_HEIGHT);
      const hasSpaceForChildren = bodyHeight > 24 && width > 48;
      const childLayouts = hasSpaceForChildren
        ? computeLayout(children, x + 2, bodyY + 2, width - 4, bodyHeight - 4)
        : [];

      return (
        <g>
          {/* Header strip for parent label */}
          <rect
            x={x}
            y={y}
            width={width}
            height={HEADER_HEIGHT}
            style={{
              fill: headerFill,
              stroke: strokeColor,
              strokeWidth: strokeWidth,
              opacity: 0.95,
              cursor: 'pointer'
            }}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          />
          <text
            x={x + 8}
            y={y + 17}
            textAnchor="start"
            fill="#fff"
            fontSize={12}
            fontWeight={600}
            style={{
              textShadow: '1px 1px 2px rgba(0,0,0,0.6)'
            }}
          >
            {safeName}
          </text>

          {/* Body background */}
          <rect
            x={x}
            y={bodyY}
            width={width}
            height={bodyHeight}
            style={{
              fill: bodyFill,
              stroke: strokeColor,
              strokeWidth: strokeWidth,
              opacity: 0.85,
              cursor: 'pointer'
            }}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          />

          {/* Render child blocks */}
          {childLayouts.map((child, idx) => {
            const childFill = lighten(baseColor, 0.1);
            const cWidth = Math.max(0, child.width);
            const cHeight = Math.max(0, child.height);
            const showChildText = cWidth > 45 && cHeight > 28;
            const childFontSize = Math.min(cWidth / 9, cHeight / 3.5, 13);

            const childHandleMouseEnter = (e) => {
              const childPercentage = value ? ((child.value / value) * 100).toFixed(1) : 0;
              setTooltip({
                x: e.clientX,
                y: e.clientY,
                name: child.name || '',
                value: child.value || 0,
                percentage: childPercentage,
                parentName: safeName
              });
            };

            return (
              <g key={idx}>
                <rect
                  x={child.x}
                  y={child.y}
                  width={cWidth}
                  height={cHeight}
                  style={{
                    fill: childFill,
                    stroke: '#f0f2f5',
                    strokeWidth: 2,
                    opacity: 0.82,
                    cursor: 'pointer'
                  }}
                  onMouseEnter={childHandleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                />
                {showChildText && (
                  <>
                    <text
                      x={child.x + cWidth / 2}
                      y={child.y + cHeight / 2 - 5}
                      textAnchor="middle"
                      fill="#fff"
                      fontSize={childFontSize}
                      fontWeight={500}
                      style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.5)' }}
                    >
                      {(child.name || '').length > 12 ? `${(child.name || '').substring(0, 12)}...` : child.name}
                    </text>
                    <text
                      x={child.x + cWidth / 2}
                      y={child.y + cHeight / 2 + 10}
                      textAnchor="middle"
                      fill="#fff"
                      fontSize={childFontSize * 0.9}
                      fontWeight={500}
                      style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.5)' }}
                    >
                      {(child.value || 0).toLocaleString()}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </g>
      );
    }

    // Fallback for leaf items without children
    const fill = lighten(baseColor, 0.1);
    const strokeColor = '#f0f2f5';
    const strokeWidth = 2;
    const inset = 3;
    const rectX = x + inset;
    const rectY = y + inset;
    const rectW = Math.max(0, width - inset * 2);
    const rectH = Math.max(0, height - inset * 2);

    return (
      <g>
        <rect
          x={rectX}
          y={rectY}
          width={rectW}
          height={rectH}
          style={{
            fill,
            stroke: strokeColor,
            strokeWidth,
            opacity: 0.82,
            cursor: 'pointer'
          }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        />
        {shouldShowText && (
          <>
            <text
              x={rectX + rectW / 2}
              y={rectY + rectH / 2 - 6}
              textAnchor="middle"
              fill="#fff"
              fontSize={fontSize}
              fontWeight={500}
              style={{
                textShadow: '1px 1px 2px rgba(0,0,0,0.5)'
              }}
            >
              {safeName.length > 15 ? `${safeName.substring(0, 15)}...` : safeName}
            </text>
            <text
              x={rectX + rectW / 2}
              y={rectY + rectH / 2 + 10}
              textAnchor="middle"
              fill="#fff"
              fontSize={fontSize * 0.9}
              fontWeight={500}
              style={{
                textShadow: '1px 1px 2px rgba(0,0,0,0.5)'
              }}
            >
              {value.toLocaleString()}
            </text>
          </>
        )}
      </g>
    );
  };

  return (
    <Card 
      title={
        <div>
          <div style={{ fontSize: '14px', fontWeight: 600 }}>Defect Product Category Distribution</div>
        </div>
      }
      loading={loading}
      extra={
        <Select
          size="small"
          value={sortOrder}
          onChange={setSortOrder}
          style={{ width: 180 }}
          options={[
            { value: 'value_desc', label: 'Urutkan: Jumlah Terbanyak' },
            { value: 'name_asc', label: 'Urutkan: Nama A-Z' }
          ]}
        />
      }
      style={{ height: '100%' }}
      styles={{ body: { padding: 12, height: '100%' } }}
    >
      <div style={{ width: '100%', height: 350, position: 'relative' }}>
        {treemapData.length > 0 && totalTreemapValue > 0 ? (
          <svg width="100%" height="100%" viewBox="0 0 1000 350" preserveAspectRatio="xMidYMid meet">
            {treemapData.map((parentItem, idx) => {
              const parentRatio = (parentItem.value || 0) / totalTreemapValue;
              const parentWidth = 1000 * parentRatio;
              const parentX = treemapData
                .slice(0, idx)
                .reduce((sum, item) => sum + (1000 * ((item.value || 0) / totalTreemapValue)), 0);
              const parentY = 0;
              const parentHeight = 350;

              return (
                <CustomizedContent
                  key={idx}
                  x={parentX}
                  y={parentY}
                  width={parentWidth}
                  height={parentHeight}
                  name={parentItem.name}
                  value={parentItem.value}
                  depth={1}
                  index={idx}
                  children={parentItem.children}
                  parentTotal={totalTreemapValue}
                />
              );
            })}
          </svg>
        ) : (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            height: '350px',
            color: '#999',
            fontSize: '12px'
          }}>
            Tidak ada data kategori produk/retur
          </div>
        )}
        {tooltip && (
          <div style={{
            position: 'fixed',
            left: tooltip.x + 10,
            top: tooltip.y + 10,
            background: 'rgba(0, 0, 0, 0.85)',
            color: '#fff',
            padding: '8px 12px',
            borderRadius: '4px',
            fontSize: '12px',
            pointerEvents: 'none',
            zIndex: 9999,
            boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
          }}>
            {tooltip.parentName && (
              <div style={{ marginBottom: '4px', fontSize: '11px', opacity: 0.8 }}>
                {tooltip.parentName}
              </div>
            )}
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>{tooltip.name}</div>
            <div>Jumlah: {tooltip.value.toLocaleString()}</div>
            {tooltip.percentage > 0 && (
              <div>Persentase: {tooltip.percentage}%</div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
};

export default TreemapChart;

