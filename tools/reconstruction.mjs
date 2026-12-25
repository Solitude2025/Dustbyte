// Optional, staged save for previewing the interval without a long campaign.
import {Game,loadGame} from '../src/game.js'
import {writeFile} from 'node:fs/promises'
import {STEP} from '../src/core.js'
import assert from 'node:assert/strict'
const g=new Game({mode:1,region:5})
g.p.mods=[45,37,14,14]
g.p.shards=526
g.p.shield=g.shieldMax
g.wave.number=10;g.wave.incoming=-1
g.fire()
for(let i=0;i<130;i++)g.tick(STEP)
assert.ok(g.w.changed.size>350)
assert.ok(g.wave.rebuild)
const file=g.save()
const next=loadGame(file)
for(let i=0;i<600;i++)next.tick(STEP)
assert.deepEqual(next.w.original,next.w.data)
assert.ok(next.wave.boss)
next.damageUnit(next.units[0],1e6,next.eye)
for(let i=0;i<600;i++)next.tick(STEP)
assert.equal(next.wave.number,11)
await writeFile('Dustbyte-Boss.json',file)
console.log('Verified stage 10 → boss → 11, restored factory and',next.wave.remaining,'guards')
