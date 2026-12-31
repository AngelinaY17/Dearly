(() => {
  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const hashParams = new URLSearchParams(location.hash.slice(1));
  const recipientMode = params.has('id')||params.has('card')||hashParams.has('cardz')||hashParams.has('cardb');
  const supabaseUrl = 'https://gsubcowuiebigzkllcvu.supabase.co';
  const supabasePublishableKey = 'sb_publishable_uPwHPTn8edKtZ3PE-72mkQ_DMF6jhu_';
  const supabase = window.supabase?.createClient(supabaseUrl,supabasePublishableKey);
  const defaultLayouts = {
    envelopeTitle:{x:50,y:-12,size:14}, recipient:{x:70,y:20,size:24},
    message:{x:10.8,y:7.1,w:78.5,h:79.2,size:16}, signature:{x:25,y:91,size:18},
    cardTitle:{x:50,y:89,size:24}
  };
  function createLayouts(saved={}){
    return Object.fromEntries(Object.entries(defaultLayouts).map(([key,defaults])=>[key,{...defaults,...saved[key]}]));
  }
  function createInsertLayout(saved={}){
    return {message:{...defaultLayouts.message,...saved.message},signature:{...defaultLayouts.signature,...saved.signature}};
  }
  const state = {design:'G1', inserts:[''], insertArtworks:[null], insertLayouts:[createInsertLayout()], active:0, page:'front', font:'caveat', recipient:'', recipientAddress:'', cardTitle:'', sender:'', wax:true, stamp:true, customFront:null, customBack:null, customInside:null, layout:createLayouts(),recipientStep:0};
  state.cardSize='original';
  state.rotations={front:0,back:0,inserts:[0]};
  const stage = $('#stage'), message = $('#message');
  const referenceWidth=1000;
  const artworkSizes=new Map();
  let pendingUploads=[];
  const templateStorageKey='dearly.saved-templates.v1';
  let templates=[];
  let activeSavedCardId=null;
  try{templates=JSON.parse(localStorage.getItem(templateStorageKey)||'[]');if(!Array.isArray(templates))templates=[]}catch{templates=[]}
  const fontStack = () => ({caveat:"'Caveat', cursive",serif:"'Playfair Display', Georgia, serif",cursive:'cursive',sans:"'DM Sans', sans-serif"})[state.font];
  function wrapLines(text, limit=31, max=8){
    const rows=[];
    const paragraphs=String(text??'').replace(/\r\n?/g,'\n').split('\n');
    for(const paragraph of paragraphs){
      if(!paragraph.trim()){rows.push('');continue}
      let row='';
      for(const word of paragraph.trim().split(/\s+/)){
        const next=row?`${row} ${word}`:word;
        if(next.length>limit&&row){rows.push(row);row=word}else row=next;
      }
      if(row)rows.push(row);
    }
    return rows.slice(0,max+1);
  }
  function paintMessage(){
    const box=$('#insideMessage'); box.replaceChildren();
    const lines=recipientMode&&state.insertCompositions?.[state.active]?state.insertCompositions[state.active].lines:wrapLines(state.inserts[state.active]||'');
    lines.forEach(text=>{const row=document.createElement('div');row.className='writing-line';row.textContent=text;box.append(row)});
    box.style.fontFamily=fontStack();
    $('#insideSign').textContent=recipientMode&&state.insertCompositions?.[state.active]?state.insertCompositions[state.active].signatureText:state.sender?`— ${state.sender}`:'';
  }
  function pageSource(page,index=state.active){
    if(page==='front')return state.customFront||'Photos/'+state.design+'.png';
    if(page==='back')return state.customBack||pageSource('front');
    return state.insertArtworks[index]||state.customInside||'Photos/'+state.design+'-'+(state.design==='G2'?'2':'1')+'.png';
  }
  function pageRotation(page,index=state.active){
    return page==='insert'?state.rotations.inserts[index]||0:state.rotations[page]||0;
  }
  function pageGeometry(width,height,rotation){
    const sideways=rotation%180!==0;
    if(state.cardSize==='4x6') [width,height]=width>height?[1800,1200]:[1200,1800];
    return {width:sideways?height:width,height:sideways?width:height,rotation,sideways};
  }
  function knownArtworkSize(source){
    if(/^Photos\/G[12](?:-[12])?\.png$/.test(source))return {width:436,height:594};
    return artworkSizes.get(source);
  }
  function compositionGeometry(page,index=state.active){
    const artwork=knownArtworkSize(pageSource(page,index));
    if(!artwork)return null;
    return pageGeometry(artwork.width,artwork.height,pageRotation(page,index));
  }
  function setPageArtwork(page){
    const image=$('#cardArt'),source=pageSource(page);
    if(image.getAttribute('src')!==source)image.src=source;
  }
  function updateCardGeometry(){
    if(state.page==='envelope'){
      $('#cardFormat').hidden=true;
      applyTextLayouts();
      return;
    }
    const image=$('#cardArt'),wrap=$('#cardWrap'),card=$('#card');
    const source=pageSource(state.page);
    if(image.getAttribute('src')===source&&image.complete&&image.naturalWidth){
      artworkSizes.set(source,{width:image.naturalWidth,height:image.naturalHeight});
    }
    const rotation=pageRotation(state.page);
    const geometry=compositionGeometry(state.page);
    const {width,height,sideways}=geometry||pageGeometry(436,594,rotation);
    // Lay out the complete page in one fixed coordinate space. Only the
    // outer presentation scale changes with screen size or page animations.
    const frozenRatio=recipientMode&&state.page==='insert'?state.insertCompositions?.[state.active]?.ratio:null;
    const ratio=Number.isFinite(frozenRatio)&&frozenRatio>0?frozenRatio:width/height,referenceHeight=referenceWidth/ratio,frame=recipientMode?28:0;
    const maxWidth=recipientMode?Math.min(stage.clientWidth*.88,740):Math.min(stage.clientWidth*.82,430);
    const maxHeight=recipientMode?stage.clientHeight*.79:stage.clientHeight-76;
    const displayWidth=Math.max(1,Math.min(maxWidth-frame,(maxHeight-frame)*ratio));
    const displayHeight=displayWidth/ratio;
    wrap.style.width=(displayWidth+frame)+'px';
    wrap.style.height=(displayHeight+frame)+'px';
    card.style.width=referenceWidth+'px';
    card.style.height=referenceHeight+'px';
    const presentationScale=displayWidth/referenceWidth;
    card.style.transform='scale('+presentationScale+')';
    card.style.setProperty('--handle-size',(19/presentationScale)+'px');
    card.style.setProperty('--handle-offset',(-10/presentationScale)+'px');
    card.style.visibility=geometry&&image.complete?'visible':'hidden';
    image.style.width=(sideways?referenceHeight:referenceWidth)+'px';
    image.style.height=(sideways?referenceWidth:referenceHeight)+'px';
    image.style.transform='translate(-50%,-50%) rotate('+rotation+'deg)';
    $('#cardSize').value=state.cardSize;
    $('#cardFormat').hidden=false;
    $('#pageDimensions').textContent=state.cardSize==='4x6'?(width===1200?'4 × 6':'6 × 4')+' in':width===height?'Square':width>height?'Landscape':'Portrait';
    applyTextLayouts();
  }
  function rotatePage(amount){
    if(state.page==='envelope')return;
    const next=(pageRotation(state.page)+amount+360)%360;
    if(state.page==='insert')state.rotations.inserts[state.active]=next;
    else state.rotations[state.page]=next;
    updateCardGeometry();
  }
  $('#rotateLeft').addEventListener('click',()=>rotatePage(-90));
  $('#rotateRight').addEventListener('click',()=>rotatePage(90));
  $('#cardSize').addEventListener('change',event=>{state.cardSize=event.target.value;updateCardGeometry()});
  $('#cardArt').addEventListener('load',updateCardGeometry);
  new ResizeObserver(updateCardGeometry).observe(stage);
  function paint(){
    message.value=state.inserts[state.active]||'';
    $('#insertCount').textContent=`${state.active+1} of ${state.inserts.length}`;
    $('#pageInsertNumber').textContent=state.active+1;
    $('#removeInsert').disabled=state.inserts.length===1;
    document.querySelectorAll('.design').forEach(b=>{const selected=b.dataset.design===state.design;b.classList.toggle('selected',selected);b.setAttribute('aria-checked',selected)});
    $('#insertNav').replaceChildren(...state.inserts.map((_,i)=>{const b=document.createElement('button');b.className='insert-tab'+(i===state.active?' active':'');b.type='button';b.textContent=`Insert ${i+1}`;b.addEventListener('click',()=>{saveMessage();state.active=i;state.page='insert';paint()});return b}));
    const image=$('#cardArt'), back=$('#backPlaceholder');
    stage.classList.toggle('editor-envelope-preview',!recipientMode&&state.page==='envelope');stage.classList.toggle('editor-front-preview',!recipientMode&&state.page==='front');
    if(state.page==='envelope'){image.style.display='none';back.style.display='none';$('#insideMessage').style.display='none';$('#insideSign').style.display='none'}
    else if(state.page==='front'){setPageArtwork('front');image.style.display='block';back.style.display='none';$('#insideMessage').style.display='none';$('#insideSign').style.display='none'}
    else if(state.page==='back'){
      setPageArtwork('back');
      if(state.customBack){image.style.display='block';back.style.display='none'}
      else{image.style.display='none';back.style.display='grid'}
      $('#insideMessage').style.display='none';$('#insideSign').style.display='none';
    }else{
      setPageArtwork('insert');image.style.display='block';back.style.display='none';paintMessage();$('#insideMessage').style.display='grid';$('#insideSign').style.display=state.sender?'block':'none';
    }
    document.querySelectorAll('.page-button').forEach(b=>b.classList.toggle('active',b.dataset.page===state.page));
    const title=String(state.cardTitle||'').trim();
    $('#recipientPreview').textContent=state.recipient||'A very lovely person';$('#envelopeTitlePreview').textContent=title;$('#recipientCardTitle').textContent=title;$('#seal').style.display='none';$('#stamp').style.display=state.stamp?'block':'none';stage.classList.toggle('envelope-plain',!state.wax);$('.envelope-art').style.display=state.wax?'block':'none';
    $('#fontChoice').value=state.font;
    stage.classList.toggle('recipient-envelope',recipientMode&&state.recipientStep===0);
    stage.classList.toggle('recipient-card',recipientMode&&state.recipientStep===1);
    stage.classList.toggle('recipient-inside',recipientMode&&state.recipientStep===2);
    updateCardGeometry();
    $('#stageHint').textContent=recipientMode?'':state.page==='insert'?'Your message follows the lines on the insert':`${state.page[0].toUpperCase()+state.page.slice(1)} page`;
  }
  function saveMessage(){state.inserts[state.active]=message.value}
  const textMeasure=document.createElement('canvas').getContext('2d');
  const signatureFont="'Caveat', cursive";
  function fitTextSize(lines,font,preferred,width,height){
    textMeasure.font='100px '+font;
    const longest=Math.max(1,...lines.map(line=>textMeasure.measureText(line).width));
    return Math.min(preferred,width*100/longest,height*.9);
  }
  function insertTypography(index,width,height){
    const frozen=recipientMode?state.insertCompositions?.[index]:null;
    if(frozen){
      const scale=width/referenceWidth;
      return {lines:frozen.lines,messageSize:frozen.messageSize*scale,signatureSize:frozen.signatureSize*scale,signatureText:frozen.signatureText};
    }
    const {message,signature}=state.insertLayouts[index];
    const lines=wrapLines(state.inserts[index]).slice(0,8);
    const scale=width/260;
    const messageSize=fitTextSize(lines,fontStack(),message.size*scale,width*message.w/100,height*message.h/800);
    const signatureText=state.sender?'— '+state.sender:'';
    const signatureSize=fitTextSize([signatureText],signatureFont,signature.size*scale,width*.35,height*.1);
    return {lines,messageSize,signatureSize,signatureText};
  }
  function textLayout(key){
    return key==='message'||key==='signature'?state.insertLayouts[state.active][key]:state.layout[key];
  }
  function applyTextLayouts(){
    const card=$('#card');
    const width=referenceWidth,height=parseFloat(card.style.height)||referenceWidth*594/436;
    const typography=insertTypography(state.active,width,height);
    const bindings=[['envelopeTitle',$('#envelopeTitlePreview')],['recipient',$('#recipientPreview')],['message',$('#insideMessage')],['signature',$('#insideSign')],['cardTitle',$('#recipientCardTitle')]];
    for(const [key,element] of bindings){
      const layout=textLayout(key);
      element.style.left=layout.x+'%';
      element.style.top=layout.y+'%';
      if(key==='message'){
        element.style.width=layout.w+'%';
        element.style.height=layout.h+'%';
        element.style.fontSize=typography.messageSize+'px';
        element.style.transform='none';
      }else{
        const baseWidth=key==='cardTitle'?260:400;
        const surface=key==='cardTitle'?$('#cardWrap'):element.parentElement;
        const scale=(surface.clientWidth||baseWidth)/baseWidth;
        element.style.fontSize=(key==='signature'?typography.signatureSize:layout.size*scale)+'px';
        element.style.transform='translate(-50%,-50%)';
      }
    }
  }
  function bindTextBox(element,key){
    element.addEventListener('pointerdown',event=>{
      if(recipientMode||!event.isPrimary||event.button!==0)return;
      const rect=element.getBoundingClientRect(),parent=element.parentElement.getBoundingClientRect(),layout=textLayout(key);
      if(!parent.width||!parent.height)return;
      const resizing=event.clientX>=rect.right-14&&event.clientY>=rect.bottom-14;
      event.preventDefault();event.stopPropagation();
      element.setPointerCapture(event.pointerId);element.classList.add('dragging');
      const startX=event.clientX,startY=event.clientY,start={...layout};
      const move=e=>{
        if(e.pointerId!==event.pointerId)return;
        const dx=e.clientX-startX,dy=e.clientY-startY;
        const percentX=dx/parent.width*100,percentY=dy/parent.height*100;
        if(resizing){
          if(key==='message'){
            layout.w=Math.max(8,Math.min(100,start.w+percentX));
            layout.h=Math.max(8,Math.min(100,start.h+percentY));
            layout.size=Math.max(3,Math.min(96,start.size*Math.min(layout.w/start.w,layout.h/start.h)));
          }else{
            layout.size=Math.max(3,Math.min(96,start.size+(percentX+percentY)*.25));
          }
        }else{
          layout.x=Math.max(-5,Math.min(105,start.x+percentX));
          layout.y=Math.max(-25,Math.min(105,start.y+percentY));
        }
        applyTextLayouts();
      };
      const done=e=>{
        if(e.pointerId!==event.pointerId)return;
        document.removeEventListener('pointermove',move);
        document.removeEventListener('pointerup',done);
        document.removeEventListener('pointercancel',done);
        element.classList.remove('dragging');
      };
      document.addEventListener('pointermove',move);
      document.addEventListener('pointerup',done);
      document.addEventListener('pointercancel',done);
    });
  }
  function persistTemplates(){try{localStorage.setItem(templateStorageKey,JSON.stringify(templates));renderTemplates();return true}catch{toast('Browser storage is full. Export this card as JSON to keep it.');return false}}
  function renderTemplates(){
    const root=$('#templateList');root.replaceChildren();$('#templateCount').textContent=templates.length?`${templates.length} saved ${templates.length===1?'template':'templates'}`:'No saved templates yet';
    if(!templates.length){const empty=document.createElement('p');empty.className='gallery-empty';empty.textContent='Save a card or uploaded artwork here to use again later.';root.append(empty);return}
    templates.forEach(template=>{const row=document.createElement('article');row.className='template-item';const thumb=document.createElement('img');thumb.className='template-thumb';thumb.src=template.data.customFront||template.data.customBack||template.data.insertArtworks?.find(Boolean)||`Photos/${template.data.design||'G1'}.png`;thumb.alt='';const info=document.createElement('div');info.className='template-info';const title=document.createElement('strong');title.textContent=template.name;const design=document.createElement('small');design.textContent=template.kind==='saved-card'?`${template.data.recipient||'Unaddressed card'}${template.data.recipientAddress?' · address saved':''}`:template.kind==='uploaded-template'?`Uploaded ${template.page} artwork`:`${template.data.inserts?.length||1} ${(template.data.inserts?.length||1)===1?'insert':'inserts'}`;info.append(title,design);const actions=document.createElement('div');actions.className='template-actions';const use=document.createElement('button');use.textContent='Use';use.addEventListener('click',()=>{loadState(JSON.parse(JSON.stringify(template.data)));activeSavedCardId=template.kind==='saved-card'?template.id:null;updateSaveCardButton();toast(`Loaded “${template.name}”`)});const duplicate=document.createElement('button');duplicate.textContent='Duplicate';duplicate.addEventListener('click',()=>duplicateTemplate(template.id));const remove=document.createElement('button');remove.textContent='Delete';remove.addEventListener('click',()=>{templates=templates.filter(item=>item.id!==template.id);if(activeSavedCardId===template.id){activeSavedCardId=null;updateSaveCardButton()}persistTemplates();toast('Template deleted')});actions.append(use,duplicate,remove);row.append(thumb,info,actions);root.append(row)});
  }
  function updateSaveCardButton(){const button=$('#saveCardBtn');button.firstChild.textContent=activeSavedCardId?'Update saved card ':'Save card to gallery ';button.title=activeSavedCardId?'Update the saved card you opened':'Save this card as a new gallery item'}
  function uniqueCopyName(name){let next=`${name} copy`,n=2;while(templates.some(item=>item.name===next)){next=`${name} copy ${n++}`}return next}
  function duplicateTemplate(id){const source=templates.find(item=>item.id===id);if(!source)return;templates.unshift({id:crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`,name:uniqueCopyName(source.name),kind:source.kind,data:JSON.parse(JSON.stringify(source.data))});if(persistTemplates())toast('Template duplicated')}
  function toast(text){const t=document.createElement('div');t.className='toast';t.textContent=text;document.body.append(t);setTimeout(()=>t.remove(),2300)}
  function snow(x,y,n=8){for(let i=0;i<n;i++){const f=document.createElement('span');f.className='flake';f.textContent=['❄','✧','·','❅'][Math.floor(Math.random()*4)];f.style.setProperty('--x',`${Math.max(2,Math.min(96,x+(Math.random()-.5)*18))}%`);f.style.setProperty('--y',`${Math.max(3,Math.min(95,y+(Math.random()-.5)*12))}%`);f.style.setProperty('--dx',`${Math.round((Math.random()-.5)*170)}px`);f.style.setProperty('--size',`${10+Math.random()*15}px`);$('#sparkles').append(f);setTimeout(()=>f.remove(),2600)}}
  document.querySelectorAll('.design').forEach(b=>b.addEventListener('click',()=>{state.design=b.dataset.design;state.customFront=state.customBack=state.customInside=null;state.insertArtworks=state.inserts.map(()=>null);state.rotations={front:0,back:0,inserts:state.inserts.map(()=>0)};paint()}));
  document.querySelectorAll('.page-button').forEach(b=>b.addEventListener('click',()=>{saveMessage();state.page=b.dataset.page;paint()}));
  message.addEventListener('input',()=>{if(wrapLines(message.value,31,9).length>8){message.value=state.inserts[state.active]||'';toast('This insert fits eight ruled lines. Add another insert to continue.');return}state.inserts[state.active]=message.value;if(state.page==='insert'){paintMessage();applyTextLayouts()}});
  $('#addInsert').addEventListener('click',()=>{saveMessage();state.inserts.push('');state.insertArtworks.push(null);state.rotations.inserts.push(0);state.insertLayouts.push(createInsertLayout());state.active=state.inserts.length-1;state.page='insert';paint();message.focus()});
  $('#removeInsert').addEventListener('click',()=>{if(state.inserts.length<2)return;state.inserts.splice(state.active,1);state.insertArtworks.splice(state.active,1);state.rotations.inserts.splice(state.active,1);state.insertLayouts.splice(state.active,1);state.active=Math.max(0,state.active-1);state.page='insert';paint()});
  $('#fontChoice').addEventListener('change',e=>{state.font=e.target.value;paint()});
  $('#recipient').addEventListener('input',e=>{state.recipient=e.target.value;$('#recipientPreview').textContent=state.recipient||'A very lovely person'});
  $('#recipientAddress').addEventListener('input',e=>{state.recipientAddress=e.target.value});
  $('#cardTitle').addEventListener('input',e=>{state.cardTitle=e.target.value;const title=state.cardTitle.trim();$('#envelopeTitlePreview').textContent=title;$('#recipientCardTitle').textContent=title});
  $('#sender').addEventListener('input',e=>{state.sender=e.target.value;paint()});
  for(const [selector,key] of [['#envelopeTitlePreview','envelopeTitle'],['#recipientPreview','recipient'],['#insideMessage','message'],['#insideSign','signature'],['#recipientCardTitle','cardTitle']])bindTextBox($(selector),key);
  $('#waxToggle').addEventListener('change',e=>{state.wax=e.target.checked;paint()});$('#stampToggle').addEventListener('change',e=>{state.stamp=e.target.checked;paint()});
  let flipTimer;
  function flipAnimation(){clearTimeout(flipTimer);stage.classList.remove('page-flip');void stage.offsetWidth;stage.classList.add('page-flip');flipTimer=setTimeout(()=>stage.classList.remove('page-flip'),850)}
  function revealEnvelope(){state.recipientStep=1;state.active=0;state.page='front';paint();flipAnimation();snow(50,65,26);setTimeout(()=>snow(50,52,15),450)}
  $('#envelope').addEventListener('click',()=>{if(recipientMode)revealEnvelope()});
  $('#envelope').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&recipientMode){e.preventDefault();revealEnvelope()}});
  $('#cardWrap').addEventListener('click',()=>{if(!recipientMode||state.recipientStep<1)return;if(state.page==='front'){state.active=0;state.page='insert'}else if(state.page==='insert'&&state.active<state.inserts.length-1){state.active++}else if(state.page==='insert'&&state.customBack){state.page='back'}else{state.page='front'}state.recipientStep=state.page==='insert'?2:1;paint();flipAnimation();snow(50,50,12)});
  $('#openBtn').addEventListener('click',()=>{state.page='front';paint();snow(50,52,12)});
  function renderUploadQueue(){
    const root=$('#uploadItems');root.replaceChildren();$('#uploadQueue').hidden=pendingUploads.length===0;
    pendingUploads.forEach(item=>{const row=document.createElement('div');row.className='upload-item';const preview=document.createElement('img');preview.src=item.data;preview.alt='';const name=document.createElement('span');name.className='upload-name';name.textContent=item.name;const select=document.createElement('select');select.setAttribute('aria-label',`Page type for ${item.name}`);select.innerHTML='<option value="">Choose page…</option><option value="front">Front</option><option value="back">Back</option><option value="insert">Insert</option>';select.value=item.kind||'';select.addEventListener('change',()=>{item.kind=select.value;$('#applyUploads').disabled=!pendingUploads.length||pendingUploads.some(file=>!file.kind)});const choice=document.createElement('label');choice.className='upload-template-choice';const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=!!item.saveAsTemplate;checkbox.addEventListener('change',()=>{item.saveAsTemplate=checkbox.checked});choice.append(checkbox,document.createTextNode(' Save as reusable template'));row.append(preview,name,select,choice);root.append(row)});
    $('#applyUploads').disabled=!pendingUploads.length||pendingUploads.some(file=>!file.kind);
  }
  $('#artUpload').addEventListener('change',async e=>{const files=[...e.target.files];if(!files.length)return;const read=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});try{pendingUploads.push(...await Promise.all(files.map(async file=>({name:file.name,data:await read(file),kind:'',saveAsTemplate:false}))));renderUploadQueue()}catch{toast('Could not read that image')}e.target.value=''});
  function uploadedTemplate(item){
    const data=JSON.parse(JSON.stringify(state)),baseName=item.name.replace(/\.[^.]+$/,'').trim()||'Uploaded artwork';
    data.recipient='';data.recipientAddress='';data.cardTitle='';data.sender='';data.inserts=[''];data.insertArtworks=[null];data.insertLayouts=[createInsertLayout()];
    data.rotations={front:0,back:0,inserts:[0]};data.customFront=null;data.customBack=null;data.customInside=null;data.active=0;data.page='front';data.recipientStep=0;
    if(item.kind==='front')data.customFront=item.data;
    else if(item.kind==='back')data.customBack=item.data;
    else if(item.kind==='insert')data.insertArtworks=[item.data];
    return {id:crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`,name:baseName.slice(0,48),kind:'uploaded-template',page:item.kind,data};
  }
  $('#applyUploads').addEventListener('click',async()=>{
    $('#applyUploads').disabled=true;
    saveMessage();
    const uploadedTemplates=[];
    for(const item of pendingUploads){
      if(item.kind==='front'){state.customFront=item.data;state.rotations.front=0;}
      else if(item.kind==='back'){state.customBack=item.data;state.rotations.back=0;}
      else if(item.kind==='insert'){state.inserts.push('');state.insertArtworks.push(item.data);state.rotations.inserts.push(0);state.insertLayouts.push(createInsertLayout())}
      if(item.saveAsTemplate)uploadedTemplates.push(uploadedTemplate({...item,data:await compactShareImage(item.data)}));
    }
    if(pendingUploads.some(item=>item.kind==='insert')){state.active=state.inserts.length-1;state.page='insert'}else if(pendingUploads.some(item=>item.kind==='front'))state.page='front';else if(pendingUploads.some(item=>item.kind==='back'))state.page='back';
    pendingUploads=[];renderUploadQueue();paint();
    if(uploadedTemplates.length){templates.unshift(...uploadedTemplates);if(persistTemplates())toast(`${uploadedTemplates.length} image ${uploadedTemplates.length===1?'template':'templates'} saved to your gallery`)}else toast('Images assigned to their card pages');
  });
  $('#clearUploads').addEventListener('click',()=>{pendingUploads=[];renderUploadQueue()});
  function cardData(){
    saveMessage();
    const insertCompositions=state.inserts.map((_,index)=>{
      const geometry=compositionGeometry('insert',index);
      return geometry?{...insertTypography(index,referenceWidth,referenceWidth*geometry.height/geometry.width),ratio:geometry.width/geometry.height}:null;
    });
    return {...state,insertCompositions,recipientStep:0};
  }
  async function prepareShareComposition(){
    await Promise.all([document.fonts.load('100px '+fontStack()),document.fonts.load('100px '+signatureFont)]).catch(()=>{});
    await document.fonts.ready;
    await Promise.all(state.inserts.map(async(_,index)=>{
      const source=pageSource('insert',index);
      if(knownArtworkSize(source))return;
      const image=await drawImage(source);
      artworkSizes.set(source,{width:image.naturalWidth,height:image.naturalHeight});
    }));
  }
  async function compactShareImage(source){
    if(typeof source!=='string'||!source.startsWith('data:image/'))return source;
    try{const original=await fetch(source).then(response=>response.blob()),bitmap=await createImageBitmap(original),ratio=Math.min(1,1800/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const webp=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88));if(!webp||webp.size>=original.size)return source;const bytes=new Uint8Array(await webp.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return `data:image/webp;base64,${btoa(binary)}`}catch{return source}
  }
  function newShareSlug(){const bytes=crypto.getRandomValues(new Uint8Array(9));return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
  async function uploadShareImage(source,slug,name){
    if(typeof source!=='string'||!source.startsWith('data:image/'))return source;
    const compacted=await compactShareImage(source),blob=await fetch(compacted).then(response=>response.blob());
    const extension=blob.type==='image/webp'?'webp':blob.type==='image/png'?'png':blob.type==='image/gif'?'gif':'jpg';
    const path=`${slug}/${name}.${extension}`;
    const {error}=await supabase.storage.from('card-art').upload(path,blob,{contentType:blob.type,upsert:false});
    if(error)throw error;
    return supabase.storage.from('card-art').getPublicUrl(path).data.publicUrl;
  }
  async function shareURL(){
    if(!supabase)throw new Error('The Supabase client did not load. Check the Supabase script in index.html.');
    await prepareShareComposition();
    const sourceCard=cardData();delete sourceCard.recipientAddress;
    for(let attempt=0;attempt<3;attempt++){
      const slug=newShareSlug(),publicCard=JSON.parse(JSON.stringify(sourceCard));
      for(const key of ['customFront','customBack','customInside'])publicCard[key]=await uploadShareImage(publicCard[key],slug,key);
      if(Array.isArray(publicCard.insertArtworks))publicCard.insertArtworks=await Promise.all(publicCard.insertArtworks.map((image,index)=>uploadShareImage(image,slug,`insert-${index+1}`)));
      const {error}=await supabase.from('cards').insert({slug,data:publicCard});
      if(!error)return `${location.origin}${location.pathname}?id=${encodeURIComponent(slug)}`;
      if(error.code!=='23505'||attempt===2)throw error;
    }
    throw new Error('Could not generate a unique card link. Please try again.');
  }
  async function shareOrCopy(){try{const url=await shareURL();if(navigator.share){try{await navigator.share({title:state.cardTitle||'A little something for you',text:'A greeting card, sent with love.',url});return}catch(error){if(error.name==='AbortError')return}}try{await navigator.clipboard.writeText(url);toast('Public card link copied')}catch{prompt('Copy your public card link:',url)}}catch(error){console.error(error);toast(error.message||'Could not create the card link. Check Supabase table and Storage policies.')}}
  $('#shareBtn').addEventListener('click',shareOrCopy);
  $('#emailBtn').addEventListener('click',async()=>{try{const who=state.recipient?` for ${state.recipient}`:'',url=await shareURL();location.href=`mailto:?subject=${encodeURIComponent(`A little something for you${who}`)}&body=${encodeURIComponent(`I made you a little greeting card. Open it here:\n\n${url}`)}`}catch(error){console.error(error);toast(error.message||'Could not create the card link. Check Supabase table and Storage policies.')}});
  $('#exportBtn').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(cardData(),null,2)],{type:'application/json'});download(blob,'dearly-card.json');toast('Card design exported')});
  $('#importBtn').addEventListener('click',()=>$('#importFile').click());
  $('#saveTemplateBtn').addEventListener('click',()=>{$('#templateSaveForm').hidden=false;$('#templateName').value=String(state.cardTitle||'').trim()||`${String(state.recipient||'').trim()||'Untitled'} card`;$('#templateName').focus();$('#templateName').select()});
  $('#cancelSaveTemplate').addEventListener('click',()=>{$('#templateSaveForm').hidden=true});
  $('#confirmSaveTemplate').addEventListener('click',()=>{const name=$('#templateName').value.trim();if(!name){$('#templateName').focus();return}templates.unshift({id:crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`,name,data:JSON.parse(JSON.stringify(cardData()))});if(persistTemplates()){toast(`Saved “${name}” to your gallery`);$('#templateSaveForm').hidden=true}});
  $('#saveCardBtn').addEventListener('click',()=>{const title=String(state.cardTitle||'').trim(),recipient=String(state.recipient||'').trim(),name=title||(recipient?`Card for ${recipient}`:'Untitled card'),data=JSON.parse(JSON.stringify(cardData())),existing=templates.find(item=>item.id===activeSavedCardId&&item.kind==='saved-card');if(existing){existing.name=name;existing.data=data;if(persistTemplates())toast('Updated this saved card')}else{const id=crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`;templates.unshift({id,name,kind:'saved-card',data});activeSavedCardId=id;updateSaveCardButton();if(persistTemplates())toast(String(state.recipientAddress||'').trim()?'Saved card, message, and address to your gallery':'Saved card and message to your gallery')}});
  $('#templateName').addEventListener('keydown',e=>{if(e.key==='Enter')$('#confirmSaveTemplate').click();if(e.key==='Escape')$('#cancelSaveTemplate').click()});
  $('#galleryToggle').addEventListener('click',()=>{const collapsed=$('#templateList').hidden;$('#templateList').hidden=!collapsed;$('#galleryToggle').textContent=collapsed?'−':'+';$('#galleryToggle').setAttribute('aria-expanded',String(collapsed))});
  $('#importFile').addEventListener('change',async e=>{try{loadState(JSON.parse(await e.target.files[0].text()));activeSavedCardId=null;updateSaveCardButton();toast('Your card is ready to edit')}catch{toast('That card file could not be opened')}e.target.value=''});
  function loadState(data){
    Object.assign(state,data);
    state.cardSize=data.cardSize==='4x6'?'4x6':'original';
    const normalizeRotation=value=>[0,90,180,270].includes(value)?value:0;
    state.rotations={front:normalizeRotation(data.rotations?.front),back:normalizeRotation(data.rotations?.back),inserts:[]};
    state.layout=createLayouts(data.layout||{});
    if(state.layout.recipient.x===50&&state.layout.recipient.y===43)state.layout.recipient={...state.layout.recipient,x:70,y:20};
    if(state.layout.cardTitle.x===50&&state.layout.cardTitle.y===95)state.layout.cardTitle={...state.layout.cardTitle,y:89};
    if(!Array.isArray(state.inserts)||!state.inserts.length)state.inserts=[''];
    const oldArt=Array.isArray(data.insertArtworks)?data.insertArtworks:state.inserts.map((_,i)=>i===0?(data.customInside||null):null);
    const newText=[],newArt=[],newRotations=[],newLayouts=[],newCompositions=[];
    state.inserts.forEach((text,i)=>{
      const lines=wrapLines(text,31,100);
      for(let start=0;start<Math.max(1,lines.length);start+=8){
        newText.push(lines.slice(start,start+8).join('\n'));
        newArt.push(oldArt[i]||null);
        newRotations.push(normalizeRotation(data.rotations?.inserts?.[i]));
        newLayouts.push(createInsertLayout(data.insertLayouts?.[i]||data.layout||{}));
        const saved=data.insertCompositions?.[i];
        const valid=saved&&Array.isArray(saved.lines)&&saved.lines.every(line=>typeof line==='string')&&Number.isFinite(saved.messageSize)&&saved.messageSize>0&&Number.isFinite(saved.signatureSize)&&saved.signatureSize>0&&typeof saved.signatureText==='string';
        newCompositions.push(valid&&start===0&&lines.length<=8?saved:null);
      }
    });
    state.rotations.inserts=newRotations;
    state.insertLayouts=newLayouts;
    state.insertCompositions=newCompositions;
    state.inserts=newText;
    state.insertArtworks=newArt;
    state.active=Math.max(0,Math.min(state.active||0,state.inserts.length-1));
    state.page='front';
    $('#recipient').value=state.recipient||'';
    $('#recipientAddress').value=state.recipientAddress||'';
    $('#cardTitle').value=state.cardTitle||'';
    $('#sender').value=state.sender||'';
    $('#waxToggle').checked=state.wax!==false;
    $('#stampToggle').checked=state.stamp!==false;
    paint();
  }
  function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
  function drawImage(url){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url})}
  $('#downloadBtn').addEventListener('click',async()=>{
    try{
      saveMessage();
      await document.fonts.ready;
      const pages=[{page:'front'},{page:'back'},...state.inserts.map((_,index)=>({page:'insert',index}))];
      for(const panel of pages){
        panel.art=await drawImage(pageSource(panel.page,panel.index));
        const geometry=pageGeometry(panel.art.naturalWidth,panel.art.naturalHeight,pageRotation(panel.page,panel.index));
        const scale=state.cardSize==='4x6'?1:Math.min(1,1800/Math.max(geometry.width,geometry.height));
        Object.assign(panel,geometry,{width:Math.max(1,Math.round(geometry.width*scale)),height:Math.max(1,Math.round(geometry.height*scale))});
      }
      const rows=[];
      for(let i=0;i<pages.length;i+=2)rows.push(pages.slice(i,i+2));
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=Math.max(...rows.map(row=>row.reduce((sum,panel)=>sum+panel.width,0)));
      canvas.height=rows.reduce((sum,row)=>sum+Math.max(...row.map(panel=>panel.height)),0);
      let y=0;
      for(const row of rows){
        let x=0;
        for(const panel of row){
          const {width:w,height:h,rotation,sideways,art,page,index}=panel;
          ctx.fillStyle='#f5ead3';ctx.fillRect(x,y,w,h);
          if(page!=='back'||state.customBack){
            const fitWidth=sideways?h:w,fitHeight=sideways?w:h;
            const scale=Math.min(fitWidth/art.naturalWidth,fitHeight/art.naturalHeight);
            ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(rotation*Math.PI/180);
            const aw=art.naturalWidth*scale,ah=art.naturalHeight*scale;
            ctx.drawImage(art,-aw/2,-ah/2,aw,ah);ctx.restore();
          }
          if(page==='insert'){
            const {message:layout,signature}=state.insertLayouts[index];
            const {lines,messageSize,signatureSize,signatureText}=insertTypography(index,w,h);
            ctx.save();
            ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
            ctx.fillStyle='#433626';ctx.font=messageSize+'px '+fontStack();ctx.textBaseline='middle';ctx.textAlign='left';
            lines.forEach((line,j)=>ctx.fillText(line,x+w*layout.x/100,y+h*(layout.y/100+(j+.5)*layout.h/800)));
            if(signatureText){
              ctx.fillStyle='#684936';ctx.textAlign='center';ctx.font=signatureSize+'px '+signatureFont;
              ctx.fillText(signatureText,x+w*signature.x/100,y+h*signature.y/100);
            }
            ctx.restore();
          }
          x+=w;
        }
        y+=Math.max(...row.map(panel=>panel.height));
      }
      canvas.toBlob(blob=>{if(blob){download(blob,'dearly-pages.png');toast('Card pages are downloading')}else toast('Could not create the PNG')},'image/png');
    }catch{toast('Could not create the PNG. Try again in a moment.')}
  });
  if(recipientMode){document.body.classList.add('recipient-view');(async()=>{try{if(params.has('id')){const {data,error}=await supabase.from('cards').select('data').eq('slug',params.get('id')).single();if(error)throw error;loadState(data.data)}else if(params.has('card')){const data=JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(params.get('card'))))));loadState(data)}else{const encoded=(hashParams.get('cardz')||hashParams.get('cardb')).replace(/-/g,'+').replace(/_/g,'/'),binary=atob(encoded.padEnd(Math.ceil(encoded.length/4)*4,'=')),packed=Uint8Array.from(binary,ch=>ch.charCodeAt(0));let decoded;if(hashParams.has('cardz')){const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'));decoded=await new Response(stream).text()}else decoded=new TextDecoder().decode(packed);loadState(JSON.parse(decoded))}}catch(error){console.error(error);toast('This card link could not be opened. Check Supabase setup or the link.')}})()}
  const wand=document.createElement('div');wand.className='wand';wand.textContent='❄';document.body.append(wand);let last=0;
  document.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||recipientMode)return;wand.style.left=`${e.clientX}px`;wand.style.top=`${e.clientY}px`;wand.classList.add('active');if(Date.now()-last>90){const f=document.createElement('span');f.className='flake';f.textContent=Math.random()>.5?'✧':'·';f.style.cssText=`--x:${e.clientX/window.innerWidth*100}%;--y:${e.clientY/window.innerHeight*100}%;--dx:${Math.round((Math.random()-.5)*55)}px;--size:${8+Math.random()*8}px`;$('.snow-layer').append(f);setTimeout(()=>f.remove(),2600);last=Date.now()}});
  renderTemplates();paint();
  document.fonts.ready.then(applyTextLayouts);
})();
