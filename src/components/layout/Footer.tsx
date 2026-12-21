import { ContentContainer } from '@/design-system/sundsvall-design-system-e0288b';
import { Zap } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t bg-background-content mt-auto">
      <ContentContainer width="wide" className="py-[var(--sk-spacing-16)]">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-[var(--sk-spacing-8)] text-small text-dark-primary">
          <div className="flex items-center gap-[var(--sk-spacing-6)]">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-md rounded-full" />
              <div className="relative p-[var(--sk-spacing-6)] rounded-utility bg-gradient-to-br from-primary via-primary/80 to-accent border border-primary/30 shadow-50">
                <Zap className="h-[var(--sk-spacing-12)] w-[var(--sk-spacing-12)] text-primary-foreground" />
              </div>
            </div>
            <span className="font-medium text-small">
              <span>DigIT</span>
              <span className="ml-[var(--sk-spacing-4)]">Black Op's</span>
            </span>
          </div>
          <span className="hidden sm:inline">•</span>
          <span className="text-small">
            Designed and Engineered by DigIT Black Op's 2026
          </span>
        </div>
      </ContentContainer>
    </footer>
  );
}
