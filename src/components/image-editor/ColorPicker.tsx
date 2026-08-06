import React from 'react';

const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#000000', '#ffffff'];

export const ColorPicker: React.FC<{ color: string; onChange: (c: string) => void }> = ({
  color,
  onChange,
}) => (
  <div className="flex items-center gap-1.5">
    {COLORS.map((c) => (
      <button
        key={c}
        type="button"
        onClick={() => onChange(c)}
        style={{ backgroundColor: c }}
        className={`w-6 h-6 rounded-full border border-slate-300 ${
          color === c ? 'ring-2 ring-blue-500 scale-110' : ''
        }`}
      />
    ))}
    <input
      type="color"
      value={color}
      onChange={(e) => onChange(e.target.value)}
      className="w-6 h-6 p-0 border-0 rounded-full cursor-pointer"
    />
  </div>
);
