// Optional rematches unlocked after completing Mina's expedition. Timings
// use active simulation time so solo menus, hidden tabs and loading are free.
export const grades=['通常','残光','月蝕','極星']
export function clock(seconds){
  const n=Math.max(0,Math.round(seconds*10))
  return Math.floor(n/600)+':'+String(Math.floor(n/10)%60).padStart(2,'0')+'.'+n%10
}
export function trialOpen(kit,tier){
  return Number.isInteger(tier)&&tier>=0&&tier<grades.length&&kit.quest===5&&(tier<2||kit.records[tier-2]>0)
}
export function beginTrial(run,tier){
  if(!run.adventure||run.rift||!trialOpen(run.kit,tier))return false
  const kit=run.kit
  kit.tier=tier;kit.timer=0;kit.quest=1
  run.beacons=0;run.resonance=0;run.revive()
  return true
}
export function finishTrial(run){
  if(!run.adventure||run.rift||run.quest!==4)return false
  const {kit}=run
  kit.quest=5
  if(!kit.tier)return false
  const index=kit.tier-1
  const score=kit.timer=Math.max(.1,Math.round(kit.timer*10)/10)
  if(!kit.records[index]||score<kit.records[index]){
    kit.records[index]=score
    return true
  }
  return false
}
export function tickTrial(run,seconds){
  if(run.tier&&run.quest>0&&run.quest<5){
    run.kit.timer=Math.min(359999,run.kit.timer+seconds)
  }
}
export function multiplier(tier){
  return [1,1.7,2.45,3.35][tier]||1
}
