import {surface,css} from './textures.js'
const colors={
  '.':null,k:'#111a29',K:'#0a1120',s:'#24354d',d:'#354961',m:'#576d83',g:'#899ca9',l:'#c8d6d4',w:'#fff5db',W:'#ffffff',
  R:'#b62d33',r:'#ef4345',p:'#ff8873',o:'#e66722',b:'#9e432b',a:'#ff9931',y:'#ffd252',Y:'#fff59b',
  C:'#1b6f81',c:'#3dc2d3',t:'#6ffff4',T:'#b3ffff',B:'#215bb8',u:'#419bff',U:'#7adeff',
  G:'#218365',f:'#45e690',F:'#b9ffd2',v:'#9458e7',V:'#efaeff',n:'#904e36',N:'#d8984c'
}
const cache=new Map()
function painter(w=16,h=16){
  const ctx=surface(w,h)
  const box=(c,x,y,a=1,b=1)=>{
    ctx.fillStyle=colors[c]||c
    ctx.fillRect(x,y,a,b)
  }
  function pattern(rows,x=0,y=0){
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++)if(row[i]!=='.')box(row[i],i+x,j+y)
    })
  }
  function line(c,x,y,X,Y,size=1){
    const n=Math.max(Math.abs(x-X),Math.abs(y-Y))
    for(let i=0;i<=n;i++)box(c,Math.round(x+(X-x)*i/n),Math.round(y+(Y-y)*i/n),size,size)
  }
  return {box,line,pattern,out:()=>ctx.canvas.toDataURL()}
}
function helmet(){
  const {box:b,pattern:p,line:l,out}=painter(32,32)
  b('K',3,28,26,4);b('K',5,26,22,4);b('K',9,23,14,6)
  b('s',5,28,22,4);b('m',6,27,19,2);b('k',8,26,16,2)
  for(let i=0;i<3;i++){
    b('C',1+i*2,29-i,7,5);b('c',1+i*2,29-i,6);b('C',25-i*2,29-i,6,5);b('c',25-i*2,29-i,5)
  }
  b('k',9,27,14,4);b('d',11,29,10,3);b('c',13,30,6,1);b('T',14,30,2)
  p([
    '.........kkkkkkkkkkk.........',
    '......kkkmmgggllgggmkkk......',
    '.....kgglllwwwwwwwlgggmkk....',
    '....kmllwwwwllggmmmmmmdmdk...',
    '...kmlwwwllgmmmmggggggmmmdk..',
    '...klwwggmmmddskkkkkksddmdk..',
    '..kglwgmmdsskkkmmgggmmkkmdsk.',
    '..kggmmddkkklllllllllllgkkdk.',
    '..kmmdskkwwwwwllllggggggmmdk.',
    '.kkdkkkgggmmmmmmmmmddddddssk.',
    'kmmkskkkkkkkkkkkkkkkkkkkkkskk',
    'kgdkkooaaaaaaaayyyaaaooooookk',
    'kmgkoayyYYYYYYYYYYYYyyaaaaobk',
    'kmkkoyyYYWYYYYYYYYYyyaaaooobk',
    'kdkkoyYYWYYyaayyyyyyaaaoooobk',
    'kdkkoayYYyaaaaaayyaaaaooobbkk',
    'kdkkoayyaaaooooaaaooooobbkkdk',
    'ksdkkbooooooooooooooobbbkgmsk',
    '.kkmdkkbbbbbbbbbbbbbbkkkgmdk.',
    '..kmgmdkkkkkkkkkkkkkkmmmdskk.',
    '...kdgmmdddssskksddmgllgmdk..',
    '...ksdmmgmmmdkgmdksdggmmdsk..',
    '....kkdsddggkgdgdgkksddskk...',
    '......kkkdddkdsksdkkdkkk.....',
    '.........kkkdsksksdkk........',
    '............kkkkkkk..........'
  ],1,1)
  b('s',2,10,5,2);b('k',2,9,4);b('m',3,10,2);b('a',3,11,2)
  b('k',2,5,2,6);b('k',1,4,3,2);b('c',2,4);b('u',2,6,1,2)
  b('r',6,21,1,2);b('r',7,22,1,2)
  return out()
}
function equipment(name){
  const {box:b,line:l,pattern:p,out}=painter(36,22)
  function shell(c,x,y,w,h){
    b('k',x-1,y,w+2,h);b('k',x,y-1,w,h+2);b(c,x,y,w,h)
  }
  function grip(x,y){
    l('k',x,y,x-2,y+6,4)
    l('d',x+1,y+1,x-1,y+5,2)
  }
  if(name.startsWith('blade')){
    const i=Number(name.at(-1))||0,c=['r','v','c','f'][i],edge=['y','V','T','F'][i]
    for(const dy of i===3?[-4,3]:[0]){
      const y=13+dy
      l('k',20,y-4,30,y,5);l('d',21,y-3,31,y+1,3);l(c,22,y-3,32,y+1,1)
      if(i===1){l('k',21,y-3,26,y+5,3);l(edge,22,y-3,27,y+5,1)}
      if(i===0){shell(c,30,y+1,4,4);b('k',31,y+2,2,2)}
      for(let j=0;j<19;j++){
        const h=y-4-Math.round(j*.41)+(i===0?Math.floor(j*j*.033):0)
        const width=i===2?3:Math.min(5,19-j)
        b('k',21-j,h-1,1,width+2);b(c,21-j,h,1,width);b(edge,21-j,h+width-1,1);if(i===2||j<11)b('W',21-j,h+1)
      }
      l('k',19,y,22,y-6,3);l(edge,20,y+1,23,y-5)
    }
  }else if(name==='pulse'){
    grip(23,12)
    l('k',14,11,15,17,5);l('d',15,12,16,16,3);b('a',16,18,3,2)
    shell('m',1,9,9,2);shell('d',2,8,3,4);b('g',2,8,3)
    shell('d',7,7,20,7);shell('a',8,7,14,5)
    b('y',8,7,14);b('o',8,11,14);b('w',8,7,4)
    b('d',9,9,6,2);for(let i=0;i<3;i++)b('t',10+i*2,9,1,1)
    shell('s',16,9,7,3);b('c',16,10,6);b('t',17,10,2)
    shell('m',15,5,11,1);shell('d',19,3,6,3);b('k',20,4,4,1);b('T',22,4)
    shell('d',26,8,8,5);b('m',26,8,8);b('s',30,10,4,4)
    b('a',26,9,5,2);b('g',33,8,1,6)
  }else if(name==='burst'){
    grip(24,12);shell('d',2,7,17,4);b('g',2,7,20)
    shell('m',2,6,3,6);b('d',3,8,2,2);b('k',5,9,11)
    shell('R',8,11,11,4);b('r',8,11,11);b('o',10,12,8)
    for(let i=0;i<4;i++)b('b',10+i*2,12,1,3)
    shell('r',17,7,11,6);b('p',17,7,11);b('d',18,9,10,3)
    shell('m',19,5,6,1)
    for(let i=0;i<3;i++){b('y',19+i*3,9,2);b('R',19+i*3,10,2,2)}
    shell('s',28,9,6,5);b('m',29,9,5);b('R',30,11,4,3);b('r',33,10,1,4)
  }else if(name==='rail'){
    grip(24,12);shell('m',1,10,32,2);shell('d',1,9,4,4);b('U',1,9,4)
    shell('l',11,8,17,6);b('w',11,8,15);b('g',11,13,16);b('C',16,10,11,3)
    for(let i=0;i<4;i++)b('t',17+i*2,10,1,2)
    shell('d',18,13,4,4);shell('s',27,9,7,5);b('U',28,10,5)
    shell('d',13,4,15,3);b('g',13,4,14);shell('m',13,3,3,5);b('t',13,4,1,3)
    shell('m',25,3,3,5);b('l',26,3,2)
  }else if(name==='nova'){
    grip(10,13);grip(23,13)
    shell('m',3,7,30,7);shell('s',5,6,24,9)
    shell('o',10,6,13,9);b('a',11,6,12,2);b('b',11,13,12,2)
    b('k',11,8,11,5);for(let i=0;i<4;i++)b('y',12+i*3,9,1,3)
    shell('d',2,6,4,9);b('l',2,6,4);b('m',3,9,1,5)
    shell('d',28,5,5,11);b('g',29,5,3);b('a',30,8,1,6)
    shell('d',16,3,5,2)
  }else if(name==='dig'){
    grip(24,12)
    for(let i=0;i<6;i++){
      const a=i*2
      b('k',1+a,9-i,3,3+i*2);b(i%2?'m':'l',1+a,10-i,2,1+i*2)
    }
    shell('s',13,6,16,9);shell('a',16,5,12,9);b('y',16,5,12)
    b('o',16,12,12,2);b('d',19,8,6,3);b('w',20,9,4)
    shell('m',28,7,3,6)
    for(let i=0;i<2;i++)b('a',12+i*2,7,1,7)
  }else{
    // Isometric construction block.
    for(let i=0;i<11;i++){
      const d=Math.floor(i*.51)
      for(const j of [-1,1]){
        const x=j<0?17-i:18+i
        b('k',x,1+d,1,20-d*2);b('C',x,8-d,1,12-d)
        b(j<0?'c':'C',x,8-d,1,11)
        b(j<0?'t':'c',x,8-d,1,1);b(j<0?'C':'s',x,17-d,1,2)
        b('k',x,7-d);b('T',x,2+d,1,Math.max(1,5-2*d))
      }
    }
    p(['.........tt.........','.......ttTTtt.......','.....ttTTTTTTtt.....','...ttTTTTTTTTTTtt...','.ttTTTTTTTTTTTTTTtt.','...ttttTTTTTTtttt...','.......tttttt.......'],8,1)
    b('s',17,8,2,11);b('T',10,8,1,6);b('T',11,14,4);b('F',21,14,3)
  }
  return out()
}
function small(name){
  const {box:b,line:l,pattern:p,out}=painter()
  switch(name){
    case 'heart':p(['.rrr..rrr.','rppprrpppr','rpwprrpppr','rprrrrrrrr','rrrrrrrrrr','.rrrrrrrr.','..rrrrrr..','...rrrr...','....rr....'],3,4);break
    case 'shield':p(['....UU....','..UUTTUU..','UUTTUUUUUU','UUuuuuuuUU','UUuUuuuuUU','UUuUuuuuUU','UUuuuuuuUU','.UUuuuuUU.','..UUuuUU..','...UUUU...','....UU....'],3,3);break
    case 'bolt':p(['......www','.....www.','....www..','...www...','..www....','.wwwwwww.','wwwwwww..','...www...','..www....','.www.....','ww.......'],4,3);break
    case 'play':for(let i=0;i<10;i++){const a=Math.floor(i*.62);b('k',4+i,2+a,1,12-2*a)}break
    case 'pause':b('w',3,3,4,10);b('w',9,3,4,10);break
    case 'menu':for(let i=0;i<3;i++){b('w',2,3+4*i,12,2)}break
    case 'map':p(['.....ww.....','....w..w....','...w....w...','www......www','w..w....w..w','w...w..w...w','w....ww....w','w..........w','w....ww....w','w...w..w...w','w..w....w..w','www......www'],2,2);break
    case 'flag':b('w',3,2,2,12);b('y',5,2,7,6);b('a',9,4,5,6);b('y',7,3,4,5);break
    case 'sound':
    case 'muted':
      b('w',2,6,3,5);for(let i=0;i<4;i++)b('w',5+i,5-i,1,7+i*2)
      if(name==='sound'){
        b('w',10,6,1,5);b('w',11,7,1,3);b('w',12,4,1,2);b('w',13,5,1,2)
        b('w',14,7,1,3);b('w',13,10,1,2);b('w',12,11,1,2)
      }else{l('r',10,6,13,10,2);l('r',10,10,13,6,2)}
      break
    case 'full':
    case 'exitFull':
      for(const x of [2,9])for(const y of [2,9]){
        b('w',x,y+((y===9)===(name==='full')?3:0),5,2)
        b('w',x+((x===9)===(name==='full')?3:0),y,2,5)
      }
      break
    case 'pin':p(['...yyyy...','..yyyyyy..','.yyyyyyyy.','yyy....yyy','yyy....yyy','yyy....yyy','.yyy..yyy.','.yyyyyyyy.','..yyyyyy..','...yyyy...','....yy....'],3,2);break
    case 'beacon':
      for(let j=0;j<4;j++){
        const x=[7,13,7,1,7],y=[1,7,13,7,1]
        l('y',x[j],y[j],x[j+1],y[j+1],2)
      }
      b('w',6,6,4,4);break
    case 'wave':
    case 'skull':p(['..wwwwww..','.wwwwwwww.','wwwwwwwwww','wwwwwwwwww','wkkwwwwkkw','wkkkwwkkkw','wwwwkkwwww','.wwwkkwww.','..wwwwww..','..w.ww.w..'],3,3);break
    case 'help':p(['..wwww..','.wwwwww.','www..www','.....www','....www.','...www..','..www...','..www...','........','..www...','..www...'],4,3);break
    case 'gear':p(['.....ww.....','..ww.ww.ww..','.wwwwwwwwww.','..www..www..','.www....www.','www......www','www......www','.www....www.','..www..www..','.wwwwwwwwww.','..ww.ww.ww..','.....ww.....'],2,2);break
    case 'back':l('w',3,7,8,2,2);l('w',3,7,8,12,2);b('w',4,7,10,2);break
    case 'close':l('w',3,3,11,11,2);l('w',3,11,11,3,2);break
    case 'down':for(let j=0;j<5;j++)b('w',3+j,6+j,10-j*2,1);break
    case 'save':p(['wwwwwwwwww.','wwkkkkkkwww','wwkkkwwkwww','wwkkkkkkwww','wwwwwwwwwww','wwwwwwwwwww','wwkkkkkkkww','wwkwwwwwkww','wwkwwwwwkww','wwkkkkkkkww','wwwwwwwwwww'],3,3);break
    case 'heal':b('G',1,5,14,9);b('f',2,4,12,9);b('F',3,4,9);b('d',5,2,6,2);b('W',7,5,2,7);b('W',5,7,6,3);break
    case 'orb':
      p(['.....mmmmm..','.....gg..gg.','...gggg..gg.','...dddd.....','..oaaaao....','.oayyyaao...','oayaaaoooo..','oyyaaaorrr..','oaaaaaoorr..','oaaaaooorr..','.oooooorr...','..oorrrr....'],2,2);break
    case 'crystal':
      p(['.....t.....','....tTt....','...tTTcc...','..ttTTccc..','.tttTTcccc.','ttttTTccccc','.cttTTcccC.','..ctTTccC..','...cttcC...','....ctC....','.....C.....'],3,3);break
    case 'ammo':
      for(const x of [2,7,12]){b('a',x,5,3,7);b('y',x+1,3,1,8);b('y',x,4,3,2);b('w',x+1,4,1,4);b('y',x,13,3)}
      break
    case 'jump':l('t',3,8,7,4,2);l('t',7,4,11,8,2);l('t',3,12,7,8,2);l('t',7,8,11,12,2);break
    case 'check':l('t',2,8,6,12,2);l('t',6,12,13,4,2);break
    case 'target':for(let j=0;j<4;j++){const a=j%2?3:10,d=j>1?3:10;b('w',a,d===3?3:11,3,2);b('w',a===3?3:11,d,2,3)}b('y',7,7,2,2);break
    case 'clock':b('w',3,2,10,12);b('w',2,3,12,10);b('s',4,4,8,8);b('w',7,5,2,4);b('w',8,8,3,2);break
    case 'reset':p(['..w....www...','.ww..wwwwww..','wwwwww...www.','.wwww.....www','..www......ww','..........www','..ww......ww.','..www....www.','...wwwwwwww..','.....wwww....'],2,3);break
    case 'fire':p(['.....a....','....aya...','....aya...','.a.ayyya..','.aayyyyya.','aayyyYyyya','ayyyYYYyya','ayyyYYYyya','.ayyYYyya.','..aayyya..','....aa....'],3,3);break
    case 'edit':l('w',3,11,11,3,3);b('y',2,12,2,2);b('y',11,2,3,3);break
  }
  return out()
}
export function iconUrl(name){
  if(!cache.has(name))cache.set(name,name==='helmet'?helmet():(name.startsWith('blade')||['pulse','burst','rail','nova','dig','cube'].includes(name))?equipment(name):small(name))
  return cache.get(name)
}
export const icon=(name,cls='')=>'<img draggable="false" alt="" class="icon '+cls+'" src="'+iconUrl(name)+'">'

