/** Matching Carrom artwork; stable IDs preserve existing purchases and fragments. */
export const CARROM_MANDALAS = [
  {key:'lotus',name:'Lotus Aurora',art:0,description:'Pearl lotus petals, jade enamel and rose-gold filigree.',frame:'#294e45',trim:'#dba67f',surface:'#fff4e7',shade:'#d2bfa8',ink:'#4e6559',face:'#19785e',dark:'#123c30',accent:'#f3c998'},
  {key:'celestial',name:'Celestial Sapphire',art:1,description:'Lapis starbursts, golden compass rosettes and celestial inlay.',frame:'#192e5c',trim:'#c7a04b',surface:'#edf5ff',shade:'#afc2dd',ink:'#294c77',face:'#234f9a',dark:'#13294c',accent:'#f6d58b'},
  {key:'garden',name:'Emerald Garden',art:2,description:'Malachite leaves, copper lace and a flowering garden medallion.',frame:'#143f32',trim:'#be986c',surface:'#edf9e7',shade:'#a8c7ac',ink:'#315e45',face:'#23724b',dark:'#102f21',accent:'#f0c48b'},
  {key:'amethyst',name:'Amethyst Lace',art:3,description:'Violet gemstones, platinum scallops and delicate layered lace.',frame:'#3f2859',trim:'#c5b4d4',surface:'#f7edff',shade:'#c2b0d5',ink:'#67477c',face:'#834eaf',dark:'#332042',accent:'#f1dbff'},
  {key:'ember',name:'Ember Sun',art:4,description:'Garnet rays, amber beadwork and radiant brass sun petals.',frame:'#59261e',trim:'#dcaa50',surface:'#fff1d7',shade:'#d4ae7a',ink:'#85432c',face:'#ba5328',dark:'#4c1b17',accent:'#ffdb86'},
  {key:'tide',name:'Pearl Tide',art:5,description:'Turquoise waves, pearlescent shell fans and silver ocean scrollwork.',frame:'#204e5c',trim:'#b4d5db',surface:'#eefbf9',shade:'#accbd0',ink:'#365e6a',face:'#278597',dark:'#143b45',accent:'#e0f5f7'},
  {key:'crimson-lotus',name:'Crimson Lotus',art:6,description:'Crimson lotus petals and gold scrollwork on warm maple.',frame:'#642321',trim:'#d7a44e',surface:'#fff0d9',shade:'#ce9b64',ink:'#64221f',face:'#a72e35',dark:'#431a20',accent:'#f5d18a'},
  {key:'sapphire-rosette',name:'Sapphire Rosette',art:7,description:'Sapphire floral inlay and golden flourishes on pale maple.',frame:'#203754',trim:'#ceab62',surface:'#fff3df',shade:'#cbb28c',ink:'#233e66',face:'#315b92',dark:'#182e4c',accent:'#f5d998'},
  {key:'peacock-court',name:'Peacock Court',art:8,description:'Twin emerald peacocks with teal eyes and golden feathers.',frame:'#164c3d',trim:'#cca34d',surface:'#f5d8aa',shade:'#b7824d',ink:'#184c3f',face:'#21755b',dark:'#0c332d',accent:'#f4cb70'},
  {key:'amethyst-bloom',name:'Amethyst Bloom',art:9,description:'Layered violet petals with delicate cream and gold filigree.',frame:'#503459',trim:'#cbb38a',surface:'#f9ead5',shade:'#c3a584',ink:'#633f71',face:'#8e5793',dark:'#35233f',accent:'#f4dbb0'},
  {key:'golden-sun',name:'Golden Sun',art:10,description:'Radiant amber sun rays and honey-gold maple grain.',frame:'#773c1b',trim:'#e1a642',surface:'#ffe3ae',shade:'#c78c4e',ink:'#743616',face:'#c3761c',dark:'#542a15',accent:'#ffdc85'},
  {key:'silver-moon',name:'Silver Moon',art:11,description:'A silver crescent, compass star and lunar inlay on ash wood.',frame:'#414952',trim:'#c9c4b8',surface:'#e8e5df',shade:'#aba9a4',ink:'#414953',face:'#89939e',dark:'#29323c',accent:'#f4eee1'},
  {key:'turquoise-dreamcatcher',name:'Turquoise Dreamcatcher',art:12,description:'Turquoise beadwork, woven rings and feather artwork on maple.',frame:'#5c3923',trim:'#c3a05d',surface:'#ffe5be',shade:'#c79960',ink:'#5a3925',face:'#238c87',dark:'#163d3b',accent:'#f6d699'},
  {key:'celtic-tree',name:'Celtic Tree',art:13,description:'A golden tree and interwoven emerald knotwork on oak.',frame:'#1d4428',trim:'#c7a14b',surface:'#f1d6a7',shade:'#ae7e48',ink:'#244631',face:'#427245',dark:'#14321f',accent:'#f0cc77'},
] as const;
export const CARROM_HERITAGE = CARROM_MANDALAS.filter(theme=>theme.art>=6);
export type CarromMandala = typeof CARROM_MANDALAS[number];
export const CARROM_MANDALA_BUNDLES = [
  ...CARROM_MANDALAS.map(theme=>({id:`carrom-mandala-${theme.key}-bundle`,name:`${theme.name} Collection`,price:456,currency:'carrom_points' as const,
    items:[`carrom-board-mandala-${theme.key}`,`carrom-pucks-mandala-${theme.key}`,`carrom-striker-mandala-${theme.key}`]})),
  {id:'carrom-mandala-complete-bundle',name:'Complete Mandala Collection',price:2592,currency:'carrom_points' as const,
    items:CARROM_MANDALAS.filter(theme=>theme.art<6).flatMap(theme=>[`carrom-board-mandala-${theme.key}`,`carrom-pucks-mandala-${theme.key}`,`carrom-striker-mandala-${theme.key}`])},
];
