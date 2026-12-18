// A10: one resolver per sales import. Same rules as utils/salesExcelUtil.js#ensureCityAndArea (case-insensitive
// trimmed match, auto-create with capitalised name, failures leave the field unresolved and never stop the row),
// but the city list is read once, each city's areas once, and a missing city/area is created once even when
// several rows ask for it at the same time.
const capitalize = (s) => (s ? s.trim().charAt(0).toUpperCase() + s.trim().slice(1).toLowerCase() : '');

export function createLocationResolver(api) {
  let citiesPromise = null;
  const cityByKey = new Map();   // lower-case name -> Promise<city|null>
  const areasByCity = new Map(); // cityId -> Promise<area[]>
  const areaByKey = new Map();   // `${cityId}:${lower-case name}` -> Promise<area|null>

  const loadCities = () => (citiesPromise ??= api.get('/cities').then(r => (Array.isArray(r.data) ? r.data : [])).catch(error => { citiesPromise = null; throw error; }));

  const resolveCity = (cleanCity) => {
    const key = cleanCity.toLowerCase();
    if (!cityByKey.has(key)) {
      cityByKey.set(key, loadCities().then(async cities => {
        const found = cities.find(c => c.name && c.name.trim().toLowerCase() === key);
        if (found) return found;
        try { return (await api.post('/cities', { name: capitalize(cleanCity) })).data; }
        catch (err) { console.warn('Could not auto-create city:', err); cityByKey.delete(key); return null; }
      }).catch(error => { cityByKey.delete(key); throw error; }));
    }
    return cityByKey.get(key);
  };

  const resolveArea = (cityObj, cleanArea) => {
    const key = `${cityObj.id}:${cleanArea.toLowerCase()}`;
    if (!areaByKey.has(key)) {
      if (!areasByCity.has(cityObj.id)) {
        areasByCity.set(cityObj.id, api.get(`/areas?cityId=${cityObj.id}`).then(r => (Array.isArray(r.data) ? r.data : [])).catch(error => { areasByCity.delete(cityObj.id); throw error; }));
      }
      areaByKey.set(key, areasByCity.get(cityObj.id).then(async areas => {
        const found = areas.find(a => a.name && a.name.trim().toLowerCase() === cleanArea.toLowerCase());
        if (found) return found;
        try { return (await api.post('/areas', { name: capitalize(cleanArea), cityId: cityObj.id })).data; }
        catch (err) { console.warn('Could not auto-create area:', err); areaByKey.delete(key); return null; }
      }).catch(error => { areaByKey.delete(key); throw error; }));
    }
    return areaByKey.get(key);
  };

  return async function ensureCityAndArea(cityName, areaName) {
    const result = { city: null, area: null };
    if (!cityName && !areaName) return result;
    try {
      const cleanCity = cityName ? cityName.trim() : '';
      if (cleanCity) result.city = await resolveCity(cleanCity);
      const cleanArea = areaName ? areaName.trim() : '';
      if (result.city && cleanArea) result.area = await resolveArea(result.city, cleanArea);
      return result;
    } catch (error) {
      console.error('Error ensuring city and area:', error);
      return result;
    }
  };
}

// Runs `worker(item)` with at most `limit` in flight. Items sharing a key run one after another in input order
// (e.g. rows with the same GST number, so the first row still wins as in a sequential import).
export async function runKeyedWithConcurrency(items, { limit, key }, worker) {
  const chains = new Map();
  items.forEach((item, index) => {
    const k = key(item) ?? `__row${index}`;
    if (!chains.has(k)) chains.set(k, []);
    chains.get(k).push(item);
  });
  const queue = [...chains.values()];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (let chain = queue.shift(); chain; chain = queue.shift()) {
      for (const item of chain) await worker(item);
    }
  });
  await Promise.all(runners);
}
