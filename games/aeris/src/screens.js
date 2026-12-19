const $=s=>document.querySelector(s)

export function mark(){
  const letters='M39 96 78 13H112L142 96H110L105 80H76L69 96ZM85 57H99L94 34ZM154 13H230L226 34H180L178 45H218L215 63H175L173 75H220L216 96H139ZM241 13H300L319 27 314 53 298 65 315 96H281L268 70H258L254 96H225ZM264 33 261 50H280L287 45 289 37 284 33ZM337 13H367L352 96H321ZM384 13H467L463 34H408L405 39 409 44 448 48 458 58 454 83 439 96H361L365 75H420L425 68 422 65 383 61 372 50 376 23Z'
  return `<svg viewBox="0 0 518 159" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="logoFace" x2="0" y2="1">
        <stop stop-color="#ffffff"/><stop offset=".46" stop-color="#fff6d7"/>
        <stop offset=".48" stop-color="#ffe592"/><stop offset=".94" stop-color="#ffac28"/><stop offset="1" stop-color="#fff8b5"/>
      </linearGradient>
      <linearGradient id="logoWind"><stop stop-color="#16b7e9"/><stop offset=".62" stop-color="#abffff"/><stop offset="1" stop-color="#26d9ea"/></linearGradient>
      <path id="face" fill-rule="evenodd" d="${letters}"/>
    </defs>
    <g stroke-linejoin="round" transform="translate(0 6) rotate(-3 258 52)">
      <path fill="#092446" d="m16 94 67-20 403-25-25 44-218 35-209-4 36-15Z"/>
      <path fill="url(#logoWind)" d="m4 107 132-22 288-18 86-27-36 45-131 21-274 11 84-13Z"/>
      <path fill="#0d5d97" d="m48 105 422-30-64 20-268 20Z"/>
      <use href="#face" y="6" fill="#082245" stroke="#082245" stroke-width="13"/>
      <use href="#face" y="4" fill="#d55324" stroke="#0e2346" stroke-width="10"/>
      <use href="#face" y="4" stroke="#f46527" stroke-width="4" fill="#cd3919"/>
      <use href="#face" stroke="#fffbd6" stroke-width="3" fill="url(#logoFace)"/>
      <path fill="#a0fff4" stroke="#0d2851" stroke-width="4" d="m469 1 6 20 20 7-20 7-6 21-7-21-19-7 19-7Z"/>
      <path fill="white" d="m469 10 3 15 13 3-13 3-3 15-4-15-13-3 13-3Z"/>
      <path fill="#fff" d="m155 0 3 12 15 3-15 3-3 14-4-14-13-3 13-3Z"/>
    </g>
    <path d="M90 121 157 119H376L427 121 393 139H119Z" fill="#30dbe7"/>
    <path d="M106 124H407L378 139H126Z" fill="#fff3c5"/>
    <path d="M126 114H400L376 147H141Z" fill="#0a2144" stroke="#0a2144" stroke-linejoin="round" stroke-width="5"/>
    <path d="M140 119H385M158 145H368" stroke="#359cbb" stroke-width="2"/>
    <path d="m154 124 7 7-7 7-7-7Zm209 0 7 7-7 7-7-7Z" fill="#ffdc61"/>
    <text x="262" y="140" text-anchor="middle" font-size="22" font-weight="900" letter-spacing="4" fill="#fff5ce">琥珀の入り江</text>
  </svg>`
}

export function ask(title,details,action){
  const dialog=$('#choice')
  if(dialog.open)return Promise.resolve(false)
  $('#choiceTitle').textContent=title
  $('#choiceInfo').textContent=details
  $('#choiceNo').hidden=!action
  $('#choiceYes').textContent=action||'閉じる'
  return new Promise(resolve=>{
    dialog.returnValue=''
    dialog.onclose=()=>resolve(dialog.returnValue==='ok')
    $('#choiceNo').onclick=()=>dialog.close('cancel')
    $('#choiceYes').onclick=()=>dialog.close('ok')
    dialog.showModal()
    $(action?'#choiceNo':'#choiceYes').focus()
  })
}

// Gamepad and keyboard navigation share a spatial focus graph. It is
// recomputed only on a navigation event, so responsive and dynamic entries work.
export function moveFocus(root,direction){
  const items=[...root.querySelectorAll('button,input,summary,a[href],textarea,[tabindex="0"]')].filter(b=>!b.disabled&&b.offsetWidth&&!b.closest('[inert]'))
  if(!items.length)return
  const current=document.activeElement
  if(!items.includes(current))return (root.querySelector('.active:not([disabled])')||items[0]).focus()
  const box=current.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2
  const horizontal=direction==='ArrowLeft'||direction==='ArrowRight'
  const sign=direction==='ArrowRight'||direction==='ArrowDown'?1:-1
  // When a palette row scrolls behind the footer, follow its column first.
  const grid=current.parentElement
  if(!horizontal&&grid?.id==='palette'){
    const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const index=[...grid.children].indexOf(current)
    const next=grid.children[index+sign*columns]
    if(next){
      next.focus({preventScroll:true})
      next.scrollIntoView({block:'nearest'})
      return
    }
  }
  let choice,best=Infinity
  for(const target of items){
    const b=target.getBoundingClientRect()
    const dx=b.left+b.width/2-x,dy=b.top+b.height/2-y
    const f=(horizontal?dx:dy)*sign
    if(f<4)continue
    const cross=Math.abs(horizontal?dy:dx)
    const band=horizontal?Math.max(0,box.top-b.bottom,b.top-box.bottom):Math.max(0,box.left-b.right,b.left-box.right)
    const score=f+.54*cross+3.8*band+cross*cross*.13/Math.max(f,50)
    if(score<best){best=score;choice=target}
  }
  if(choice){
    choice.focus({preventScroll:true})
    choice.scrollIntoView({block:'nearest',inline:'nearest'})
  }
}
