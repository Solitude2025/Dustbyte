import {build} from 'esbuild'
import {readFile, writeFile, mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const read = path => readFile(path, 'utf8')
const check = process.argv.includes('--check')
const bundle=process.argv.includes('--from-cli')?
  await read(check?'check/test.js':'check/release.js'):(await build({
  entryPoints:['src/main.js'], bundle:true, write:false, minify:true, target:'es2020',
  format:'iife', legalComments:'none', define:{__CHECK__:String(check)}
})).outputFiles[0].text
const rain=(await readFile('assets/rain-thunder.mp3')).toString('base64')
if(!bundle.includes('__DUSTBYTE_RAIN_MP3__'))throw Error('Missing rain audio')
const script=bundle.replace('__DUSTBYTE_RAIN_MP3__',rain)
if(script.includes('window.dev=')!==check)throw Error('Unexpected build variant')
let css = await read('src/ui.css')
css=css.replace('url("regions.png")','url("data:image/png;base64,'+(await readFile('src/regions.png')).toString('base64')+'")')
let licenses = await read('node_modules/three/LICENSE')
licenses += '\nRain and thunder by Caesar, public domain. https://commons.wikimedia.org/wiki/File:Rain_and_thunder.ogg\n'
for (const [project,weight,alias] of [['fusion-pixel-12px-proportional-sc',400,'Pixel'],['silkscreen',700,'Digits']]) {
  const folder = 'node_modules/@fontsource/' + project
  licenses += '\n\n' + project + '\n' + await read(folder+'/LICENSE')
  const data = await readFile(folder+'/files/'+project+'-latin-'+weight+'-normal.woff2')
  css = '@font-face{font-family:'+alias+';src:url(data:font/woff2;base64,'+data.toString('base64')+') format("woff2");font-display:swap}\n'+css
}
const page = (await read('src/page.html')).replace('<!-- STYLE -->',()=>'<style>'+css+'</style>')
  .replace('<!-- GAME -->',()=>'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace('<!-- LICENSE -->',()=>'<!--\n'+licenses+'\n-->')
if(check) await mkdir('check',{recursive:true})
const output = check ? 'check/game.html' : 'index.html'
await writeFile(output, page)
console.log(output, Math.round(Buffer.byteLength(page)/1024)+' KiB')
