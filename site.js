// ===== EDIT THIS BLOCK =====
const CONFIG={
 email:'myhopealivenetwork@gmail.com',
 hero:'',       // optional home-page photo: file path or Google Drive share link
 donateLink:'', // optional online payment page (Paystack, Flutterwave, GoFundMe...)
 formspree:'',  // optional Formspree form URL so the contact form sends without opening email
 turnstileSiteKey:'', // optional Cloudflare Turnstile site key; pair with TURNSTILE_SECRET_KEY in Supabase
 stats:[],      // real figures only, e.g. {n:'250',l:'children supported'}
 phone:'',      // optional public number, e.g. '+234 800 000 0000'
 whatsapp:'',   // optional, digits only with country code, e.g. '2348000000000'
 social:{Facebook:'',Instagram:'',X:'',LinkedIn:'',YouTube:''}, // paste full page URLs
 bank:{bank:'',name:'HopeAlive Foundation for Education and Community Development',number:''}, // the Foundation's own account; shows once number is filled
 gallery:[],    // {src:'images/x.jpg' or a Google Drive share link (Anyone with the link), cap:'Arts for healing'}
 team:[         // p = photo (file path or Drive link), b = optional short bio
  {n:'Hope Kalu',r:'Chairman, Board of Trustees',p:'',b:''},
  {n:'Lazarus Kalu',r:'Trustee',p:'',b:''},
  {n:'Uchechukwu Chikezie',r:'Trustee and Secretary',p:'',b:''}
 ]
};
// ===== SITE CODE =====
const C=CONFIG,$=s=>document.querySelector(s),B=document.body,pg=B.dataset.page;
const hopeDbReady=new Promise(resolve=>{const s=document.createElement('script');s.src='supabase-client.js';s.onload=()=>window.hopeSupabaseReady.then(resolve).catch(()=>resolve(null));s.onerror=()=>resolve(null);document.head.appendChild(s)});
const set=(s,h)=>{const e=$(s);if(e)e.innerHTML=h};
const IMG=u=>{const m=/drive\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]+)/.exec(u||'');return m?`https://lh3.googleusercontent.com/d/${m[1]}=w1400`:u};
const COL=['--sun','--coral','--leaf','--plum','--sky'];
const NAV=[['index','Home'],['about','About'],['programmes','Programmes'],['team','Trustees'],['gallery','Gallery'],['blog','Blog'],['contact','Contact']];
const PIL=[
['--coral','Child protection','Ensuring the safety, health and protection of children in homes, schools and communities.'],
['--sun','Educational opportunity','Creating educational opportunities for vulnerable children by mobilising resources.'],
['--plum','Healing through the arts','Using sports, music, dance and drama to support the rehabilitation of traumatised children.'],
['--leaf','Sustainable development','Promoting community-led development that makes use of sustainable technologies.'],
['--sky','Holistic transformation','Offering education, empowerment and exposure to innovation for youth and disadvantaged communities.']];
document.head.insertAdjacentHTML('beforeend','<meta name="theme-color" content="#86cbea"><link rel="icon" href="hopealive-logo.jpg" type="image/jpeg">');
B.insertAdjacentHTML('afterbegin',`<svg width="0" height="0" style="position:absolute" aria-hidden="true">${['<path d="M0 100V0a100 100 0 0 1 100 100z"/>','<circle cx="50" cy="50" r="50"/>','<path d="M0 100V50a50 50 0 0 1 100 0v50z"/>','<path d="M0 100C0 45 45 0 100 0c0 55-45 100-100 100z"/>','<path d="M50 0c5 35 15 45 50 50-35 5-45 15-50 50-5-35-15-45-50-50 35-5 45-15 50-50z"/>'].map((s,i)=>`<symbol id="s${i+1}" viewBox="0 0 100 100" fill="currentColor">${s}</symbol>`).join('')}</svg><a class="skip" href="#main">Skip to content</a><header><div class="wrap"><nav aria-label="Main"><a class="logo" href="index.html" aria-label="HopeAlive Foundation"><svg viewBox="-34 -26 562 402" aria-hidden="true"><path fill="#3c2c1c" d="M-34-26h562v402H-34z"/><path fill="#d89427" d="M175 62 245 5v267h-13V37l-43 35v95l-14-7zM129 181l46-23v119l-46 8zM0 333Q245 209 495 333 245 269 0 333z"/><path fill="#ffcf63" d="M245 5l70 45v227l-70-6zM175 158l34 29v87l-34 3zM323 133l39 47v103l-39-7z"/></svg><span>HopeAlive Foundation</span></a><button id="bg" aria-expanded="false" aria-controls="menu">Menu</button><ul id="menu">${NAV.map(([f,t])=>`<li><a href="${f}.html"${f==pg||(f=='blog'&&pg=='post')?' aria-current="page"':''}>${t}</a></li>`).join('')}<li><a class="btn" href="get-involved.html">Donate</a></li></ul><button class="daynight" type="button" role="switch" aria-checked="false" aria-label="Dark mode"><span><i></i></span></button></nav></div></header>`);
B.insertAdjacentHTML('beforeend',`<footer><div class="wrap"><a href="index.html"><img src="hopealive-logo.jpg" alt="HopeAlive Foundation" width="504" height="559" loading="lazy"></a><div><p><b>HopeAlive Foundation for Education and Community Development</b></p><p>Incorporated Trustees, CAC IT No. 8700520</p><p>Tax ID (TIN): 33447613-0001</p><p>No 8, Umuozuo Street, Aba, Abia State, Nigeria</p><p class="fl">${NAV.concat([['get-involved','Get involved'],['privacy','Privacy notice']]).map(([f,t])=>`<a href="${f}.html">${t}</a>`).join('')}</p><p>&copy; ${new Date().getFullYear()} HopeAlive Foundation. Not-for-profit and non-political.</p></div></div></footer><div id="lb" class="gallery-viewer" role="dialog" aria-modal="true" aria-label="Gallery viewer" aria-hidden="true"><div class="viewer-shell"><button class="x viewer-close" type="button" aria-label="Close slideshow">&times;</button><div class="viewer-stage"><button class="pv viewer-arrow" type="button" aria-label="Previous item">&lsaquo;</button><div class="viewer-media"><img class="lb-image" alt=""><video class="lb-video" controls playsinline preload="metadata" hidden></video></div><button class="nx viewer-arrow" type="button" aria-label="Next item">&rsaquo;</button></div><div class="viewer-footer"><div class="viewer-caption"><p id="lc"></p><span id="lb-count"></span></div></div></div></div>`);
const bg=$('#bg'),menu=$('#menu'),lb=$('#lb');

// Keep the mobile navigation usable with touch, keyboard and pointer input.
bg.addEventListener('click',()=>{
 const open=bg.getAttribute('aria-expanded')!=='true';
 bg.setAttribute('aria-expanded',String(open));
 menu.classList.toggle('open',open);
});
// After a choice the menu stays until the next page is there. A visitor who comes back finds it closed.
addEventListener('pagehide',()=>{menu.classList.remove('open');bg.setAttribute('aria-expanded','false')});
document.addEventListener('click',e=>{
 if(bg.getAttribute('aria-expanded')==='true'&&!e.target.closest('nav')){
  menu.classList.remove('open');bg.setAttribute('aria-expanded','false');
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&bg.getAttribute('aria-expanded')==='true'){
  menu.classList.remove('open');bg.setAttribute('aria-expanded','false');bg.focus();
 }
});
const desktopNav=window.matchMedia('(min-width: 961px)');
const syncNavViewport=()=>{if(desktopNav.matches){menu.classList.remove('open');bg.setAttribute('aria-expanded','false')}};
if(desktopNav.addEventListener)desktopNav.addEventListener('change',syncNavViewport);else desktopNav.addListener(syncNavViewport);

let gi=0,galleryItems=C.gallery.slice(),lastGalleryFocus=null,galleryScrollBefore='';
const show=i=>{
 const n=galleryItems.length;if(!n)return;
 const opening=!lb.classList.contains('on');
 if(opening){lastGalleryFocus=document.activeElement;galleryScrollBefore=B.style.overflow;B.style.overflow='hidden'}
 gi=(i+n)%n;
 const item=galleryItems[gi],image=lb.querySelector('.lb-image'),video=lb.querySelector('.lb-video');
 if(item.type==='video'){
  image.hidden=true;image.removeAttribute('src');
  video.hidden=false;video.src=item.src;video.load();
 }else{
  video.pause();video.removeAttribute('src');video.load();video.hidden=true;
  image.hidden=false;image.src=IMG(item.src);image.alt=item.alt||item.cap||'HopeAlive programme photo';
 }
 $('#lc').textContent=[item.cap||item.category||'HopeAlive programme',item.description||''].filter(Boolean).join(' — ');
 $('#lb-count').textContent=(gi+1)+' / '+n;
 lb.classList.add('on');lb.setAttribute('aria-hidden','false');
 if(opening)lb.querySelector('.viewer-close').focus(); // later photos leave it on the arrow, so Enter can be pressed again
};
const closeGalleryViewer=()=>{
 const video=lb.querySelector('.lb-video');video.pause();video.removeAttribute('src');video.load();video.hidden=true;
 lb.classList.remove('on');lb.setAttribute('aria-hidden','true');B.style.overflow=galleryScrollBefore;
 if(lastGalleryFocus&&typeof lastGalleryFocus.focus==='function')lastGalleryFocus.focus();
};
// The photo grows from its place on the page, in browsers that can do that.
const openFrom=opener=>{
 const go=()=>show(Number(opener.dataset.galleryOpen)),photo=opener.querySelector('img');
 if(!document.startViewTransition||!photo||matchMedia('(prefers-reduced-motion: reduce)').matches){go();return}
 photo.style.viewTransitionName='photo';
 document.startViewTransition(()=>{photo.style.viewTransitionName='';go();return Promise.race([lb.querySelector('.lb-image').decode().catch(()=>{}),new Promise(done=>setTimeout(done,250))])});
};
document.onclick=e=>{
 const t=e.target;
 const opener=t.closest&&t.closest('[data-gallery-open]');
 if(opener){openFrom(opener);return}
 if(t.closest&&t.closest('.pv')){show(gi-1);return}
 if(t.closest&&t.closest('.nx')){show(gi+1);return}
 if(t.matches&&t.matches('.cp')){navigator.clipboard.writeText(t.dataset.c);t.textContent='Copied';return}
 if(t===lb||t.matches&&t.matches('.x'))closeGalleryViewer();
};
document.onkeydown=e=>{
 if(!lb.classList.contains('on'))return;
 if(e.key==='Escape'){closeGalleryViewer();return}
 if(e.key==='ArrowLeft'){e.preventDefault();show(gi-1);return}
 if(e.key==='ArrowRight'){e.preventDefault();show(gi+1);return}
 if(e.key==='Tab'){
  // The page behind the viewer cannot be seen, so the keyboard goes round inside it.
  const stops=[...lb.querySelectorAll('button,video')].filter(stop=>!stop.hidden),first=stops[0],last=stops[stops.length-1],here=document.activeElement;
  if(!lb.contains(here)||here===(e.shiftKey?first:last)){e.preventDefault();(e.shiftKey?last:first).focus()}
 }
};
let tx=0;lb.ontouchstart=e=>{tx=e.touches[0].clientX};lb.ontouchend=e=>{const d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>50)show(gi+(d<0?1:-1))};
// ===== CONTACT FORM =====
// Set up straight away: a visitor who presses Send early waits for the saved settings instead of losing the message to a page reload.
const fm=$('#form');
let contactReady=()=>{};
const contactDb=new Promise(resolve=>{contactReady=resolve});
const human={token:'',widget:null,waiting:[]};
const setHumanToken=token=>{human.token=token;if(token)human.waiting.splice(0).forEach(done=>done())};
const startHumanCheck=()=>{
 if(!fm||!C.turnstileSiteKey)return;
 const box=document.createElement('div');box.id='turnstile-widget';fm.querySelector('button[type="submit"]').before(box);
 const ts=document.createElement('script');ts.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';ts.async=true;
 ts.onload=()=>{if(window.turnstile)human.widget=window.turnstile.render(box,{sitekey:C.turnstileSiteKey,callback:setHumanToken,'expired-callback':()=>setHumanToken(''),'error-callback':()=>setHumanToken('')})};
 document.head.appendChild(ts);
};
// Each check can be used once, so a new one is needed after every attempt, not only after a success.
const renewHumanCheck=()=>{human.token='';if(window.turnstile&&human.widget!==null)window.turnstile.reset(human.widget)};
const waitForHumanCheck=ms=>human.token?null:Promise.race([new Promise(done=>human.waiting.push(done)),new Promise(done=>setTimeout(done,ms))]);
const orEmailUs=text=>text+' You can also email us at '+C.email+'.';
// The server explains why it refused a message; the library hides that behind a technical error.
const contactProblem=async error=>{
 try{const body=await error.context.json();if(typeof body.error==='string'&&body.error)return orEmailUs(body.error)}catch(_){}
 return orEmailUs('Sorry, your message could not be sent.');
};
const sendContactMessage=async f=>{
 const db=await contactDb;
 if(db){
  if(C.turnstileSiteKey){
   await waitForHumanCheck(8000);
   if(!human.token)return {text:orEmailUs(human.widget===null?'The “are you human” check could not load. Please refresh the page and try again.':'Please complete the “are you human” check above the button, then press Send message again.')};
  }
  const text=name=>String(f.get(name)||'').trim();
  const {data,error}=await db.functions.invoke('contact-submit',{body:{sender_name:text('name'),sender_email:text('email'),message:text('msg'),website:String(f.get('website')||''),turnstile_token:human.token}});
  renewHumanCheck();
  if(error){console.error('Contact message was not accepted.',error);return {text:await contactProblem(error)}}
  if(data&&data.error)return {text:orEmailUs(data.error)};
  return {sent:true};
 }
 if(C.formspree){
  const r=await fetch(C.formspree,{method:'POST',body:f,headers:{Accept:'application/json'}});
  if(r.ok)return {sent:true};
 }
 return {text:orEmailUs('Sorry, your message could not be sent.')};
};
if(fm){
 const button=fm.querySelector('button[type="submit"]'),status=$('#fs');
 fm.onsubmit=async e=>{
  e.preventDefault();
  if(button.disabled)return;
  const f=new FormData(fm);
  button.disabled=true;status.textContent='Sending…';
  let result;
  const tooSlow=new Promise(done=>setTimeout(()=>done({text:orEmailUs('This is taking too long, so your message may not have been sent. Please check your connection and try again.')}),45000));
  try{result=await Promise.race([sendContactMessage(f),tooSlow])}catch(error){console.error('Contact message could not be sent.',error);result={text:orEmailUs('Sorry, your message could not be sent.')}}
  if(result.sent)fm.reset();
  status.textContent=result.sent?'Thank you. Your message has been sent.':result.text;
  button.disabled=false;
 };
 button.disabled=false; // contact.html keeps it off until this point
}
(async()=>{
const J=async f=>{try{const r=await fetch(f+'?v='+Date.now());return r.ok?await r.json():null}catch(_){return null}};
const db=await hopeDbReady;let st=null,po=null;
let mediaRows=[],settingsLoaded=false,postsLoaded=false;
// The three questions go out together. A failed one is tried once more, then the saved copy is shown, so visitors never stare at empty sections while the database is down.
const ask=async question=>{
 const started=Date.now(),failed={data:null,error:true},once=()=>Promise.race([Promise.resolve(question()).catch(()=>failed),new Promise(done=>setTimeout(()=>done(failed),12000))]);
 const first=await once();
 if(!first.error||Date.now()-started>2000)return first;
 await new Promise(done=>setTimeout(done,600));
 return once();
};
if(db){
 const [sr,pr,mr]=await Promise.all([
  ask(()=>db.from('site_settings').select('settings').eq('id',1).retry(false).maybeSingle()),
  ask(()=>db.from('posts').select('*').eq('is_draft',false).order('published_at',{ascending:false}).retry(false)),
  ask(()=>db.from('media_assets').select('display_name,caption,alt_text,category,media_type,public_url').eq('is_published',true).order('created_at',{ascending:false}).retry(false))
 ]);
 if(!sr.error){settingsLoaded=true;st=sr.data&&sr.data.settings&&typeof sr.data.settings==='object'?sr.data.settings:{}}
 if(!pr.error){postsLoaded=true;po=(pr.data||[]).map(p=>({slug:p.slug,title:p.title,date:p.published_at||'',cat:p.category,tags:p.tags||[],author:p.author,excerpt:p.excerpt,img:p.featured_image,body:p.body_html,media:p.media||[],draft:p.is_draft}))}
 if(!mr.error)mediaRows=mr.data||[];
}
if(!settingsLoaded)st=await J('data/settings.json');if(!postsLoaded)po=await J('data/posts.json');if(st)Object.assign(C,st);if(!C.hero)C.hero='hopealive-home-team.jpg';startHumanCheck();contactReady(db);
// A file name such as "IMG_2034.jpg" is not a caption, and it can contain a child's name.
const caption=text=>/\.(jpe?g|png|webp|gif|mp4|webm|mov)$/i.test(String(text||'').trim())?'':String(text||'').trim();
const applySiteContent=()=>{const content=C.content&&typeof C.content==='object'?C.content:{};document.querySelectorAll('[data-site-content]').forEach(node=>{const value=content[node.dataset.siteContent];if(typeof value==='string'&&value.trim())node.textContent=value.trim();});};applySiteContent();galleryItems=[...C.gallery.map(x=>({...x,type:x.type||'image',category:x.category||'General'})),...mediaRows.map(m=>({src:m.public_url,cap:caption(m.display_name)||m.category,description:m.caption||'',alt:m.alt_text||m.caption||caption(m.display_name)||m.category,category:m.category,type:m.media_type}))];
// Behind each programme's door: a photo from the gallery that fits it, or its symbol when there is none.
const BEHIND=[['Child protection','Events & activities'],['Education'],['Healing through the arts'],['Community','Events & activities'],['Youth empowerment']];
const behind=i=>{
 const found=BEHIND[i].map(name=>galleryItems.filter(x=>x.type!=='video'&&x.src&&x.category===name)).find(list=>list.length)||[];
 return found.length?`<img src="${escMedia(IMG(found[(i*3)%found.length].src))}" alt="" loading="lazy">`:`<span class="empty"><svg aria-hidden="true"><use href="#s${i+1}"/></svg></span>`;
};


const escMedia=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
set('#tiles',PIL.map(([c,t,d],i)=>`<div class="door" style="--c:var(${c})"><div class="room" id="room${i}" inert>${behind(i)}<div><b>${t}</b>${d}</div></div><h3><button type="button" class="leaf" aria-expanded="false" aria-controls="room${i}"><svg aria-hidden="true"><use href="#s${i+1}"/></svg>${t}</button></h3><i class="step"></i></div>`).join(''));
set('#pill',PIL.map(([c,t,d],i)=>`<li style="--c:var(${c})"><div class="door" aria-hidden="true"><div class="room">${behind(i)}</div><h3><span class="leaf"><svg><use href="#s${i+1}"/></svg></span></h3><i class="step"></i></div><div><h2>${t}</h2><p>${d}</p></div></li>`).join(''));
const initials=name=>`<span class="initials">${escMedia(name.split(' ').map(word=>word[0]).join(''))}</span>`,walls='<i></i><i></i><i></i><i></i>'; // a photo hangs behind its window frame, the walls are the depth of the window
set('#crew',C.team.map((t,i)=>`<div class="person${t.b?' full':''}"><div class="av deep" style="--c:var(${COL[i%5]})">${t.p?`<img src="${escMedia(IMG(t.p))}" alt="${escMedia(t.n)}">`:initials(t.n)}${walls}</div><div><h3>${escMedia(t.n)}</h3><p><b>${escMedia(t.r)}</b></p>${t.b?`<p class="bio">${escMedia(t.b)}</p>`:''}</div></div>`).join(''));
// A photo that cannot be shown gives way to the person's initials, never to a broken picture.
document.querySelectorAll('#crew .av img').forEach(img=>{img.onerror=()=>{img.outerHTML=initials(img.alt)}});
const GALLERY_PAGE_SIZE=12;let galleryFilter='All',galleryPage=0;
const galleryPageNumbers=(current,total)=>{
 if(total<=7)return Array.from({length:total},(_,index)=>index+1);
 const pages=[1],start=Math.max(2,current-1),end=Math.min(total-1,current+1);
 if(start>2)pages.push('…');for(let page=start;page<=end;page++)pages.push(page);
 if(end<total-1)pages.push('…');pages.push(total);return pages;
};
const initGalleryShowcase=()=>{
 const root=$('#gallery-slideshow');
 if(!root)return;
 const image=$('#gallery-slide-image'),heading=$('#gallery-slide-caption');
 const description=$('#gallery-slide-description'),counter=$('#gallery-slide-count');
 const photos=galleryItems.filter(item=>item.type!=='video'&&item.src);
 if(!photos.length){root.hidden=true;return}
 root.hidden=false;
 let order=[],cursor=0,previous=-1;
 const shuffleOrder=()=>{
  order=photos.map((_,index)=>index);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  if(order.length>1&&order[0]===previous)[order[0],order[1]]=[order[1],order[0]];
  cursor=0;
 };
 let loading=false;
 const rotateGalleryShowcase=async()=>{
  if(loading)return;
  if(cursor>=order.length)shuffleOrder();
  previous=order[cursor++];
  const item=photos[previous],next=new Image();
  loading=true;next.src=IMG(item.src);
  try{await next.decode()}catch{/* the text then stands alone */}
  loading=false;
  // A tall photo is shown whole, in front of a soft copy of itself. In this wide frame its people would lose their heads.
  const tall=next.naturalHeight>next.naturalWidth*.9;
  root.classList.toggle('tall',tall);
  root.style.setProperty('--photo',tall?`url("${next.src}")`:'none');
  image.src=next.src;
  image.alt=item.alt||item.cap||item.category||'HopeAlive programme photo';
  heading.textContent=item.cap||item.category||'HopeAlive programme';
  description.textContent=item.description||'';
  description.hidden=!item.description;
  counter.textContent=cursor+' / '+photos.length;
  image.classList.remove('is-changing');
  void image.offsetWidth;
  image.classList.add('is-changing');
 };
 shuffleOrder();
 rotateGalleryShowcase();
 const prefersReducedMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(photos.length>1&&!prefersReducedMotion){
  window.setInterval(()=>{
   if(!document.hidden&&!root.matches(':hover')&&!root.contains(document.activeElement))rotateGalleryShowcase();
  },6500);
 }
};
const renderGallery=(filter=galleryFilter)=>{
 if(filter!==galleryFilter){galleryFilter=filter;galleryPage=0}
 const all=galleryItems.map((x,i)=>({x,i}));
 const categories=['All',...new Set(galleryItems.map(x=>x.category||'General'))];
 const items=all.filter(v=>galleryFilter==='All'||(v.x.category||'General')===galleryFilter);
 const totalPages=Math.max(1,Math.ceil(items.length/GALLERY_PAGE_SIZE));
 galleryPage=Math.min(galleryPage,totalPages-1);
 const visible=items.slice(galleryPage*GALLERY_PAGE_SIZE,(galleryPage+1)*GALLERY_PAGE_SIZE);
 const bar=$('#gallery-filters');
 if(bar){
  bar.innerHTML=categories.map(c=>'<button type="button" data-gallery-filter="'+escMedia(c)+'" aria-pressed="'+(c===galleryFilter)+'">'+escMedia(c)+'</button>').join('');
  bar.querySelectorAll('[data-gallery-filter]').forEach(button=>button.onclick=()=>renderGallery(button.dataset.galleryFilter));
 }
 const card=v=>{
  const x=v.x,i=v.i,cap=x.cap||x.category||'HopeAlive programme';
  const media=x.type==='video'
   ? '<video muted playsinline preload="metadata" src="'+escMedia(x.src)+'"></video>'
   : '<img src="'+escMedia(IMG(x.src))+'" alt="'+escMedia(x.alt||cap)+'" loading="lazy" decoding="async">';
  return '<figure class="'+(x.type==='video'?'gal-video':'gal-image')+'"><button type="button" class="gal-open" data-gallery-open="'+i+'" aria-label="'+(x.type==='video'?'Watch video: ':'View photo: ')+escMedia(cap)+'">'+media+'</button>'+(cap?'<figcaption>'+escMedia(cap)+(x.description?'<br><span>'+escMedia(x.description)+'</span>':'')+'</figcaption>':'')+'</figure>';
 };
 set('#gal',visible.length?visible.map(card).join(''):'<div class="gallery-empty"><b>No moments to show here yet.</b><span>Choose another category or check back soon.</span></div>');
 const summary=$('#gallery-summary');
 if(summary)summary.textContent=items.length?'Showing '+(galleryPage*GALLERY_PAGE_SIZE+1)+'–'+Math.min(items.length,(galleryPage+1)*GALLERY_PAGE_SIZE)+' of '+items.length+' photos and videos':'No photos or videos in this category';
 const pager=$('#gallery-pagination');
 if(pager){
  pager.hidden=items.length<=GALLERY_PAGE_SIZE;
  pager.innerHTML=pager.hidden?'':'<button type="button" class="gallery-page-btn" data-gallery-prev '+(galleryPage===0?'disabled':'')+'>Previous</button>'+
   galleryPageNumbers(galleryPage+1,totalPages).map(page=>page==='…'?'<span class="gallery-page-gap">…</span>':'<button type="button" class="gallery-page-btn" data-gallery-page="'+page+'" '+(page===galleryPage+1?'aria-current="page"':'')+'>'+page+'</button>').join('')+
   '<button type="button" class="gallery-page-btn" data-gallery-next '+(galleryPage+1>=totalPages?'disabled':'')+'>Next</button>';
  pager.querySelectorAll('[data-gallery-page]').forEach(button=>button.onclick=()=>{galleryPage=Number(button.dataset.galleryPage)-1;renderGallery();$('#gal').scrollIntoView({behavior:'smooth',block:'start'})});
  const previous=pager.querySelector('[data-gallery-prev]'),next=pager.querySelector('[data-gallery-next]');
  if(previous)previous.onclick=()=>{if(galleryPage>0){galleryPage--;renderGallery();$('#gal').scrollIntoView({behavior:'smooth',block:'start'})}};
  if(next)next.onclick=()=>{if(galleryPage+1<totalPages){galleryPage++;renderGallery();$('#gal').scrollIntoView({behavior:'smooth',block:'start'})}};
 }
};
renderGallery('All');
initGalleryShowcase();
const K=C.bank;
set('#bank',(C.donateLink?`<p><a class="btn" href="${C.donateLink}" target="_blank" rel="noopener">Donate online</a></p>`:'')+(K.number?`<dl><dt>Bank</dt><dd>${K.bank}</dd><dt>Account name</dt><dd>${K.name}</dd><dt>Account number</dt><dd><b>${K.number}</b><button class="cp" data-c="${K.number}">Copy</button></dd></dl>`:C.donateLink?'':'<p>Email us and we’ll share our official account details.</p>'));
const hd=$('.dice');
if(hd&&C.hero)hd.outerHTML=`<div class="deep"><img src="${escMedia(IMG(C.hero))}" alt="HopeAlive Foundation programme">${walls}</div>`;
set('#stats',C.stats.map((s,i)=>{const n=escMedia(String(s.n).trim()),l=escMedia(String(s.l).trim());return `<li><button type="button" data-stat="${i}" aria-pressed="false" aria-label="${n} ${l}"><b>${n}</b>${l}</button></li>`}).join(''));
set('#strip',galleryItems.map((x,i)=>({x,i})).filter(v=>v.x.type!=='video').slice(0,10).map(v=>'<button type="button" class="strip-open" data-gallery-open="'+v.i+'" aria-label="View photo: '+escMedia(v.x.cap||'HopeAlive programme photo')+'"><img src="'+escMedia(IMG(v.x.src))+'" alt="" loading="lazy"></button>').join(''));
[['#impact',C.stats],['#moments',galleryItems]].forEach(([q,a])=>{const e=$(q);if(e)e.hidden=!a.length});
const ICON=Object.fromEntries(Object.entries({
 Email:'<path d="M3 6h18v12H3z"/><path d="m3 7 9 7 9-7"/>',Address:'<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/>',
 Phone:'<path d="M6 3h3.5l1.7 4.6-2.3 1.7a12 12 0 0 0 5.8 5.8l1.7-2.3L21 14.5V18a3 3 0 0 1-3.3 3A16 16 0 0 1 3 6.3 3 3 0 0 1 6 3z"/>',WhatsApp:'<path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.2A8.5 8.5 0 1 0 12 3.5z"/><path d="M8.5 10.5h7M8.5 13.8h4.5"/>',
 'Follow us':'<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="5.8" r="2.6"/><circle cx="17.5" cy="18.2" r="2.6"/><path d="m8.3 10.8 6.9-3.8M8.3 13.2l6.9 3.8"/>'
}).map(([name,lines])=>[name,`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${lines}</svg>`]));
const WA=String(C.whatsapp||'').replace(/\D/g,''); // WhatsApp wants the number in digits only, without "+" or spaces
if(WA)B.insertAdjacentHTML('beforeend',`<a class="wa" href="https://wa.me/${WA}" target="_blank" rel="noopener">${ICON.WhatsApp}<b><span>Chat on </span>WhatsApp</b></a>`);
document.querySelectorAll('[data-m]').forEach(a=>a.href=`mailto:${C.email}?subject=${encodeURIComponent(a.dataset.m)}`);
document.querySelectorAll('[data-email]').forEach(a=>{a.href='mailto:'+C.email;a.textContent=C.email});
const L=[['Email',`<a href="mailto:${C.email}">${C.email.replace('@','@<wbr>')}</a>`],['Address','No 8, Umuozuo Street, Aba, Abia State, Nigeria']];
if(C.phone)L.push(['Phone',`<a href="tel:${C.phone.replace(/\s/g,'')}">${C.phone}</a>`]);
if(WA)L.push(['WhatsApp',`<a href="https://wa.me/${WA}">Message us</a>`]);
const S=Object.entries(C.social).filter(([,u])=>u);
if(S.length)L.push(['Follow us',S.map(([k,u])=>`<a href="${u}" target="_blank" rel="noopener">${k}</a>`).join(', ')]);
set('#details',L.map(([k,v])=>`<p>${ICON[k]}<b>${k}</b><br>${v}</p>`).join(''));
document.dispatchEvent(new CustomEvent('hopealive:ready',{detail:{stats:C.stats}})); // template.js adds depth and movement
// ===== BLOG =====
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ALL=(po||[]).filter(p=>!p.draft).sort((a,b)=>b.date.localeCompare(a.date));
const cat=p=>p.cat||p.tag||'General',qs=new URLSearchParams(location.search);
const fmt=d=>new Date(d+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
const mon=m=>new Date(m+'-01T00:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
const rt=p=>Math.max(1,Math.round(String(p.body||'').replace(/<[^>]+>/g,' ').split(/\s+/).length/200))+' min read';
const postImage=p=>p.img||(p.media||[]).find(m=>m.type==='image')?.url||'';
const postMediaHtml=p=>(p.media||[]).map(m=>m.type==='video'?'<figure><video controls playsinline preload="metadata" src="'+esc(m.url)+'"></video><figcaption>'+esc(caption(m.caption))+'</figcaption></figure>':'<figure><img loading="lazy" src="'+esc(IMG(m.url))+'" alt="'+esc(caption(m.caption)||p.title)+'"><figcaption>'+esc(caption(m.caption))+'</figcaption></figure>').join('');
const lk=(k,v)=>`blog.html?${k}=${encodeURIComponent(v)}`,pu=p=>`post.html?p=${encodeURIComponent(p.slug)}`;
const thumb=(p,i)=>postImage(p)?`<img src="${IMG(postImage(p))}" alt="" loading="lazy">`:`<svg aria-hidden="true"><use href="#s${i%5+1}"/></svg>`;
const row=(p,i)=>`<a class="row" href="${pu(p)}"><div class="th" style="--c:var(${COL[i%5]})">${thumb(p,i)}</div><div><div class="meta"><span>${fmt(p.date)}</span><span class="tag">${esc(cat(p))}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p></div></a>`;
const card=(p,i)=>`<article class="post"><a class="pimg" href="${pu(p)}" tabindex="-1" aria-hidden="true" style="--c:var(${COL[i%5]})">${thumb(p,i)}</a><div class="meta"><a class="tag" href="${lk('cat',cat(p))}">${esc(cat(p))}</a><span>${fmt(p.date)}</span><span>${rt(p)}</span></div><h2><a href="${pu(p)}">${esc(p.title)}</a></h2><p>${esc(p.excerpt)}</p><a class="more" href="${pu(p)}">Continue reading</a></article>`;
const cnt=f=>{const m={};ALL.forEach(p=>f(p).forEach(k=>m[k]=(m[k]||0)+1));return Object.entries(m)};
set('#latest',ALL.slice(0,3).map(row).join(''));
if($('#news'))$('#news').hidden=!ALL.length; // no empty news section before the first post
set('#side',`<form class="srch" action="blog.html"><input name="q" type="search" placeholder="Search the blog" aria-label="Search the blog"><button class="btn">Search</button></form><div class="wd"><h3>About</h3><p>HopeAlive Foundation protects children, opens doors to education and helps communities thrive.</p></div>${ALL.length?`<div class="wd"><h3>Recent posts</h3><ul>${ALL.slice(0,5).map(p=>`<li><a href="${pu(p)}">${esc(p.title)}</a></li>`).join('')}</ul></div><div class="wd"><h3>Categories</h3><ul>${cnt(p=>[cat(p)]).map(([k,n])=>`<li><a href="${lk('cat',k)}">${esc(k)}</a> (${n})</li>`).join('')}</ul></div><div class="wd"><h3>Tags</h3><p class="cloud">${cnt(p=>p.tags||[]).map(([k])=>`<a class="tag" href="${lk('tag',k)}">${esc(k)}</a>`).join('')}</p></div><div class="wd"><h3>Archives</h3><ul>${cnt(p=>[p.date.slice(0,7)]).sort().reverse().map(([k,n])=>`<li><a href="${lk('m',k)}">${mon(k)}</a> (${n})</li>`).join('')}</ul></div>`:''}`);
const bl=$('#posts');
if(bl){const c=qs.get('cat'),t=qs.get('tag'),m=qs.get('m'),q=(qs.get('q')||'').toLowerCase(),N=6,n=Math.max(1,+qs.get('page')||1);
 const L=ALL.filter(p=>(!c||cat(p)==c)&&(!t||(p.tags||[]).includes(t))&&(!m||p.date.startsWith(m))&&(!q||(p.title+p.excerpt+p.body).toLowerCase().includes(q)));
 const tp=Math.max(1,Math.ceil(L.length/N)),pl=k=>{const u=new URLSearchParams(location.search);u.set('page',k);return 'blog.html?'+u};
 const h=c?'Category: '+c:t?'Tag: '+t:m?'Archive: '+mon(m):q?'Search results for “'+qs.get('q')+'”':'';
 bl.innerHTML=(h?`<h2 class="ft">${esc(h)} <a href="blog.html">Clear</a></h2>`:'')+(L.slice((n-1)*N,n*N).map(card).join('')||(ALL.length?'<p>No posts found.</p>':'<h2>No posts yet</h2><p class="lead">Our first stories will appear here. Until then, the <a href="gallery.html">gallery</a> shows what we do.</p>'))+(tp>1?`<nav class="pager" aria-label="Pages">${n>1?`<a href="${esc(pl(n-1))}">Newer posts</a>`:'<span></span>'}<span>Page ${n} of ${tp}</span>${n<tp?`<a href="${esc(pl(n+1))}">Older posts</a>`:'<span></span>'}</nav>`:'')}
const pe=$('#post');let purifier=null;
if(pe){purifier=await new Promise(resolve=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/dompurify@3.3.1/dist/purify.min.js';script.onload=()=>resolve(window.DOMPurify||null);script.onerror=()=>resolve(null);document.head.appendChild(script)})}
const cleanPostHtml=html=>purifier?purifier.sanitize(String(html||'')):String(html||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(pe){const i=ALL.findIndex(x=>x.slug==qs.get('p')),p=ALL[i];
 if(!p)pe.innerHTML='<h1>Post not found</h1><p style="margin-top:18px">It may have moved. <a href="blog.html"><b>Browse all posts</b></a></p>';
 else{document.title=p.title+' | HopeAlive Foundation';$('meta[name=description]').content=p.excerpt;
  const u=encodeURIComponent(location.href),t=encodeURIComponent(p.title),au=esc(p.author||'HopeAlive Foundation'),o=ALL[i+1],nw=ALL[i-1],more=ALL.filter(x=>x!==p).sort((a,b)=>(cat(b)==cat(p))-(cat(a)==cat(p))).slice(0,3);
  pe.innerHTML=`<nav class="crumbs"><a href="index.html">Home</a> / <a href="blog.html">Blog</a> / <a href="${lk('cat',cat(p))}">${esc(cat(p))}</a></nav><h1>${esc(p.title)}</h1><div class="meta"><span>By ${au}</span><span>${fmt(p.date)}</span><span>${rt(p)}</span></div>${postImage(p)?`<img class="hero-img" src="${IMG(postImage(p))}" alt="">`:''}<div class="body">${cleanPostHtml(p.body)}</div>${(p.media||[]).length?`<div class="post-media-list">${postMediaHtml(p)}</div>`:''}<p class="tags">${(p.tags||[]).map(k=>`<a class="tag" href="${lk('tag',k)}">${esc(k)}</a>`).join('')}</p><p class="share"><b>Share:</b> <a href="https://wa.me/?text=${t}%20${u}">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${u}">Facebook</a><a href="https://x.com/intent/tweet?text=${t}&amp;url=${u}">X</a><button class="cp" data-c="${esc(location.href)}">Copy link</button></p><div class="author"><b>Written by ${au}</b><p>HopeAlive Foundation protects children, opens doors to education and helps communities thrive.</p></div><nav class="pn">${o?`<a href="${pu(o)}"><small>Older post</small>${esc(o.title)}</a>`:'<span></span>'}${nw?`<a href="${pu(nw)}"><small>Newer post</small>${esc(nw.title)}</a>`:'<span></span>'}</nav>${more.length?`<h2 style="margin-top:40px;font-size:30px">Related posts</h2><div class="rows">${more.map(row).join('')}</div>`:''}<div id="cm"></div>`;
  const g=C.giscus;
  if(g&&g.repo){const cm=$('#cm'),sc=document.createElement('script');cm.innerHTML='<h2 style="margin-top:40px;font-size:30px">Comments</h2>';sc.src='https://giscus.app/client.js';Object.entries({'data-repo':g.repo,'data-repo-id':g.repoId,'data-category':g.category,'data-category-id':g.categoryId,'data-mapping':'specific','data-term':p.slug,'data-theme':'light','data-lang':'en',crossorigin:'anonymous'}).forEach(([k,v])=>sc.setAttribute(k,v));sc.async=true;cm.append(sc)}}}
})();
