import React from 'react';
import { Row, Col } from 'antd';
import TraceabilityCard from '../components/TraceabilityCard';
import StockBreakdownCard from '../components/StockBreakdownCard';
import TreemapChart from '../components/TreemapChart';
import DefectParetoChart from '../components/DefectParetoChart';
import DefectTrendChart from '../components/DefectTrendChart';
import SankeyChart from '../components/SankeyChart';

const Factory1Layout = ({
  loading,
  totalProducts,
  totalBatches,
  onOpenTraceability,
  stockBreakdown,
  sunburstData,
  defectsByCategory,
  defectFilter,
  setDefectFilter,
  defectTrendData,
  refetchDefectTrend,
  sankeyData
}) => {
  return (
    <>
      {/* Baris 1: Traceability (1:1:1) + Stock Breakdown (1:1:1) + Sunburst (1:1:1) */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={8}>
          <TraceabilityCard 
            loading={loading}
            totalProducts={totalProducts}
            totalBatches={totalBatches}
            onOpenTraceability={onOpenTraceability}
          />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StockBreakdownCard 
            loading={loading}
            stockBreakdown={stockBreakdown}
            selectedFactory={1}
          />
        </Col>
        <Col xs={24} lg={8}>
          <TreemapChart 
            loading={loading}
            sunburstData={sunburstData}
          />
        </Col>
      </Row>

      {/* Baris 2: Defect Pareto (1:1) + Defect Trend (1:1) */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <DefectParetoChart 
            loading={loading}
            defectsByCategory={defectsByCategory}
            defectFilter={defectFilter}
            setDefectFilter={setDefectFilter}
          />
        </Col>
        <Col xs={24} lg={12}>
          <DefectTrendChart 
            loading={loading}
            defectTrendData={defectTrendData}
            refetchDefectTrend={refetchDefectTrend}
          />
        </Col>
      </Row>

      {/* Baris 3: Sankey (1:1) + Empty Placeholder (1:1) */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <SankeyChart 
            loading={loading}
            sankeyData={sankeyData}
          />
        </Col>
        <Col xs={24} lg={12}>
          {/* Placeholder for future component */}
        </Col>
      </Row>
    </>
  );
};

export default Factory1Layout;
