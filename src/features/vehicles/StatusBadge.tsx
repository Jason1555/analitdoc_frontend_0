import { AlertTriangle, CheckCircle2, CircleOff } from 'lucide-react';
import type { TrackingStatus } from '@/api/types';
import { Badge, type BadgeVariant } from '@/components/ui';
import { ru } from '@/i18n/ru';

export interface StatusBadgeProps {
  status: TrackingStatus;
  label?: string;
}

const VARIANT_MAP: Record<TrackingStatus, BadgeVariant> = {
  not_on_route: 'neutral',
  on_time: 'success',
  delayed: 'danger',
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const text = label?.trim() || ru.vehicles.statusTab.statuses[status];
  const Icon =
    status === 'on_time' ? CheckCircle2 : status === 'delayed' ? AlertTriangle : CircleOff;

  return (
    <Badge variant={VARIANT_MAP[status]} icon={<Icon className="h-3.5 w-3.5" />}>
      {text}
    </Badge>
  );
}
