export const districts = ['Santiago Centro', 'Providencia', 'Ñuñoa', 'Pudahuel'];

const horizons = [
  [[4,68,83],[67,47,111],[107,52,90],[151,66,126],[209,37,78],[242,65,98]],
  [[312,61,123],[368,51,151],[414,64,110],[478,39,83],[514,59,132],[581,47,96]],
  [[623,43,67],[665,62,101],[724,38,131],[758,59,85],[814,46,111],[856,54,87]],
  [[904,57,74],[954,62,99],[1012,49,81],[1052,55,113],[1102,55,65],[1152,48,91]],
];

function building(x, width, height, district, index) {
  const y = 510 - height;
  const columns = Math.max(2, Math.floor((width - 12) / 11));
  const spacing = (width - 14) / columns;
  const windows = [];
  for (let row = 0; row < (height - 19) / 12; row++) {
    for (let column = 0; column < columns; column++) {
      const seed = column * 31 + row * 19 + district * 13 + index * 23;
      if (seed % 9 < 2) continue;
      windows.push(`<rect class="window${seed % 5 === 0 ? ' ember' : ''}" x="${(x + 7 + column * spacing).toFixed(1)}" y="${y + 11 + row * 12}" width="${seed % 3 === 0 ? 3 : 5}" height="4" style="--spark:${seed % 11 * 32}ms"/>`);
    }
  }
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="1" fill="url(#building)" stroke="#23324b"/>
    <path d="M${x} ${y}h${width}" stroke="#55617a" opacity=".39"/>${windows.join('')}`;
}

export function skyline() {
  const stars = Array.from({ length: 85 }, (_, n) => {
    const x = (n * 139 + n * n * 7) % 1200;
    const y = 12 + ((n * 47 + n * n * 13) % 214);
    return `<circle cx="${x}" cy="${y}" r="${n % 6 === 0 ? 1.3 : .65}" fill="#d4dfff" opacity="${.14 + (n % 6) * .09}"/>`;
  }).join('');
  const remoteBuildings = Array.from({ length: 90 }, (_, n) => {
    const x = n * 14;
    const height = 25 + ((n * 67 + n * n * 9) % 53);
    return `<path d="M${x} 503v-${height}h${11 + n % 5}v${height}Z" fill="${n % 2 ? '#18243a' : '#1e2b45'}"/>`;
  }).join('');
  const tower = `<path d="M546 510V292l15-14 27 6v226Z" fill="url(#building)" stroke="#435570"/>
    <path d="M561 278v-11m-8 34h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29m-29 8h29" fill="none" stroke="#56708d" opacity=".46"/>
    <circle cx="561" cy="266" r="2" fill="#e06855"/>
    ${Array.from({ length: 20 }, (_, row) => `<path class="window" d="M555 ${297 + row * 8}h5v3h-5zm14 0h11v3h-11z" style="--spark:${row * 19}ms"/>`).join('')}`;
  return `<svg class="skyline" viewBox="0 0 1200 545" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Silueta ficticia de Santiago con los Andes al anochecer">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0c1429"/><stop offset=".56" stop-color="#232950"/><stop offset=".86" stop-color="#775569"/><stop offset="1" stop-color="#a17668"/></linearGradient>
      <radialGradient id="sunset" cx=".47" cy=".95" r=".67"><stop stop-color="#f8a97b" stop-opacity=".48"/><stop offset="1" stop-color="#7e5278" stop-opacity="0"/></radialGradient>
      <linearGradient id="mountain" x2=".12" y2="1"><stop stop-color="#61708d"/><stop offset="1" stop-color="#28344f"/></linearGradient>
      <linearGradient id="building" x2=".3" y2="1"><stop stop-color="#17233b"/><stop offset="1" stop-color="#0a111f"/></linearGradient>
      <linearGradient id="ground" x2="0" y2="1"><stop stop-color="#111a2b"/><stop offset="1" stop-color="#080d17"/></linearGradient>
      <radialGradient id="street" cx=".5" cy="1" r=".78"><stop stop-color="#ffb35a" stop-opacity=".66"/><stop offset="1" stop-color="#a84c25" stop-opacity="0"/></radialGradient>
      <linearGradient id="wave"><stop stop-color="#ffd49a" stop-opacity="0"/><stop offset=".6" stop-color="#ffd49a" stop-opacity=".65"/><stop offset="1" stop-color="#ffd49a" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="1200" height="545" fill="url(#sky)"/><rect width="1200" height="545" fill="url(#sunset)"/>
    ${stars}
    <circle cx="964" cy="112" r="20" fill="#e3d7c0" opacity=".15"/>
    <path fill="#eee3cf" opacity=".78" d="M975 96a19 19 0 1 0 0 31 20 20 0 0 1 0-31Z"/>
    <path fill="url(#mountain)" d="M0 337l49-24 44 7 38-41 28 12 60-52 35 25 51-63 34 26 24-14 31 21 79-85 39 49 23-13 44 53 48-38 39 30 33-20 27 16 91-94 43 49 23-17 43 48 52-37 47 38 35-15 55 48 60-33 55 36v222H0Z"/>
    <path fill="#aeb3c3" opacity=".62" d="M394 234l79-85 39 49 23-13 44 53-40-24-19-4-19 12-26-30-21 27-15-5-45 20Zm332-8 91-94 43 49 23-17 43 48-47-23-28 13-31-33-22 16-23 8-49 33Z"/>
    <path fill="#26324f" d="M0 384l53-28 67-5 77-36 92 47 65-18 59 41 94-33 48 26 66-23 69 15 53-28 59 8 74-46 83 37 69-17 60 35 62-22 50 18v168H0Z"/>
    <path fill="#202e48" d="M0 424l76-38 65 6 77-19 75 36 85-18 57 26 71-24 61 19 98-25 52 17 116-28 57 30 66-9 68 9 78-24 98 40v115H0Z"/>
    ${remoteBuildings}
    <rect y="499" width="1200" height="46" fill="url(#ground)"/>
    ${horizons.map((blocks, district) => `<g class="district-light" data-light="${district + 1}">
      <rect class="street-glow" x="${district * 300}" y="362" width="300" height="178" fill="url(#street)"/>
      ${district === 1 ? tower : ''}
      ${blocks.map(([x, w, h], index) => building(x, w, h, district, index)).join('')}
      <path class="road-light" d="M${district * 300 + 12} 517h276"/>
    </g>`).join('')}
    <path d="M0 535q294-25 582 0c221 18 416-25 618-5v15H0Z" fill="#080d17"/>
    <rect class="light-wave" x="-600" width="600" height="545" fill="url(#wave)" opacity="0" />
  </svg>`;
}
