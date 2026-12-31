// Original pixel volumes, sharing silhouettes with the HUD.
export const art={
  heart:['.rrr..rrr.','rppprrpppr','rpwprrpppr','rprrrrrrrr','rrrrrrrrrr','.rrrrrrrr.','..rrrrrr..','...rrrr...','....rr....'],
  shield:['....UU....','..UUTTUU..','UUTTUUUUUU','UUuuuuuuUU','UUuUuuuuUU','UUuUuuuuUU','UUuuuuuuUU','.UUuuuuUU.','..UUuuUU..','...UUUU...','....UU....'],
  shoes:['...yy.......','...yyya.....','...yaaaw....','yy.yyyaaw...','...yyyyayyy.','.y.ayyyyyyyy','...wwwwwwwww','....aaaaaaa.']
}
export const aura={heart:0xff3442,shield:0x48aaff,shoes:0xffc434}
export const boostDuration=12
export function instantModel(b,kind){
  const map=art[kind],colors={r:0xf42441,p:0xff8872,w:0xfffcea,U:0x65e1ff,T:0xefedff,u:0x226be9,y:0xffcc24,a:0xef6c13}
  const u=.086
  for(let j=0;j<map.length;j++)for(let i=0;i<map[j].length;i++){
    const c=map[j][i]
    if(c==='.')continue
    const side=i-(map[j].length-1)*.5
    const thick=kind==='shield'?2.6-Math.abs(side)*.25:kind==='heart'?2+(j>=2&&j<=5?1:0):i<3?.8:3
    b.box(side*u,(map.length-j-.5)*u,0,u,u,thick*u,colors[c],.73)
  }
}
export function instantRoll(game,source){
  const chance={walker:.16,drone:.16,heavy:.31,supply:.34,titan:1}[source]+game.difficulty*.035
  if(game.rand()>=chance)return null
  const t=game.rand()
  return t<.43?'heart':t<.77?'shield':'shoes'
}
