// Compare real classifier output with a downloaded, versioned fixture.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const [, , path, observed] = process.argv
assert.ok(path && /^[AB]{3}$/.test(observed), 'Usage: node check.mjs fixture.json AAB')
const {inputs,labels}=JSON.parse(readFileSync(path,'utf8'))
assert.ok(['AAB','BBA'].includes(labels.join('')))
for(const [i,key] of ['seed','rewrite','flip'].entries()){
 const ok=labels[i]===observed[i]
 console.log(ok?'ok':'FAIL', key, JSON.stringify(inputs[key]), 'expected',labels[i],'got',observed[i])
 if(!ok)process.exitCode=1
}
