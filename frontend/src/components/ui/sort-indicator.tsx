import React from 'react';
import { ArrowUp, ArrowDown, ChevronsUpDown } from 'lucide-react';
export function SortIndicator({
  active,
  direction = 'asc',
}: {
  active: boolean;
  direction?: string;
}) {
  const Icon = active ? (direction === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown;
  return (
    <Icon
      aria-hidden="true"
      className={
        'ml-1 inline h-3.5 w-3.5 align-text-bottom ' +
        (active ? 'text-primary' : 'text-muted-foreground/60')
      }
    />
  );
}
