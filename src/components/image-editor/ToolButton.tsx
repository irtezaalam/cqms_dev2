import React from 'react';

interface ToolButtonProps {
  label: string;
  isActive?: boolean;
  isDisabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

export const ToolButton: React.FC<ToolButtonProps> = ({
  label,
  isActive = false,
  isDisabled = false,
  onClick,
  children,
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={isDisabled}
    onClick={onClick}
    className={`p-2 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
    } disabled:opacity-40`}
  >
    {children}
  </button>
);
