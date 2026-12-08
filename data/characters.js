// Source sheets remain untouched. Each portrait has an independent SVG viewport
// and, where props overlap columns, a shaped clipping boundary in source pixels.
const CHARACTER_SHEETS=[
 {name:'收银员小绿',src:'assets/characters/cashier-transparent.webp',width:2816,height:1584,frames:[
  [15,185,535,1130],[555,185,570,1130],[1130,350,515,965],[1650,265,525,1050],[2180,255,630,1060]
 ]},
 {name:'王店长',src:'assets/characters/owner-transparent.webp',width:3136,height:1344,frames:[
  [85,95,510,1015],[635,95,585,1015],[1260,95,540,1015],[1830,95,580,1015],[2440,95,655,1015]
 ]},
 {name:'老仓',src:'assets/characters/warehouse.webp',width:3136,height:1344,frames:[
  [15,40,595,1230],[625,40,630,1230],[1260,40,550,1230],
  [1815,40,700,1230,'1815,40 2395,40 2395,900 2515,1020 2515,1270 1815,1270'],
  [2400,40,736,1230,'2400,40 3136,40 3136,1270 2530,1270 2530,920 2400,900']
 ]},
 {name:'超市经理',src:'assets/characters/manager-transparent.webp',width:3136,height:1344,frames:[
  [55,50,555,1220],[630,50,625,1220],[1260,50,530,1220],[1820,50,668,1220],[2492,50,644,1220]
 ]}
];
const CharacterPortrait={
 mood(stage){return [0,1,1,2,3,3,4][stage]??0},
 sequence:0,
 markup(role,mood){
  const sheet=CHARACTER_SHEETS[role],frame=sheet.frames[mood],id='portrait-clip-'+(++this.sequence);
  const [x,y,w,h,polygon]=frame;
  const clip=polygon?`<polygon points="${polygon}"/>`:`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  return `<svg class="character-portrait" viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="${sheet.name} · ${['正常','惊讶','无奈','崩溃','兴奋'][mood]}" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse">${clip}</clipPath></defs><image preserveAspectRatio="none" href="${sheet.src}" x="0" y="0" width="${sheet.width}" height="${sheet.height}" clip-path="url(#${id})"/></svg>`;
 }
};
