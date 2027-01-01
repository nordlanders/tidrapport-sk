import { useQuery } from '@tanstack/react-query';
import {
  Banknote, BarChart3, Briefcase, Building2, CalendarDays, CalendarOff, CalendarX, Clock, Copy, FileCheck, FileSpreadsheet,
  FolderKanban, GripVertical, History, KeyRound, ListChecks, Mail, Loader2, LogOut, MessageCircle, Save, ScrollText,
  Send, Server, Timer, Undo2, UserCheck, Users, UsersRound, Wrench, type LucideIcon,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { parseHelpMarkup } from '@/lib/help-markup';
import { fetchManual, type ManualBlock } from '@/lib/help-service';
import type { ManualKind } from '@/lib/manual-access';

const ICONS: Record<string, LucideIcon> = {
  Banknote, BarChart3, Briefcase, Building2, CalendarDays, CalendarOff, CalendarX, Clock, Copy, FileCheck, FileSpreadsheet,
  FolderKanban, GripVertical, History, KeyRound, ListChecks, Mail, LogOut, MessageCircle, Save, ScrollText,
  Send, Server, Timer, Undo2, UserCheck, Users, UsersRound, Wrench,
};

function ManualIcon({ name, className }: { name?: string; className: string }) {
  const Icon = name ? ICONS[name] : undefined;
  return Icon ? <Icon className={className} /> : null;
}

function ManualText({ text }: { text: string }) {
  return (
    <>
      {parseHelpMarkup(text).map((segment, index) => {
        if (segment.style === 'bold') return <strong key={index}>{segment.text}</strong>;
        if (segment.style === 'emphasis') return <em key={index}>{segment.text}</em>;
        return <span key={index}>{segment.text}</span>;
      })}
    </>
  );
}

function ManualBlocks({ blocks }: { blocks: ManualBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        if (block.type === 'p') {
          return (
            <p key={index} className={block.icon ? 'flex items-center gap-2' : undefined}>
              <ManualIcon name={block.icon} className="h-4 w-4 shrink-0" />
              <span><ManualText text={block.text ?? ''} /></span>
            </p>
          );
        }
        const List = block.type;
        return (
          <List key={index} className={`${block.type === 'ol' ? 'list-decimal' : 'list-disc'} pl-5 space-y-1`}>
            {(block.items ?? []).map((item, itemIndex) => <li key={itemIndex}><ManualText text={item} /></li>)}
          </List>
        );
      })}
    </>
  );
}

interface ManualViewProps {
  manual: ManualKind;
  /** False until the signed-in user is known to be allowed to read this manual. */
  enabled: boolean;
}

export function ManualView({ manual, enabled }: ManualViewProps) {
  const { data: cards, isPending, error } = useQuery({
    queryKey: ['manual', manual],
    queryFn: () => fetchManual(manual),
    enabled,
    staleTime: Infinity,
  });

  if (error) {
    return <p role="alert" className="py-8 text-center">Manualen kunde inte hämtas. Ladda om sidan och försök igen.</p>;
  }
  if (isPending) {
    return (
      <div className="flex items-center justify-center py-8" role="status" aria-label="Laddar manualen">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <>
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ManualIcon name={card.icon} className="h-5 w-5 text-primary" />
              {card.title}
            </CardTitle>
            {card.description && <CardDescription>{card.description}</CardDescription>}
          </CardHeader>
          {card.items ? (
            <CardContent>
              <Accordion type="multiple" className="w-full">
                {card.items.map((item) => (
                  <AccordionItem key={item.id} value={item.id}>
                    <AccordionTrigger>
                      <span className="flex items-center gap-2">
                        <ManualIcon name={item.icon} className="h-4 w-4" />
                        {item.title}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                      <ManualBlocks blocks={item.blocks} />
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          ) : (
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <ManualBlocks blocks={card.blocks ?? []} />
            </CardContent>
          )}
        </Card>
      ))}
    </>
  );
}
