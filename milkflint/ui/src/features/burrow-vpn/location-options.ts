// Searchable Burrow location and server option lists, backed by the provider cache.
import type { SearchOption } from '@/components/search-select';
import type { BurrowCountry, BurrowRelay } from './api';

export function countryLabel(country: BurrowCountry): string {
  const name = country.display_name ?? country.name ?? country.code.toUpperCase();
  return `${name} (${country.code})`;
}

export function locationOptions(countries: readonly BurrowCountry[] | undefined): SearchOption[] {
  const options: SearchOption[] = [];
  for (const country of countries ?? []) {
    options.push({
      value: country.code,
      label: countryLabel(country),
      keywords: `${country.code} ${country.name ?? ''} ${country.display_name ?? ''}`,
    });
    for (const city of country.cities ?? []) {
      const cityName = city.name ?? city.code;
      options.push({
        value: city.code,
        label: `${cityName} · ${country.display_name ?? country.name ?? country.code}`,
        keywords: `${city.code} ${cityName} ${country.code}`,
      });
    }
  }
  return options;
}

export function cityOptions(countries: readonly BurrowCountry[] | undefined, countryCode: string): SearchOption[] {
  const country = (countries ?? []).find((item) => item.code === countryCode);
  return (country?.cities ?? []).map((city) => ({
    value: city.code,
    label: city.name ?? city.code,
    keywords: city.code,
  }));
}

export function serverOptions(relays: readonly BurrowRelay[] | undefined): SearchOption[] {
  return (relays ?? []).map((relay) => {
    const place = [relay.city, relay.country?.toUpperCase()].filter((part) => part !== undefined && part !== '').join(', ');
    const title = relay.name !== undefined && relay.name !== '' ? relay.name : relay.id;
    return {
      value: relay.id,
      label: place === '' ? title : `${title} · ${place}`,
      keywords: `${relay.id} ${relay.name ?? ''} ${relay.city ?? ''} ${relay.country ?? ''}`,
    };
  });
}
