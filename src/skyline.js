export const districts = ['Santiago Centro', 'Providencia', 'Ñuñoa', 'Pudahuel'];

// Window grids are traced against the 1344 × 756 skyline.
const facades = [
  [
    [78,479,23,21,5,4],[113,473,17,21,4,4],[141,465,20,31,4,5],[167,463,24,31,5,6],
    [198,458,19,28,4,5],[221,469,20,28,4,5],[247,473,23,36,5,6],[274,470,21,37,4,6],
    [301,479,18,28,4,5],[326,473,17,24,4,5],[344,477,22,21,4,4],
    [307,552,22,15,5,3],[339,566,25,13,5,3],[390,565,18,14,4,3],
    [287,697,35,15,6,3],[329,708,30,17,6,3],[369,701,18,16,4,3],
  ],
  [
    [457,460,34,46,7,8],[474,482,28,60,6,10],[518,488,25,29,5,6],[530,483,34,56,6,10],
    [573,408,36,87,7,15],[574,499,30,41,6,7],[609,489,25,52,5,9],
    [637,448,17,25,4,5],[661,450,20,25,4,5],[645,506,26,28,6,5],
    [447,568,24,13,5,3],[526,559,27,13,5,3],[581,565,33,18,6,3],
    [498,665,19,12,5,3],[543,652,27,12,5,3],[620,699,26,12,5,3],
  ],
  [
    [699,489,27,52,5,8],[733,486,37,64,6,11],[749,453,19,38,4,7],[781,499,37,49,7,8],
    [854,237,35,155,6,26],[850,395,43,91,7,16],[848,488,51,48,8,8],
    [909,534,31,24,6,4],[950,540,37,23,8,4],[929,466,23,23,6,5],
    [986,467,17,25,4,4],[738,588,20,12,5,3],[783,588,32,14,6,3],
    [802,667,28,13,5,3],[916,611,43,15,8,3],[952,599,24,14,5,3],
  ],
  [
    [1006,466,58,54,11,10],[1088,466,15,25,4,5],[1113,458,21,22,4,4],
    [1147,454,18,26,4,5],[1166,464,16,28,4,5],[1190,476,21,25,5,5],
    [1209,555,33,43,6,7],[1247,564,26,31,5,6],[1288,565,22,50,4,8],
    [1313,558,20,41,4,7],[1131,550,27,27,5,5],[1176,545,15,29,4,6],
    [1049,616,24,13,5,3],[1089,641,29,13,6,3],[1140,661,34,14,7,3],[1245,698,36,16,7,3],
  ],
];

function lamps([x, y, width, height, columns, rows], district, building) {
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  const windows = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const seed = column * 31 + row * 19 + district * 13 + building * 23;
      if (seed % 9 < 3) continue;
      const w = (cellWidth * (seed % 3 === 0 ? .35 : .67)).toFixed(1);
      const h = (cellHeight * .49).toFixed(1);
      windows.push(`<rect class="window${seed % 5 === 0 ? ' ember' : ''}"
        x="${(x + column * cellWidth).toFixed(1)}" y="${(y + row * cellHeight).toFixed(1)}"
        width="${w}" height="${h}" rx=".3" style="--spark:${seed % 11 * 32}ms"/>`);
    }
  }
  return windows.join('');
}

export function skyline() {
  return `<svg class="skyline" viewBox="0 0 1344 756" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Silueta ficticia de Santiago con los Andes al anochecer">
    <defs>
      <radialGradient id="street"><stop stop-color="#ffb35a" stop-opacity=".45"/><stop offset="1" stop-color="#a84c25" stop-opacity="0"/></radialGradient>
      <linearGradient id="wave"><stop stop-color="#ffd49a" stop-opacity="0"/><stop offset=".6" stop-color="#ffd49a" stop-opacity=".6"/><stop offset="1" stop-color="#ffd49a" stop-opacity="0"/></linearGradient>
    </defs>
    <image href="/skyline.jpg" width="1344" height="756"/>
    ${facades.map((blocks, district) => `<g class="district-light" data-light="${district + 1}">
      <ellipse class="street-glow" cx="${district * 336 + 168}" cy="550" rx="175" ry="140" fill="url(#street)"/>
      ${blocks.map((block, index) => lamps(block, district, index)).join('')}
    </g>`).join('')}
    <rect class="light-wave" x="-600" y="375" width="600" height="381" fill="url(#wave)" opacity="0" />
  </svg>`;
}
