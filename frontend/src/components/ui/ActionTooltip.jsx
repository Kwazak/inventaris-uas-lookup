import React from 'react';
import { Tooltip } from 'antd';

/**
 * ActionTooltip Component
 * Reusable tooltip wrapper for action buttons
 * 
 * @param {string} title - Tooltip text to display
 * @param {ReactNode} children - Button or element to wrap
 * @param {string} placement - Tooltip placement (default: 'top')
 */
const ActionTooltip = ({ title, children, placement = 'top', ...props }) => {
  return (
    <Tooltip title={title} placement={placement} {...props}>
      {children}
    </Tooltip>
  );
};

export default ActionTooltip;
