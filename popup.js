// 抖音图片旋转助手 - Popup v2
(function(){
var sw=document.getElementById('sw'),row=document.getElementById('row');

function update(state){
  if(state)sw.classList.add('on');
  else sw.classList.remove('on');
}

function sendMsg(action,cb){
  chrome.tabs.query({active:true,currentWindow:true},function(tabs){
    var tab=tabs[0];
    if(!tab||!tab.id){if(cb)cb(null);return;}
    // 检查是否为抖音页面
    if(tab.url&&tab.url.indexOf('douyin.com')===-1){if(cb)cb(null);return;}
    chrome.tabs.sendMessage(tab.id,{action:action},function(resp){
      // 忽略连接错误（content script 未注入时）
      if(chrome.runtime.lastError){
        if(cb)cb(null);
        return;
      }
      if(cb)cb(resp);
    });
  });
}

row.addEventListener('click',function(){
  sendMsg('toggle',function(r){
    if(r&&typeof r.on==='boolean')update(r.on);
  });
});

// 初始化状态
sendMsg('getStatus',function(r){
  if(r&&typeof r.on==='boolean')update(r.on);
});
})();
