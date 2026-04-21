import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const labels: Record<string, string> = {
  draft: 'Utkast',
  submitted: 'Inskickad',
  approved: 'Godkänd',
  returned: 'Återskickad',
};

const styles: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  submitted: 'bg-info/15 text-info border-info/30',
  approved: 'bg-success/15 text-success border-success/30',
  returned: 'bg-warning/15 text-warning-foreground border-warning/30',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn('font-medium', styles[status] || styles.draft)}>
      {labels[status] || status}
    </Badge>
  );
}
