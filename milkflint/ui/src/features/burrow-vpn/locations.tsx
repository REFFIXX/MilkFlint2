// Searchable Burrow location picker. Manual text entry stays available on the page
// when the list is missing or a code is custom.
import { type ReactElement, useMemo } from 'react';
import { SearchSelect } from '@/components/search-select';
import { Button } from '@/components/ui/button';
import type { BurrowCountry } from './api';
import { locationOptions } from './location-options';

export function LocationListPicker({
  id,
  selected,
  countries,
  disabled,
  onChange,
}: {
  id: string;
  selected: readonly string[];
  countries: readonly BurrowCountry[] | undefined;
  disabled?: boolean;
  onChange: (next: string[]) => void;
}): ReactElement {
  const options = useMemo(() => locationOptions(countries), [countries]);
  const unused = options.filter((option) => !selected.includes(option.value));
  return (
    <div className="flex flex-col gap-2">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {selected.map((code) => {
            const match = options.find((option) => option.value === code);
            return (
              <li key={code}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => {
                    onChange(selected.filter((item) => item !== code));
                  }}
                >
                  {match?.label ?? code}
                  <span className="text-muted-foreground">×</span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {unused.length > 0 && (
        <SearchSelect
          id={id}
          options={unused}
          value=""
          placeholder="Search a country or city"
          onChange={(value) => {
            if (value !== '' && !selected.includes(value)) onChange([...selected, value]);
          }}
        />
      )}
    </div>
  );
}
