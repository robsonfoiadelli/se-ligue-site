import * as React from 'react';
import { cn } from '@/lib/utils';

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-ui="card"
      className={cn(
        'sl-card rounded-[10px] border bg-card text-card-foreground shadow-sm',
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = 'Card';
const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-ui="card-header"
      className={cn('sl-card-header flex flex-col gap-1.5 p-4 sm:p-5', className)}
      {...props}
    />
  ),
);
CardHeader.displayName = 'CardHeader';
const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement> & { as?: 'h2' | 'h3' }
>(({ className, as: Comp = 'h2', ...props }, ref) => (
  <Comp
    ref={ref}
    data-ui="card-title"
    className={cn('text-base font-semibold leading-snug tracking-tight', className)}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';
const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    data-ui="card-description"
    className={cn('text-[13px] leading-relaxed text-muted-foreground', className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';
const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { spacing?: 'full' | 'below-header' | 'none' }
>(({ className, spacing = 'full', ...props }, ref) => (
  <div
    ref={ref}
    data-ui="card-content"
    data-spacing={spacing}
    className={cn(
      'sl-card-content',
      { full: 'p-4 sm:p-5', 'below-header': 'px-4 pb-4 sm:px-5 sm:pb-5', none: 'p-0' }[spacing],
      className,
    )}
    {...props}
  />
));
CardContent.displayName = 'CardContent';
const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-ui="card-footer"
      className={cn('flex flex-wrap items-center gap-2 px-4 pb-4 sm:px-5 sm:pb-5', className)}
      {...props}
    />
  ),
);
CardFooter.displayName = 'CardFooter';
export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
