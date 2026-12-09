const {createWorker}=require('tesseract.js')
;(async()=>{const w=await createWorker('eng');await w.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789- '})
const t=(await w.recognize('/tmp/rrrband.png')).data.text;console.log(JSON.stringify(t))
const m=t.match(/(?<!\d)(\d{4})[-\s–]?(\d{4})[-\s–]?(\d{4})(?!\d)/);console.log(m?m[1]+m[2]+m[3]:'NO MATCH');await w.terminate()})()
