const CITIES = [
  'Agadir', 'Agdz', 'Aghbala', 'Ahfir', 'Aïn Aouda', 'Aïn Beni Mathar', 'Aïn Harrouda',
  'Aïn Taoujdate', 'Aït Baha', 'Aït Melloul', 'Aït Ourir', 'Aklim', 'Al Hoceïma',
  'Amizmiz', 'Arfoud', 'Asilah', 'Azemmour', 'Azilal', 'Azrou', 'Bejaâd', 'Ben Ahmed',
  'Ben Guerir', 'Ben Taïeb', 'Benslimane', 'Berkane', 'Berrechid', 'Bhalil', 'Biougra',
  'Bouarfa', 'Boujdour', 'Boujniba', 'Boulemane', 'Bouskoura', 'Bouznika', 'Casablanca',
  'Chefchaouen', 'Chichaoua', 'Dakhla', 'Dar Bouazza', 'Debdou', 'Demnate', 'Deroua',
  'Drarga', 'Driouch', 'El Aïoun Sidi Mellouk', 'El Hajeb', 'El Jadida',
  'El Kelaâ des Sraghna', 'Errachidia', 'Essaouira', 'Fès', 'Figuig', 'Fnideq',
  'Fquih Ben Salah', 'Goulmima', 'Guelmim', 'Guercif', 'Had Soualem', 'Harhoura',
  'Ifrane', 'Imintanoute', 'Imouzzer Kandar', 'Inezgane', 'Jerada', 'Jorf El Melha',
  'Karia Ba Mohamed', 'Kelaat M’Gouna', 'Kénitra', 'Khémisset', 'Khénifra', 'Khouribga',
  'Ksar El Kébir', 'Laâyoune', 'Larache', 'Marrakech', 'Martil', 'M’diq', 'Mediouna',
  'Mechra Bel Ksiri', 'Midar', 'Midelt', 'Missour', 'Mohammédia', 'Moulay Bousselham',
  'Moulay Driss Zerhoun', 'Mrirt', 'Nador', 'Oualidia', 'Ouarzazate', 'Ouezzane',
  'Oujda', 'Oulad Teïma', 'Rabat', 'Rich', 'Rommani', 'Safi', 'Saïdia', 'Salé',
  'Sefrou', 'Selouane', 'Settat', 'Sidi Allal El Bahraoui', 'Sidi Bennour',
  'Sidi Bou Othmane', 'Sidi Ifni', 'Sidi Kacem', 'Sidi Rahal', 'Sidi Slimane',
  'Skhirat', 'Smara', 'Souk El Arbaa', 'Tafraout', 'Tahannaout', 'Taliouine',
  'Tameslouhte', 'Tanger', 'Tan-Tan', 'Taounate', 'Taourirt', 'Taroudant', 'Tata',
  'Taza', 'Témara', 'Tétouan', 'Tiflet', 'Tinghir', 'Tiznit', 'Youssoufia', 'Zagora',
  'Zaïo', 'Zeghanghane'
].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));

function cityKey(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[’'`-]/g, ' ').replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim().replace(/\s+/g, ' ');
}

const BY_KEY = new Map(CITIES.map(city => [cityKey(city), city]));
for (const alias of ['casa', 'dar el beida', 'dar al beida', 'ad dar al bayda', 'الدار البيضاء']) {
  BY_KEY.set(cityKey(alias), 'Casablanca');
}

function canonicalCity(value) { return BY_KEY.get(cityKey(value)) || null; }
function deliveryFeeForCity(value) {
  const city = canonicalCity(value);
  return city ? (city === 'Casablanca' ? 0 : 50) : null;
}

module.exports = Object.freeze({ CITIES, canonicalCity, deliveryFeeForCity });
