'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../woodson-unified-header'),'utf8');
function fixture(origin){
 const events={},clicks={},attrs=new Map([['aria-expanded','false']]);let Header,focused=false;
 const button={hidden:true,setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),addEventListener:(k,f)=>clicks[k]=f,focus:()=>focused=true};
 const w={WLTawkCommerceAssist:{},WLTurtleboxPromo:{},location:{origin},addEventListener:(k,f)=>events[k]=f,customElements:{get:()=>null,define:(k,v)=>Header=v}};w.top=w;
 vm.runInNewContext(source,{window:w,document:{currentScript:null},HTMLElement:function(){}});
 Header.prototype.installChatLauncher.call({shadowRoot:{querySelector:()=>button}});
 return {w,button,events,click:()=>clicks.click(),focused:()=>focused};
}
test('Wix header retains native chat until ready, then opens its engine and restores focus after minimizing',()=>{
 const f=fixture('https://www.woodsonlumber.com');let hidden=0,shown=0,maximized=0,open=false;
 assert.equal(f.button.hidden,true);
 f.w.Tawk_API={hideWidget(){hidden++;},showWidget(){shown++;},maximize(){maximized++;open=true;f.events.tawkChatMaximized();},isChatMaximized:()=>open};
 f.events.tawkLoad();assert.equal(f.button.hidden,false);assert.equal(hidden,1);
 f.click();assert.equal(maximized,1);assert.ok(shown>=1);assert.equal(f.button.getAttribute('aria-expanded'),'true');
 open=false;f.events.tawkChatMinimized();assert.equal(f.button.getAttribute('aria-expanded'),'false');assert.equal(hidden,2);assert.equal(f.focused(),true);
});
test('native unified header leaves its existing page launcher in control',()=>{
 const f=fixture('https://webtrack.woodsonlumber.com');assert.equal(f.button.hidden,true);assert.equal(Object.keys(f.events).length,0);
});
