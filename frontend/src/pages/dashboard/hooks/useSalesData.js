import { useState, useEffect, useCallback } from 'react';

export const useSalesData = () => {
  const [dailySales, setDailySales] = useState([]);
  const [salesPeriod, setSalesPeriod] = useState('week');

  const generateSalesData = useCallback((period) => {
    const now = new Date();
    const data = [];

    const getDaysInPeriod = () => {
      switch (period) {
        case 'week': return 7;
        case 'month': return 30;
        case 'year': return 365;
        default: return 7;
      }
    };

    const days = getDaysInPeriod();

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);

      let formattedDate;
      if (period === 'year') {
        formattedDate = date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
      } else if (period === 'month') {
        formattedDate = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      } else {
        formattedDate = date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' });
      }

      const baseAmount = period === 'year' 
        ? 50000000 + Math.random() * 30000000
        : period === 'month'
        ? 2000000 + Math.random() * 1500000
        : 500000 + Math.random() * 300000;

      const dayOfWeek = date.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const weekendMultiplier = isWeekend ? 0.7 : 1;

      const amount = Math.round(baseAmount * weekendMultiplier);

      data.push({
        date: formattedDate,
        amount: amount
      });
    }

    return data;
  }, []);

  useEffect(() => {
    setDailySales(generateSalesData(salesPeriod));
  }, [salesPeriod, generateSalesData]);

  return {
    dailySales,
    salesPeriod,
    setSalesPeriod
  };
};
