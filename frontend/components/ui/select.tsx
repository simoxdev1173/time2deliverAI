'use client';
// shadcn/ui Select composition (Radix variant), styled with DeliveryIQ CSS tokens.
import * as React from 'react';
import { Select as Primitive } from 'radix-ui';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
export const Select = Primitive.Root;
export const SelectValue = Primitive.Value;
export function SelectTrigger({
  children,
  className = '',
  ...props
}: React.ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      data-slot="select-trigger"
      className={`ui-select-trigger ${className}`}
      {...props}
    >
      {children}
      <Primitive.Icon asChild>
        <ChevronDown size={15} />
      </Primitive.Icon>
    </Primitive.Trigger>
  );
}
export function SelectContent({
  children,
  ...props
}: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        position="popper"
        sideOffset={6}
        collisionPadding={12}
        className="ui-select-content"
        {...props}
      >
        <Primitive.ScrollUpButton className="ui-select-scroll">
          <ChevronUp size={14} />
        </Primitive.ScrollUpButton>
        <Primitive.Viewport className="ui-select-viewport">{children}</Primitive.Viewport>
        <Primitive.ScrollDownButton className="ui-select-scroll">
          <ChevronDown size={14} />
        </Primitive.ScrollDownButton>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
export function SelectItem({ children, ...props }: React.ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item className="ui-select-item" {...props}>
      <Primitive.ItemText>{children}</Primitive.ItemText>
      <Primitive.ItemIndicator className="ui-select-check">
        <Check size={14} />
      </Primitive.ItemIndicator>
    </Primitive.Item>
  );
}
