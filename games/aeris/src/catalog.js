import {names,shapeOf,material,isGlass} from './blocks.js'

const groups=[
  ['すべて',()=>true],
  ['ガラス',isGlass],
  ['階段',id=>shapeOf(id)==='stairs'],
  ['ハーフ',id=>shapeOf(id)==='slab'],
  ['ドア・門',id=>['door','gate','trapdoor'].includes(shapeOf(id))],
  ['フェンス・塀',id=>['fence','wall'].includes(shapeOf(id))],
  ['木材',id=>material(id)==='wood'&&shapeOf(id)==='cube'],
  ['照明',id=>names[id].endsWith('灯')],
  ['装飾',id=>['pillar','carpet'].includes(shapeOf(id))||/タイル|瓦|モザイク/.test(names[id])]
]
const $=id=>document.getElementById(id)
const normalize=s=>s.normalize('NFKC').trim().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96))

// The palette and crafting panel only allocate icons for their current page.
export function catalog(prefix,container,ids,makeButton,refresh){
  const grid=$(container),search=$(prefix+'Search'),label=$(prefix+'Page')
  const prev=$(prefix+'Prev'),next=$(prefix+'Next'),categories=$(prefix+'Categories')
  const size=prefix==='block'?32:24
  let group=0,page=0,results=ids
  const chips=categories?groups.map(([name],i)=>{
    const button=document.createElement('button')
    button.textContent=name
    button.onclick=()=>filter(i,search.value)
    categories.append(button)
    return button
  }):[]
  function draw(){
    const pages=Math.ceil(results.length/size)
    prev.disabled=next.disabled=pages<2
    label.textContent=pages?(page+1)+' / '+pages:'0 件'
    label.setAttribute('aria-label',results.length+'件中 '+(pages?page+1:0)+'ページ目')
    grid.replaceChildren(...results.slice(page*size,(page+1)*size).map(makeButton))
    if(!pages){
      const msg=document.createElement('p')
      msg.textContent='一致するブロックがありません'
      grid.append(msg)
    }
    refresh()
  }
  function filter(index,query='',selected=0){
    if(search.value!==query)search.value=query
    group=index
    if(categories&&!index)categories.scrollLeft=0
    chips.forEach((el,i)=>{
      el.classList.toggle('active',i===group)
      el.setAttribute('aria-pressed',i===group)
    })
    const term=normalize(query).replace(/ハーフブロック/g,'ハーフ')
    results=ids.filter(id=>groups[group][1](id)&&normalize(names[id]).includes(term))
    page=Math.max(0,Math.floor(results.indexOf(selected)/size))
    draw()
  }
  const turn=delta=>{
    const pages=Math.ceil(results.length/size)
    if(pages<2)return
    const fromGrid=grid.contains(document.activeElement)
    page=(page+delta+pages)%pages
    draw()
    // Page shortcuts may have just removed the focused card.
    if(fromGrid){
      const first=grid.querySelector('button:enabled')||next
      first.focus({preventScroll:true})
      first.scrollIntoView({block:'nearest'})
    }else search.parentElement.scrollIntoView({block:'nearest'})
  }
  prev.onclick=()=>turn(-1)
  next.onclick=()=>turn(1)
  search.oninput=()=>filter(group,search.value)
  return selected=>filter(0,'',selected)
}
