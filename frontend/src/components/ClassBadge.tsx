// ============================================================
// ClassBadge — Badge berwarna berdasarkan kelas deteksi
// ============================================================

import clsx from 'clsx';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  type LucideIcon,
  XCircle,
} from 'lucide-react';

type CoralClass = 'Healthy' | 'Bleaching' | 'Dead' | string;

interface ClassBadgeProps {
  className?: string;
  label?: CoralClass;
  size?: 'sm' | 'md' | 'lg';
}

const CLASS_CONFIG: Record<string, { label: string; icon: LucideIcon; cls: string }> = {
  Healthy: {
    label: 'Sehat',
    icon: CheckCircle2,
    cls: 'bg-coral-healthy-bg text-coral-healthy border border-green-200',
  },
  healthy: {
    label: 'Sehat',
    icon: CheckCircle2,
    cls: 'bg-coral-healthy-bg text-coral-healthy border border-green-200',
  },
  Bleaching: {
    label: 'Memutih',
    icon: AlertTriangle,
    cls: 'bg-coral-bleaching-bg text-coral-bleaching border border-yellow-200',
  },
  bleaching: {
    label: 'Memutih',
    icon: AlertTriangle,
    cls: 'bg-coral-bleaching-bg text-coral-bleaching border border-yellow-200',
  },
  Dead: {
    label: 'Mati',
    icon: XCircle,
    cls: 'bg-coral-dead-bg text-coral-dead border border-red-200',
  },
  dead: {
    label: 'Mati',
    icon: XCircle,
    cls: 'bg-coral-dead-bg text-coral-dead border border-red-200',
  },
  no_detection: {
    label: 'Tidak Terdeteksi',
    icon: HelpCircle,
    cls: 'bg-slate-100 text-slate-600 border border-slate-200',
  },
};

const SIZE_CLS = {
  sm: 'text-xs px-2 py-0.5',
  md: 'text-xs px-2.5 py-1',
  lg: 'text-sm px-3 py-1.5',
};

const ICON_SIZE_CLS = {
  sm: 'w-3 h-3',
  md: 'w-3.5 h-3.5',
  lg: 'w-4 h-4',
};

export default function ClassBadge({ label = '', size = 'md', className }: ClassBadgeProps) {
  const config = CLASS_CONFIG[label] ?? {
    label: label || 'Tidak Diketahui',
    icon: HelpCircle,
    cls: 'bg-gray-100 text-gray-500 border border-gray-200',
  };
  const Icon = config.icon;

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 font-semibold rounded-full',
        config.cls,
        SIZE_CLS[size],
        className
      )}
    >
      <Icon className={clsx(ICON_SIZE_CLS[size], 'shrink-0')} aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

export { CLASS_CONFIG };
