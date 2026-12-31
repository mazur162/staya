import {fit,withReturn} from './window.mjs'
import assert from 'node:assert/strict'
const data={out:[[480,540,'1'],[510,570,'2']],back:[[755,815,'3'],[775,845,'4'],[845,905,'5']]}
assert.equal(fit(data,480,900,155,155).stay,155)
assert.equal(fit(data,480,900,155,155).alt,null)
assert.equal(fit(data,480,900,155,175).alt[0],775)
assert.equal(fit(data,480,900,145,145).out[0],510)
assert.equal(fit(data,480,900,155,154).main,null)
assert.equal(fit(data,480,900,155,175,[{at:700,duration:60}]).main,null)
assert.equal(fit(withReturn(data,data,1),480,1440+815,1595,1595).main[1],1440+815)
console.log('OK · 7 duration and date checks')
