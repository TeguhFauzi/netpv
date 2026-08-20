'use client';
import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

interface Option {
  value: string;
  label: string;
  bgColor?: string;
  color?: string;
}

interface CustomSelectProps {
  name: string;
  defaultValue: string;
  options: Option[];
}

export default function CustomSelect({ name, defaultValue, options }: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState(defaultValue);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (val: string) => {
    setSelected(val);
    setIsOpen(false);
  };

  const selectedOption = options.find(o => o.value === selected) || options[0];

  return (
    <div ref={ref} style={{ position: 'relative', width: 'fit-content' }}>
      <input type="hidden" name={name} value={selected} />
      
      <button 
        type="button" 
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.375rem 0.75rem',
          backgroundColor: selectedOption.bgColor || 'var(--bg-card)',
          color: selectedOption.color || 'var(--text-main)',
          border: selectedOption.bgColor ? 'none' : '1px solid var(--border-color)',
          borderRadius: '9999px',
          fontSize: '0.875rem',
          fontWeight: 600,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          minWidth: '100px',
          justifyContent: 'space-between'
        }}
      >
        {selectedOption.label}
        <ChevronDown size={14} style={{ transition: 'transform 0.2s', transform: isOpen ? 'rotate(180deg)' : 'rotate(0)' }} />
      </button>

      {isOpen && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          right: 0,
          minWidth: '100%',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-lg)',
          zIndex: 9999,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleSelect(opt.value)}
              style={{
                padding: '0.625rem 1rem',
                border: 'none',
                background: 'transparent',
                textAlign: 'left',
                fontSize: '0.875rem',
                cursor: 'pointer',
                color: selected === opt.value ? 'var(--primary)' : 'var(--text-main)',
                backgroundColor: selected === opt.value ? 'var(--primary-light)' : 'transparent',
                fontWeight: selected === opt.value ? 600 : 400,
                transition: 'background 0.2s',
                whiteSpace: 'nowrap'
              }}
              onMouseEnter={(e) => {
                if (selected !== opt.value) e.currentTarget.style.backgroundColor = 'var(--bg-main)';
              }}
              onMouseLeave={(e) => {
                if (selected !== opt.value) e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
