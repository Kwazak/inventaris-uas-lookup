import React from 'react';
import { Row, Col } from 'antd';
import StockBreakdownCard from '../components/StockBreakdownCard';
import TopProductsChart from '../components/TopProductsChart';
import SalesChart from '../components/SalesChart';
import DefectParetoChart from '../components/DefectParetoChart';
import DefectTrendChart from '../components/DefectTrendChart';
import SankeyChart from '../components/SankeyChart';

const Factory2Layout = ({
  loading,
  stockBreakdown,
  topProducts,
  dailySales,
  salesPeriod,
  setSalesPeriod,
  defectsByCategory,
  defectFilter,
  setDefectFilter,
  defectTrendData,
  refetchDefectTrend,
  traceabilityVisible,
  setTraceabilityVisible,
  sankeyData
}) => {
  return (
    <>
      {/* Baris 1: Stock Breakdown (1:1:1) + Top Products (1:1:1) + Sales (2:2) */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={8}>
          <StockBreakdownCard 
            loading={loading}
            stockBreakdown={stockBreakdown}
            selectedFactory={2}
          />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <TopProductsChart 
            loading={loading}
            topProducts={topProducts}
          />
        </Col>
        <Col xs={24} lg={8}>
          <SalesChart 
            loading={loading}
            dailySales={dailySales}
            salesPeriod={salesPeriod}
            setSalesPeriod={setSalesPeriod}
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

      {/* Baris 3: Traceability (1:1) + Sankey (1:1) */}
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

export default Factory2Layout;
