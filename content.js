(function(){'use strict';
/* 抖音图片旋转助手 v13
 * v13(彻底修网格误旋转):
 *   - 用户确认弹窗在 .modal-video-container(实测稳定类) 下，网格图不在其内。
 *     旋转作用域硬性限定为弹窗容器(modalSel)，网格缩略图天然排掉，不再几何兜底误伤。
 *   - modalSel 同时含用户反馈的两种变体名(.upperFeedContainer/.dy-modal-video-container-post)，抗不同入口/改版。
 *   - 弹窗关闭时 processAll 回退不再满足条件的旧图，避免残留样式/observer 泄漏。
 * v12: 加舞台最小高度守卫(误以为修好，实则几何兜底仍爬到网格大容器)。
 * v11: 去掉 URL 排除，加大舞台守卫。
 * v10: 稳健化(主路径+几何兜底) + URL 排除(此路有误，v11 撤销)。
 * v9: 选择器抽成 CFG。
 * v8: 仅横向(宽>高)容器旋转；ResizeObserver 评论区展开实时重算尺寸。
 * v14(改手动+拖拽+美化):
 *   - 放弃自动旋转判定：去掉 MutationObserver/setInterval/自动重处理，旋转只由按钮开关触发(点开旋转、再点关闭)。
 *   - 悬浮按钮支持拖拽：pointer 事件实现，移动>4px 视为拖拽，否则视为点击切换；位置记入 localStorage 下次还原。
 *   - 按钮美化：渐变背景、圆角胶囊、悬浮微缩放、阴影随状态变色。
 */
var R=-90;
// 配置：抖音改版只需改这里
var CFG={
  // 弹窗播放器容器：命中其一即视为“在弹窗内”。网格缩略图不在其内→天然排掉，不再误旋转。
  // 已包含实测稳定类 .modal-video-container，以及用户反馈的两种变体名(抗不同入口/改版)。
  modalSel:'.modal-video-container, .upperFeedContainer, .dy-modal-video-container-post',
  slideSel:'.dySwiperSlide',                 // 弹窗内图片所在 slide(用于尺寸计算舞台)
  rt:1.5,        // 竖向判定阈值 h/w>=rt 才视为 9:16
  fill:1.0,      // 充满播放区系数(1.0=贴边不溢出)
  minW:80        // 图片显示宽度小于此值忽略(过滤极小图/头像)
};
var on=false, btn=null, obs=null, urlObs=null, ro=null, styleEl=null;
var done=new Set(); // 已旋转的图片（Set支持遍历）

function isP(img){
  var w=img.naturalWidth,h=img.naturalHeight;
  return w>0&&h/w>=CFG.rt;
}

// 找到图片所在“舞台”：优先其自身的 .dySwiperSlide(尺寸计算最准)，否则用弹窗容器本身。
function findSlide(img){
  return img.closest(CFG.slideSel) || img.closest(CFG.modalSel) || null;
}

// 是否应当旋转：
//  ① 必须在弹窗播放器容器内(closest(modalSel) 命中；网格缩略图不在→直接 false)；
//  ② 图片本身为竖屏9:16(h/w>=rt)。
function shouldRotate(img){
  if(!img.closest(CFG.modalSel))return false; // 不在弹窗内绝不旋转(彻底排除主页网格)
  return isP(img);
}

// 按当前容器尺寸重算并设置旋转后的显示尺寸(充满、不溢出)。
function sizeImg(img){
  if(!done.has(img)||!img.__slide)return;
  var w=img.naturalWidth,h=img.naturalHeight;
  var sr=img.__slide.getBoundingClientRect();
  var SW=sr.width, SH=sr.height;
  if(SW<=0||SH<=0)return;
  // 旋转-90deg后：img.style.height 为视觉宽度，img.style.width 为视觉高度
  // 视觉宽度 = dispH，视觉高度 = dispW = dispH*(w/h)
  // 约束：视觉宽度<=SW 且 视觉高度<=SH
  //   => dispH <= SW*m 且 dispH <= SH*m/(w/h) = SH*m*(h/w)
  var m=CFG.fill;
  var maxH=SW*m;            // 视觉宽度约束
  var maxW=SH*m*(h/w);      // 视觉高度约束反推的 dispH 上限
  var dispH=Math.min(maxH, maxW);
  var dispW=dispH*(w/h);
  img.style.width=Math.round(dispW)+'px';
  img.style.height=Math.round(dispH)+'px';
}

function ensureRO(){
  if(ro)return;
  ro=new ResizeObserver(function(entries){
    entries.forEach(function(e){
      done.forEach(function(img){
        if(img.__slide===e.target)sizeImg(img);
      });
    });
  });
}

// 注入 CSS 预旋转：图片首帧即横向(消除“先竖后横”闪烁)，JS 再精算尺寸填满。
function ensureStyle(){
  if(styleEl)return;
  styleEl=document.createElement('style');
  styleEl.id='dy-rotate-style';
  styleEl.textContent='.modal-video-container img.AWIwgv_K,'+
    '.upperFeedContainer img.AWIwgv_K,'+
    '.dy-modal-video-container-post img.AWIwgv_K{'+
    'position:absolute;left:50%;top:50%;'+
    'transform:translate(-50%,-50%) rotate(-90deg);'+
    'transform-origin:center center;'+
    'max-width:100%;max-height:100%;object-fit:contain;}';
  document.head.appendChild(styleEl);
}
function removeStyle(){
  if(styleEl){styleEl.remove();styleEl=null;}
}

function apply(img){
  if(!img||done.has(img))return;
  if(!shouldRotate(img))return;

  var slide=findSlide(img);
  done.add(img);
  img.__slide=slide;

  Object.assign(img.style,{
    transform:'translate(-50%,-50%) rotate('+R+'deg)',
    transformOrigin:'center center',
    position:'absolute',
    left:'50%',
    top:'50%',
    maxWidth:'none',
    maxHeight:'none',
    objectFit:'contain'
  });
  sizeImg(img);
  ensureRO();
  ro.observe(slide);
}

function revert(img){
  if(!img||!done.has(img))return;
  var s=img.style;
  s.transform='';s.transformOrigin='';
  s.position='';s.left='';s.top='';
  s.width='';s.height='';
  s.maxWidth='';s.maxHeight='';
  s.objectFit='';
  if(ro&&img.__slide){ro.unobserve(img.__slide);}
  img.__slide=null;
  done.delete(img);
}

// 采集需要旋转的候选图片：只在弹窗播放器容器内采集，网格缩略图天然排掉。
function collectImages(){
  var anchors=document.querySelectorAll(CFG.modalSel);
  if(!anchors.length)return []; // 无弹窗→不旋转任何图(主页网格绝不误伤)
  var res=[];
  for(var a=0;a<anchors.length;a++){
    var imgs=anchors[a].querySelectorAll('img');
    for(var i=0;i<imgs.length;i++){
      var img=imgs[i];
      if(img.getBoundingClientRect().width<CFG.minW)continue;
      if(isP(img))res.push(img);
    }
  }
  return res;
}

function processAll(){
  if(on){
    ensureStyle();
    // 先回退已旋转但不再满足条件者(如弹窗关闭)，避免残留旧图样式/observer 泄漏
    done.forEach(function(img){ if(!shouldRotate(img)) revert(img); });
    collectImages().forEach(apply);
    done.forEach(sizeImg); // 评论区展开等布局变化后，已旋转图实时重算尺寸，保证完整展示
  }else{
    done.forEach(revert);done.clear();
    removeStyle();
  }
}

// 纯手动模式：旋转只由按钮开关触发，不再自动扫描/判定。
// URL 变化仅做清理：还原上一页残留并关闭旋转。
var lastUrl=location.href;
function checkUrlChange(){
  if(location.href!==lastUrl){
    lastUrl=location.href;
    if(on)on=false;
    done.forEach(revert);done.clear();
    removeStyle();
    updateBtn();
  }
}

function updateBtn(){
  if(!btn)return;
  btn.textContent=on?'✓ 已开启旋转':'↺ 开启旋转';
  btn.style.background=on
    ? 'linear-gradient(135deg,#25b853,#3ad97a)'
    : 'linear-gradient(135deg,#fe2c55,#ff5c7c)';
  btn.style.boxShadow=on
    ? '0 6px 18px rgba(37,184,83,.45)'
    : '0 6px 18px rgba(254,44,85,.45)';
}

function toggle(){on=!on;processAll();updateBtn();}

// 拖拽 + 点击：移动超过阈值视为拖拽(移动按钮并记忆位置)，否则视为点击(切换旋转)
function enableDrag(el){
  var drag=false,sx=0,sy=0,ox=0,oy=0,moved=false;
  el.addEventListener('pointerdown',function(e){
    drag=true;moved=false;
    sx=e.clientX;sy=e.clientY;
    var r=el.getBoundingClientRect();
    ox=r.left;oy=r.top;
    el.style.right='auto';el.style.bottom='auto';
    el.setPointerCapture(e.pointerId);
    el.style.cursor='grabbing';
    el.style.transition='none';
  });
  el.addEventListener('pointermove',function(e){
    if(!drag)return;
    var dx=e.clientX-sx,dy=e.clientY-sy;
    if(Math.abs(dx)>4||Math.abs(dy)>4)moved=true;
    var nx=Math.max(0,Math.min(window.innerWidth-el.offsetWidth,ox+dx));
    var ny=Math.max(0,Math.min(window.innerHeight-el.offsetHeight,oy+dy));
    el.style.left=nx+'px';el.style.top=ny+'px';
  });
  el.addEventListener('pointerup',function(e){
    if(!drag)return;
    drag=false;
    el.style.cursor='grab';
    el.style.transition='transform .15s ease, box-shadow .15s ease';
    if(moved){
      try{localStorage.setItem('dyRotBtnPos',JSON.stringify({x:el.offsetLeft,y:el.offsetTop}));}catch(_){}
    }else{
      toggle(); // 视为点击
    }
  });
}
function restorePos(el){
  try{
    var s=localStorage.getItem('dyRotBtnPos');
    if(!s)return;
    var p=JSON.parse(s);
    el.style.right='auto';el.style.bottom='auto';
    el.style.left=p.x+'px';el.style.top=p.y+'px';
  }catch(_){}
}

function ensureBtn(){
  if(btn)return;
  btn=document.createElement('div');
  btn.textContent='↺ 开启旋转';
  Object.assign(btn.style,{
    position:'fixed',right:'16px',top:'16px',zIndex:2147483646,
    padding:'9px 16px',
    background:'linear-gradient(135deg,#fe2c55,#ff5c7c)',color:'#fff',
    borderRadius:'24px',fontSize:'13px',fontWeight:'600',
    fontFamily:'system-ui,-apple-system,sans-serif',letterSpacing:'.3px',
    cursor:'grab',userSelect:'none',
    boxShadow:'0 6px 18px rgba(254,44,85,.45)',
    transition:'transform .15s ease, box-shadow .15s ease',
    display:'flex',alignItems:'center',gap:'6px'
  });
  btn.addEventListener('mouseenter',function(){ if(!btn.__dragging) btn.style.transform='scale(1.06)'; });
  btn.addEventListener('mouseleave',function(){ btn.style.transform=''; });
  btn.__dragging=false;
  // 用 pointerdown/up 维护 __dragging 标志，避免拖拽时触发 hover 缩放
  btn.addEventListener('pointerdown',function(){btn.__dragging=true;});
  btn.addEventListener('pointerup',function(){btn.__dragging=false;});
  enableDrag(btn);
  document.body.appendChild(btn);
  restorePos(btn);
}

function init(){
  ensureBtn();
  // 仅手动：不再自动扫描/旋转/监听 DOM 变动。切页时由 checkUrlChange 清理残留。
  urlObs=new MutationObserver(checkUrlChange);
  urlObs.observe(document.querySelector('title')||document.documentElement,{childList:true});

  if(typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.onMessage){
    chrome.runtime.onMessage.addListener(function(m,s,r){
      if(m.action==='toggle'){toggle();r({ok:true,on:on});}
      else if(m.action==='getStatus'){r({on:on});}
      return true;
    });
  }
}

if(document.readyState==='loading')
  document.addEventListener('DOMContentLoaded',init);
else init();
})();
