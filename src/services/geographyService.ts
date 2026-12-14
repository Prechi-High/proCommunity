export type GeographyCountry = { name: string; states: string[] };

const ENDPOINT = "https://countriesnow.space/api/v0.1/countries/states";

function fallbackCountries(): GeographyCountry[] {
  try {
    const supportedValuesOf = (Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    }).supportedValuesOf;
    const displayNames = new Intl.DisplayNames(["en"], { type: "region" });
    const codes = supportedValuesOf?.("region") ?? [];
    const countries = codes
      .map((code) => ({ code, name: displayNames.of(code) ?? code }))
      .filter(({ code, name }) => /^[A-Z]{2}$/.test(code) && name && name !== code)
      .sort((a, b) => a.name.localeCompare(b.name));
    return countries.map(({ name }) => ({ name, states: [] }));
  } catch {
    return [
      { name: "Nigeria", states: [] },
      { name: "Ghana", states: [] },
      { name: "Kenya", states: [] },
      { name: "South Africa", states: [] },
      { name: "United Kingdom", states: [] },
      { name: "United States", states: [] },
      { name: "Canada", states: [] },
      { name: "Australia", states: [] },
    ];
  }
}

export async function loadCountriesAndStates(): Promise<GeographyCountry[]> {
  try {
    const response = await fetch(ENDPOINT, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("location_api_failed");
    const payload = await response.json() as { error?: boolean; msg?: string; data?: Array<{ name: string; states?: Array<{ name: string }> }> };
    if (payload.error || !Array.isArray(payload.data)) throw new Error("location_api_invalid");
    const countries = payload.data.map((country) => ({
      name: country.name,
      states: Array.isArray(country.states) ? country.states.map((state) => state.name).filter(Boolean) : [],
    }));
    if (countries.length) return countries;
    throw new Error("location_api_empty");
  } catch {
    // Location is optional. Keep onboarding usable even when the external
    // geography provider is unavailable.
    return fallbackCountries();
  }
}
