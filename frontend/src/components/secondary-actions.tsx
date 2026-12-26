import React from 'react';
import { ChevronDown } from 'lucide-react';
export function SecondaryActions({
  title = 'Mais opções',
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-xl border bg-white p-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">{children}</div>
    </details>
  );
}
