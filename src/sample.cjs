// Optional authoring tool. The site only needs the resulting point coordinates.
// npm install --no-save sharp && node src/sample.cjs /path/to/portrait.png
'use strict';
const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');
const file = name => path.join(__dirname, name);
const count = 4000;
let seed = 20220707;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const jitter = () => (random() + random() + random() + random() - 2) * 1.73;
const bell = (dx, dy) => Math.exp(-(dx*dx + dy*dy) * .5);

function study(name) {
  const paths = fs.readFileSync(file(name+'.svg'), 'utf8');
  return Buffer.from('<svg width="2000" height="1400" viewBox="0 0 1000 700" xmlns="http://www.w3.org/2000/svg">'+paths+'</svg>');
}

async function sample(source, index) {
  const {data, info} = await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w, height:h} = info;
  const portrait = index === 0;
  if (portrait && w*2!==h*3) throw new Error('Use the 3:2 full-frame portrait study');
  const points=[];
  // Coordinates, local lightness and one of five spectral classes. The order
  // is random so smaller displays can simply use a shorter prefix.
  function add(x,y,light,tint) {
    points.push(Math.round(1536*x),Math.round(1536*y),Math.round(light*99),tint);
  }
  const eyes = [[685,567,3],[870,513,4]];
  if(portrait) {
    for (const [x,y,color] of eyes) add(x/1536,y/1536,1,color);
    for(let i=0;i<15;i++) for(const [x,y,color] of eyes) {
      add((x+16*jitter())/1536,(y+12*jitter())/1536,.27+.46*random(),color);
    }
  }
  const light = i => (.33*data[i]+.4*data[i+1]+.27*data[i+2])*data[i+3]/65025;
  let tries=0;
  while(points.length < count*4) {
    if(++tries>count*4000) throw new Error('Not enough illuminated pixels in study '+index);
    const x=random(), y=random()*h/w;
    const i=4*(Math.floor(x*w)+w*Math.floor(y*w));
    const l=light(i);
    if(l<.063)continue;
    const r=Math.round(.009*w)*4;
    const glint = Math.max(0, l-.25*(light(i-r)+light(i+r)+light(i-r*w)+light(i+r*w)) || 0);
    let chance = Math.pow(l, portrait ? 1.68 : 1.6) + glint*(portrait ? 1.75 : 1.3);
    if(portrait){
      // Use a dark, feathered negative space for the face; there is no face outline.
      const d=bell((x*1536-802)/142,(y*1536-583)/115);
      chance *= 1-.98*Math.min(1,1.89*d);
      // Balance the brilliant rim light on the left against the shaded right ear.
      chance *= .52+.64/(1+Math.exp((.55-x)*28));
    }
    if(random()>chance)continue;
    const color=portrait?(data[i]>data[i+2]*.89 ? 2: 1):index===1?1:4;
    const sigma=(portrait ? .0018 : .0012)+.016*random()**4;
    add(x+jitter()*sigma,y+jitter()*sigma,Math.min(1,.08+.84*l+.37*glint+(portrait && x>.56 ? .1 : 0)),random()<.27?0:color);
  }
  return points;
}

async function main() {
  if(!process.argv[2])throw new Error('Supply a portrait study as the first argument');
  const data=[];
  for (const [i,source] of [process.argv[2],study('window'),study('letter')].entries()) {
    data.push(await sample(source,i));
  }
  fs.writeFileSync(file('stars.json'),JSON.stringify(data)+'\n');
}
main().catch(err => {console.error(err);process.exitCode=1;});
