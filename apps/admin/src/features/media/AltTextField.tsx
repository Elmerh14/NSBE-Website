import type { MediaType } from '@nsbe/shared';
import { Label } from '@nsbe/ui/components/label';
import { Textarea } from '@nsbe/ui/components/textarea';
import type { ComponentProps } from 'react';

type AltTextFieldProps = Omit<ComponentProps<typeof Textarea>, 'id'> & {
  type: MediaType;
  error: string | undefined;
};

// The alt text box, with its label, hint and error. Spread react-hook-form's register() into it.
export function AltTextField({ type, error, ...textareaProps }: AltTextFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="media-alt">{type === 'IMAGE' ? 'Alt text' : 'Description (optional)'}</Label>
      <Textarea
        id="media-alt"
        aria-describedby="media-alt-hint"
        aria-invalid={error ? true : undefined}
        {...textareaProps}
      />
      <p id="media-alt-hint" className="text-muted-foreground text-sm">
        Say what it shows, for people using screen readers. For example: “Members at the fall career
        fair”.
      </p>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
