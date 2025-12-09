import React, { useMemo, useRef, useEffect } from 'react';
import { Card, Row, Col, Statistic, Empty } from 'antd';
import ReactECharts from 'echarts-for-react';

/**
 * ECharts Sankey Diagram Component
 * Displays material/product flow from Raw Material (F1) to Sales (F2)
 * Using real data from API with Mermaid-style structure
 * Flow: Bahan Baku → QC → Produksi → Transfer → Stok F2 → Assembly/Sales
 */
const SankeyChart = ({ loading, sankeyData }) => {
  const chartRef = useRef(null);

  // Process REAL data from API into ECharts Sankey format
  const { chartData, summary } = useMemo(() => {
    const normalizeValue = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    };

    // Helper: normalize links (ensure string source/target and numeric value)
    const normalizeLinks = (links = [], nodes = []) => {
      return links.map(l => {
        const value = normalizeValue(l.value);
        const source = typeof l.source === 'string' ? l.source : (nodes[l.source]?.name ?? String(l.source));
        const target = typeof l.target === 'string' ? l.target : (nodes[l.target]?.name ?? String(l.target));
        return { ...l, value, source, target };
      });
    };

    // Helper: derive quick stats from links
    const deriveSummaryFromLinks = (links = []) => {
      if (!links.length) return { totalInput: 0, totalOutput: 0, totalReject: 0, efficiency: 0 };
      const totalInput = links
        .filter(l => l.source && l.target && String(l.source).toLowerCase().includes('bahan'))
        .reduce((s, l) => s + normalizeValue(l.value), 0) || links.reduce((s, l) => s + normalizeValue(l.value), 0);
      const totalOutput = links
        .filter(l => l.target && /jual|sale|penjualan/i.test(l.target))
        .reduce((s, l) => s + normalizeValue(l.value), 0);
      const totalReject = links
        .filter(l => l.target && /reject|retur/i.test(l.target))
        .reduce((s, l) => s + normalizeValue(l.value), 0);
      const efficiency = totalInput > 0 ? ((totalOutput / totalInput) * 100).toFixed(1) : 0;
      return { totalInput, totalOutput, totalReject, efficiency };
    };

    // If backend already provides sankey nodes/links, honor them first
    if (sankeyData && sankeyData.sankey && sankeyData.sankey.nodes && sankeyData.sankey.links) {
      const provided = sankeyData.sankey;
      const s = sankeyData.summary || {};
      const nodes = provided.nodes || [];
      const links = normalizeLinks(provided.links || [], nodes);
      const derived = deriveSummaryFromLinks(links);
      const totalReject = s.breakdown ? Object.values(s.breakdown).reduce((a, b) => a + normalizeValue(b), 0) : derived.totalReject;
      const totalInput = normalizeValue(s.total_input) || derived.totalInput;
      const totalOutput = normalizeValue(s.total_output) || derived.totalOutput;
      const efficiency = totalInput > 0 ? (((totalOutput || 0) / totalInput) * 100).toFixed(1) : derived.efficiency;
      return {
        chartData: {
          nodes,
          links
        },
        summary: {
          totalInput,
          totalOutput: totalOutput || 0,
          totalReject,
          efficiency
        }
      };
    }

    // Check if we have real data from API summary only
    if (sankeyData && sankeyData.summary) {
      const s = sankeyData.summary;
      const breakdown = s.breakdown || {};
      
      // Get real values from API
      const totalInput = s.total_input || 0;
      const qcMaterialReject = breakdown.qc_material_reject || 0;
      const productionReject = breakdown.production_reject || 0;
      const receivingQcReject = breakdown.receiving_qc_reject || 0;
      const assemblyReject = breakdown.assembly_reject || 0;
      
      // Skip if no real data
      if (totalInput === 0) {
        return { chartData: { nodes: [], links: [] }, summary: { totalInput: 0, totalOutput: 0, totalReject: 0, efficiency: 0 } };
      }
      
      // Calculate flow values based on real data (like Mermaid diagram)
      const afterQC = totalInput - qcMaterialReject;
      const afterProduction = afterQC - productionReject;
      const afterTransferQC = afterProduction - receivingQcReject;
      
      // Split between assembly (sandal) and direct sale (boot)
      // Estimate: 62% goes to assembly, 38% sold as boot
      const forAssembly = Math.round(afterTransferQC * 0.62);
      const directSale = afterTransferQC - forAssembly;
      const afterAssembly = forAssembly - assemblyReject;
      
      // Calculate percentages for labels
      const qcRejectPct = totalInput > 0 ? ((qcMaterialReject / totalInput) * 100).toFixed(1) : 0;
      const prodRejectPct = afterQC > 0 ? ((productionReject / afterQC) * 100).toFixed(1) : 0;
      const transferRejectPct = afterProduction > 0 ? ((receivingQcReject / afterProduction) * 100).toFixed(1) : 0;
      const asmRejectPct = forAssembly > 0 ? ((assemblyReject / forAssembly) * 100).toFixed(1) : 0;

      // Nodes following Mermaid structure with real percentages
      const nodes = [
        { name: 'Bahan Baku Masuk', itemStyle: { color: '#1565C0' } },
        { name: 'QC Bahan Baku F1', itemStyle: { color: '#1976D2' } },
        { name: `Reject RM F1 - ${qcRejectPct}%`, itemStyle: { color: '#e53935' } },
        { name: 'Produksi Upper/Boot F1', itemStyle: { color: '#1E88E5' } },
        { name: `Reject Produksi F1 - ${prodRejectPct}%`, itemStyle: { color: '#e53935' } },
        { name: 'Transfer ke F2 WIP/FG', itemStyle: { color: '#2196F3' } },
        { name: `Reject Transfer F2 - ${transferRejectPct}%`, itemStyle: { color: '#e53935' } },
        { name: 'Stok F2', itemStyle: { color: '#42A5F5' } },
        { name: 'Perakitan Sandal F2', itemStyle: { color: '#64B5F6' } },
        { name: `Reject Perakitan F2 - ${asmRejectPct}%`, itemStyle: { color: '#e53935' } },
        { name: 'Penjualan Sandal', itemStyle: { color: '#4CAF50' } },
        { name: 'Penjualan Boot', itemStyle: { color: '#66BB6A' } }
      ];

      // Links following exact Mermaid structure
      const links = [
        { source: 'Bahan Baku Masuk', target: 'QC Bahan Baku F1', value: totalInput },
        { source: 'QC Bahan Baku F1', target: `Reject RM F1 - ${qcRejectPct}%`, value: qcMaterialReject },
        { source: 'QC Bahan Baku F1', target: 'Produksi Upper/Boot F1', value: afterQC },
        { source: 'Produksi Upper/Boot F1', target: `Reject Produksi F1 - ${prodRejectPct}%`, value: productionReject },
        { source: 'Produksi Upper/Boot F1', target: 'Transfer ke F2 WIP/FG', value: afterProduction },
        { source: 'Transfer ke F2 WIP/FG', target: `Reject Transfer F2 - ${transferRejectPct}%`, value: receivingQcReject },
        { source: 'Transfer ke F2 WIP/FG', target: 'Stok F2', value: afterTransferQC },
        { source: 'Stok F2', target: 'Perakitan Sandal F2', value: forAssembly },
        { source: 'Stok F2', target: 'Penjualan Boot', value: directSale },
        { source: 'Perakitan Sandal F2', target: `Reject Perakitan F2 - ${asmRejectPct}%`, value: assemblyReject },
        { source: 'Perakitan Sandal F2', target: 'Penjualan Sandal', value: afterAssembly }
      ].filter(l => l.value > 0);

      const totalReject = qcMaterialReject + productionReject + receivingQcReject + assemblyReject;
      
      return { 
        chartData: { nodes, links },
        summary: {
          totalInput,
          totalOutput: afterAssembly + directSale,
          totalReject,
          efficiency: totalInput > 0 ? (((afterAssembly + directSale) / totalInput) * 100).toFixed(1) : 0
        }
      };
    }

    // Fallback for array format (old API)
    if (Array.isArray(sankeyData) && sankeyData.length > 0) {
      const total = sankeyData.reduce((acc, item) => ({
        produced: acc.produced + (item.produced || 0),
        defects: acc.defects + (item.defects || 0),
        passed: acc.passed + (item.passed || 0)
      }), { produced: 0, defects: 0, passed: 0 });

      const nodes = sankeyData.map((item) => ({ name: item.name }));
      const links = sankeyData.slice(0, -1).map((item, idx) => ({
        source: item.name,
        target: sankeyData[idx + 1].name,
        value: item.passed || item.produced
      })).filter(l => l.value > 0);

      return {
        chartData: { nodes, links },
        summary: {
          totalInput: total.produced,
          totalOutput: total.passed,
          totalReject: total.defects,
          efficiency: total.produced > 0 ? ((total.passed / total.produced) * 100).toFixed(1) : 0
        }
      };
    }

    // No data available - return empty (will show Empty component)
    return { 
      chartData: { nodes: [], links: [] },
      summary: { totalInput: 0, totalOutput: 0, totalReject: 0, efficiency: 0 }
    };
  }, [sankeyData]);

  // ECharts option configuration - optimized for left-to-right flow
  const getOption = useMemo(() => {
    return {
      title: {
        text: 'Alur Material: Bahan Baku (F1) → Penjualan (F2)',
        subtext: 'Volume berkurang di setiap tahap karena reject/loss',
        left: 'center',
        top: 0,
        textStyle: {
          fontSize: 13,
          fontWeight: 'bold',
          color: '#1565C0'
        },
        subtextStyle: {
          fontSize: 10,
          color: '#666'
        }
      },
      tooltip: {
        trigger: 'item',
        triggerOn: 'mousemove',
        formatter: function(params) {
          const d = params.data || {};
          const source = typeof d.source === 'string' ? d.source : '';
          const target = typeof d.target === 'string' ? d.target : '';
          const value = d.value || 0;
          const isLink = source && target;
          if (isLink) {
            const isReject = target.toLowerCase().includes('reject');
            const color = isReject ? '#e53935' : '#1890ff';
            return `<strong>${source}</strong><br/>→<br/><strong>${target}</strong><br/><span style="font-size:14px;font-weight:bold;color:${color}">${value.toLocaleString()} Unit</span>`;
          }
          if (params.name) {
            return `<strong>${params.name}</strong>`;
          }
          return '';
        },
        backgroundColor: 'rgba(255,255,255,0.96)',
        borderColor: '#ddd',
        borderWidth: 1,
        textStyle: { color: '#333' },
        extraCssText: 'box-shadow: 0 2px 8px rgba(0,0,0,0.12);'
      },
      series: [{
        type: 'sankey',
        layout: 'none',
        data: chartData.nodes,
        links: chartData.links,
        top: 55,
        bottom: 20,
        left: 40,
        right: 140,
        nodeWidth: 18,
        nodeGap: 14,
        nodeAlign: 'justify',
        layoutIterations: 32,
        orient: 'horizontal',
        draggable: false,
        lineStyle: {
          color: 'source',
          curveness: 0.46,
          opacity: 0.5
        },
        itemStyle: {
          borderWidth: 0
        },
        label: {
          position: 'right',
          formatter: function(params) {
            const nodeLinks = chartData.links.filter(l => l.source === params.name || l.target === params.name);
            const inValue = nodeLinks.filter(l => l.target === params.name).reduce((s, l) => s + (l.value || 0), 0);
            const outValue = nodeLinks.filter(l => l.source === params.name).reduce((s, l) => s + (l.value || 0), 0);
            const value = inValue || outValue;
            const pretty = value ? value.toLocaleString() : '';
            return pretty ? `${params.name} ${pretty}` : params.name;
          },
          fontSize: 11,
          color: '#333',
          fontWeight: 'normal',
          distance: 8
        },
        emphasis: {
          focus: 'adjacency',
          lineStyle: { opacity: 0.6 },
          itemStyle: { borderWidth: 1, borderColor: '#333' }
        }
      }]
    };
  }, [chartData]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (chartRef.current) {
        const chartInstance = chartRef.current.getEchartsInstance();
        chartInstance?.resize();
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const hasData = chartData.nodes.length > 0 && chartData.links.length > 0;

  if (!hasData && !loading) {
    return (
      <Card 
        title="Material/Product Flow Analysis (Sankey)" 
        loading={loading}
        style={{ height: '100%' }}
      >
        <Empty 
          description="Tidak ada data alur material yang tersedia"
          style={{ padding: '40px 0' }}
        />
      </Card>
    );
  }

  return (
    <Card 
      title="Material/Product Flow Analysis" 
      loading={loading}
      style={{ height: '100%' }}
      styles={{ body: { padding: '12px' } }}
    >
      {/* Summary Statistics */}
      <Row gutter={[16, 8]} style={{ marginBottom: 8 }}>
        <Col span={6}>
          <Statistic 
            title="Total Input" 
            value={summary.totalInput}
            valueStyle={{ fontSize: 16, color: '#1890ff' }}
          />
        </Col>
        <Col span={6}>
          <Statistic 
            title="Total Output" 
            value={summary.totalOutput}
            valueStyle={{ fontSize: 16, color: '#52c41a' }}
          />
        </Col>
        <Col span={6}>
          <Statistic 
            title="Total Reject" 
            value={summary.totalReject}
            valueStyle={{ fontSize: 16, color: '#ff4d4f' }}
          />
        </Col>
        <Col span={6}>
          <Statistic 
            title="Efficiency" 
            value={summary.efficiency}
            suffix="%"
            valueStyle={{ fontSize: 16, color: '#722ed1' }}
          />
        </Col>
      </Row>

      {/* ECharts Sankey Diagram */}
      <div style={{ width: '100%', height: '450px', minHeight: '400px' }}>
        <ReactECharts
          ref={chartRef}
          option={getOption}
          style={{ height: '100%', width: '100%' }}
          opts={{ renderer: 'svg', devicePixelRatio: window.devicePixelRatio || 2 }}
          notMerge={true}
          lazyUpdate={true}
        />
      </div>

      {/* Legend */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        gap: '20px', 
        marginTop: '6px',
        fontSize: '11px',
        color: '#666'
      }}>
        <span>
          <span style={{ 
            display: 'inline-block', 
            width: 12, 
            height: 12, 
            backgroundColor: '#1976D2', 
            marginRight: 5,
            borderRadius: 2
          }}></span>
          Input
        </span>
        <span>
          <span style={{ 
            display: 'inline-block', 
            width: 12, 
            height: 12, 
            backgroundColor: '#2196F3', 
            marginRight: 5,
            borderRadius: 2
          }}></span>
          Proses F1
        </span>
        <span>
          <span style={{ 
            display: 'inline-block', 
            width: 12, 
            height: 12, 
            backgroundColor: '#64B5F6', 
            marginRight: 5,
            borderRadius: 2
          }}></span>
          Proses F2
        </span>
        <span>
          <span style={{ 
            display: 'inline-block', 
            width: 12, 
            height: 12, 
            backgroundColor: '#e53935', 
            marginRight: 5,
            borderRadius: 2
          }}></span>
          Reject
        </span>
        <span>
          <span style={{ 
            display: 'inline-block', 
            width: 12, 
            height: 12, 
            backgroundColor: '#4CAF50', 
            marginRight: 5,
            borderRadius: 2
          }}></span>
          Penjualan
        </span>
      </div>
    </Card>
  );
};

export default SankeyChart;
