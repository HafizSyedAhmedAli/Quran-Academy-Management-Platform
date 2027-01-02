'use client';
import { Check } from 'lucide-react';
import { Checkbox as Primitive } from 'radix-ui';

export function Checkbox(props: React.ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      {...props}
      className="flex size-5 shrink-0 items-center justify-center rounded-md border border-white/45 bg-black/20 transition outline-none hover:border-[#e6c158] focus-visible:ring-2 focus-visible:ring-[#e6c158]/50 data-[state=checked]:border-[#e6c158] data-[state=checked]:bg-[#e6c158] data-[state=checked]:text-[#06281b]"
    >
      <Primitive.Indicator>
        <Check className="size-4" strokeWidth={3} />
      </Primitive.Indicator>
    </Primitive.Root>
  );
}
