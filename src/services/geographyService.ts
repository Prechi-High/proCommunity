export type GeographyCountry = { name: string; states: string[] };

const ENDPOINT = "https://countriesnow.space/api/v0.1/countries/states";

export async function loadCountriesAndStates(): Promise<GeographyCountry[]> {
  const response = await fetch(ENDPOINT, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Could not load countries and regions.");
  const payload = await response.json() as { error?: boolean; msg?: string; data?: Array<{ name: string; states?: Array<{ name: string }> }> };
  if (payload.error || !Array.isArray(payload.data)) throw new Error(payload.msg || "Could not load countries and regions.");
  return payload.data.map((country) => ({
    name: country.name,
    states: Array.isArray(country.states) ? country.states.map((state) => state.name).filter(Boolean) : [],
  }));
}
