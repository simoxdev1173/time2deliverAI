'use client';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { translate } from '@/lib/labels';
const conditions: Record<string, string> = {
  '0': 'Excellent état',
  '1': 'Bon état',
  '2': 'État moyen',
  '3': 'Mauvais état',
};
export function ChoiceSelect({
  id,
  label,
  value,
  values,
  onChange,
  disabled = false,
  kind,
}: {
  id: string;
  label: string;
  value: string;
  values: string[];
  onChange: (value: string) => void;
  disabled?: boolean;
  kind?: 'condition' | 'deliveries';
}) {
  const content = (v: string) => {
    return (
      <span className="choice-content">
        <span>
          {kind === 'condition'
            ? conditions[v]
            : kind === 'deliveries'
              ? `${v} livraison${v === '1' ? '' : 's'}`
              : translate(v)}
        </span>
      </span>
    );
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id} aria-label={label}>
          <SelectValue>{content(value)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {values.map((v) => (
            <SelectItem
              key={v}
              value={v}
              textValue={kind === 'condition' ? conditions[v] : translate(v)}
            >
              {content(v)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
