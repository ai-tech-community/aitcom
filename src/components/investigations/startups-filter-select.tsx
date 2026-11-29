import { HubFilterSelect } from "@/components/hub-extras/hub-filter-select";
import { useHubExtras } from "@/components/hub-extras/hub-extras-frame";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** A labelled filter menu whose first item resets it to "all". */
export function FilterSelect({
  id,
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  const redesigned = useHubExtras();
  if (redesigned) {
    return (
      <HubFilterSelect
        id={id}
        label={label}
        value={value}
        options={[{ value: "all", label: allLabel }, ...options]}
        onChange={onChange}
        className="w-full"
      />
    );
  }
  return (
    <div className="flex min-w-0 flex-col">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={label} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="all">{allLabel}</SelectItem>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
