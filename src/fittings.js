// Sub-voxel non-blocking details; callers verify the owning tile.
export function fitting(kind,b,x,y,z,s,R){
  const dark=0x33283a,wood=0x995032,gold=0xffbe58,metal=0x374756,cream=0xffecd0
  const part=(i,j,k,a,h,d,c)=>b.box(x+i*s,y+j*s,z+k*s,a*s,h*s,d*s,c)
  switch(kind){
    case 'sled':
      for(const i of [-.44,.44]){
        part(i,.09,0,.12,.18,2.4,metal)
        part(i,.23,-1.19,.11,.28,.13,metal)
        part(i,.29,0,.16,.25,1.6,wood)
      }
      for(let j=-3;j<=3;j++)part(0,.49,.28*j,1.14,.14,.25,j%2?wood:0xcc8753)
      part(0,.81,.6,.8,.53,.57,0xb23b26);part(0,.81,.6,.1,.58,.6,cream)
      break
    case 'barrel':
      part(0,.53,0,.78,1.02,.76,wood)
      for(const j of [.14,.83])part(0,j,0,.82,.11,.81,metal)
      part(0,1.04,0,.7,.048,.7,0xca8546);break
    case 'table':
      part(0,.91,0,1.45,.14,2.4,0xc17643)
      for(const i of [-.51,.51])for(const k of [-.87,.87])part(i,.44,k,.16,.88,.16,dark)
      part(0,1.01,0,.59,.047,2.27,0xab2825)
      for(const k of [-.75,.7])part(.13,1.08,k,.38,.1,.38,cream)
      part(0,1.32,0,.2,.62,.2,0x396459);part(0,1.67,0,.095,.13,.095,gold);break
    case 'chandelier':
      part(0,-1.48,0,.16,1,.16,metal)
      for(let i=-1;i<=1;i++){
        part(i*.86,-2,0,.85,.12,.11,dark)
        if(i)for(const j of [-.28,.28]){
          part(i*.86,-2,j,.14,.12,.65,metal)
          part(i*.86,-1.8,j,.15,.4,.15,cream)
          part(i*.86,-1.53,j,.094,.17,.094,gold)
        }
      }
      break
    case 'hearth':
      part(0,.14,.16,1.67,.31,1.1,dark)
      part(0,.51,.48,1.23,.36,.53,0x5a2719)
      for(let i=-3;i<=3;i++){
        const h=.27+R()*.59
        part(.16*i,.43+h/2,.73,.16,h,.22,i%2?0xff6415:gold)
      }
      part(0,1.6,.15,1.72,.17,1.15,wood)
      for(const i of [-1,1])part(i*.74,.84,.5,.24,1.48,.49,0x8c4030)
      break
    case 'shelf':
      for(const i of [-1,1])part(i*1.1,1.25,0,.14,2.5,.55,wood)
      for(let j=0;j<4;j++){
        part(0,.1+.77*j,0,2.29,.13,.57,dark)
        if(j!==3)for(let i=-4;i<=4;i++)if(R()>.27){
          const h=.26+.33*R()
          part(i*.22,.17+.77*j+h/2,0,.19,h,.37,[0xa52c38,0x2f7f81,0xb39567,0xeeb151][Math.floor(R()*4)])
        }
      }
      break
    case 'bunk':
      for(const i of [-.6,.6])for(const j of [-1,1])part(i,.75,j,.13,1.5,.13,dark)
      for(const h of [.32,1.36]){
        part(0,h,0,1.33,.2,2.25,wood)
        part(0,h+.15,0,1.2,.14,2.17,cream)
        part(0,h+.27,-.71,.97,.13,.48,0xfff1dc)
        part(0,h+.23,.37,1.25,.17,1.44,0x3b717b)
      }
      break
    case 'counter':
      part(0,.52,0,3.4,1,.81,wood)
      part(0,1.08,0,3.67,.17,1.1,0xe5b579)
      for(const i of [-1,0,1]){
        part(i,.33,-1,.21,.66,.21,metal);part(i,.68,-1,.63,.16,.63,0x992d2a)
        part(i,1.27,0,.24,.23,.24,cream)
      }
      break
    case 'compressor':
      part(0,.26,0,3,.5,1.52,metal)
      for(let j=-2;j<=2;j++){
        part(j*.5,1,0,.39,1.37,1.14,j===-2||j===2?0xdd6f24:0x667887)
        part(j*.5,1,.63,.24,.72,.15,dark)
      }
      part(0,1.8,0,2.59,.18,.26,0xfabb3e)
      break
    case 'terminal':
      part(0,.59,0,1.86,1.18,.88,metal)
      part(0,1.79,-.23,1.92,1.28,.32,dark)
      part(0,1.8,-.04,1.7,1,.09,0x174c60)
      for(let i=-5;i<=5;i++){
        const h=.12+R()*.61
        part(i*.13,1.39+h/2,.02,.095,h,.051,i===2?gold:0x46eaf3)
      }
      part(0,1.23,.27,1,.12,.37,0x93a3bb)
      break
    case 'icicle':
      for(const i of [-.35,.1,.36]){
        const h=.26+.68*R()
        part(i,-.93,.53,.185,.22,.21,0xc5ebff)
        part(i,-1-h/2,.54,.09,h,.11,0x7ebddf)
      }
      break
    case 'track':part((R()-.5)*.5,.014,.2,.25,.024,.48,0x91a7bd);break
    case 'kiosk':
      part(0,1.21,0,1.27,2.4,.88,0xac2145);part(0,1.68,.46,1.1,1.14,.09,0x173348)
      for(let j=0;j<3;j++)for(let k=-2;k<=2;k++)part(k*.2,1.3+j*.36,.52,.13,.28,.08,[0x45fff6,0xffaa33,0xe55673][j])
      part(0,.39,.48,.79,.27,.07,dark);break
    case 'vent':
      part(.8,0,0,.7,1,1.3,0x7a8c99)
      for(let i=-3;i<=3;i++)part(1.16,i*.12,0,.07,.052,1,metal)
      break
    case 'fern':
      for(let i=0;i<5;i++){
        const a=i*1.256+R()*.5
        for(let j=0;j<4;j++)part(Math.cos(a)*j*.21,.18+.27*j-.043*j*j,Math.sin(a)*j*.21,.31,.15,.31,[0x286c58,0x428552,0x75b74d,0x8ec555][j])
      }
      break
    case 'fungus':
      for(const i of [-.2,.2]){part(i,.2,0,.12,.4,.12,cream);part(i,.42,0,.38,.16,.33,i<0?0xe24d2b:gold)}
      break
    case 'sill':part(0,.02,0,1,.18,.42,0xd0e9ff);break
    default:return false
  }
  return true
}
