"use strict";
const {normalizeText}=require("../api/ai-product-search")._test;

// Shopping-only nominal lumber index. Hardware that fits a size stays in the
// regular ranker; lumber lengths must not lose to shorter, precut stud titles.
function dimension(value) {
  const text=normalizeText(String(value).replace(/#\s*[1-4]\b/g," grade ")).replace(/\b(?:inches|inch)\b/g," ").replace(/\s+/g," ").trim();
  const match=text.match(/\b(\d{1,2}) x (\d{1,2})(?:\s+(?:x\s+)?(\d{1,2})(?!\d|\s*\/))?\b/);
  if(!match)return null;
  return {size:Number(match[1])+"x"+Number(match[2]),length:match[3]?Number(match[3]):null,text,match};
}
function traits(product) {
  const text=normalizeText(product.title+" "+product.category);
  const treated=/\btreated\b/.test(text)&&!(/\buntreated\b/.test(text));
  const special=/\b(?:fire|borate)\b/.test(text);
  const cedar=/\bcedar\b/.test(text),pine=/\b(?:yellow pine|southern pine|syp|yp)\b/.test(text);
  const spruce=/\b(?:spruce|spf|whitewood|white pine|doug fir|douglas fir|hf|df)\b/.test(text);
  const stud=/\bstuds?\b/.test(text);
  return {text,treated,special,cedar,pine,spruce,stud,family:treated?(special?"special-treated":"treated"):cedar?"cedar":pine?"pine":spruce?"spruce":stud?"stud":"framing"};
}
function prepareLumber(products) {
  return products.filter(p=>/^lumber\b/i.test(p.category||"")).map(product=>({product,dimension:dimension(product.title),...traits(product)})).filter(p=>p.dimension);
}
function searchLumber(index,query) {
  const d=dimension(query);if(!d)return null;
  let residual=d.text.replace(d.match[0]," ").replace(/\b(?:feet|foot|ft|inches|inch)\b/g," ");
  // A customer asking for a 2x4 hanger, panel, wire, etc. retains that intent.
  const allowed=/^(?:\s|\d|lumber|wood|boards?|framing|studs?|yellow|southern|pine|syp|yp|spruce|spf|whitewood|white|cedar|doug|douglas|fir|hf|df|treated|untreated|pressure|pt|fire|borate|grade|number|no|standard|better|and|or|i|need|want|find|show|me|looking|for|a)+$/;
  if(residual.trim()&&!allowed.test(residual))return null;
  const q=normalizeText(query),wanted={cedar:/\bcedar\b/.test(q),pine:/\b(?:pine|syp|yp)\b/.test(q),spruce:/\b(?:spruce|spf|whitewood|white pine|doug|douglas|fir|hf|df)\b/.test(q),treated:/\b(?:treated|pt)\b/.test(q)&&!/\buntreated\b/.test(q),untreated:/\buntreated\b/.test(q),stud:/\bstuds?\b/.test(q),fire:/\bfire\b/.test(q),borate:/\bborate\b/.test(q)};
  if(/\bwhite pine\b/.test(q))wanted.pine=false;
  const grade=String(query).match(/#\s*([1-4])\b/);
  let matches=index.filter(p=>p.dimension.size===d.size&&(!d.length||p.dimension.length===d.length));
  matches=matches.filter(p=>(!wanted.cedar||p.cedar)&&(!wanted.pine||p.pine)&&(!wanted.spruce||p.spruce)&&(!wanted.treated||p.treated)&&(!wanted.untreated||!p.treated)&&(!wanted.stud||p.stud)&&(!wanted.fire||/\bfire\b/.test(p.text))&&(!wanted.borate||/\bborate\b/.test(p.text))&&(!(wanted.treated&&!wanted.fire&&!wanted.borate)||!p.special)&&(!grade||new RegExp("#\\s*"+grade[1]+"\\b").test(p.product.title)));
  matches.sort((a,b)=>Number(b.product.availability==="in_stock")-Number(a.product.availability==="in_stock") || (a.dimension.length||8)-(b.dimension.length||8) || Number(!/#2\b/.test(a.product.title))-Number(!/#2\b/.test(b.product.title)) || a.product.title.localeCompare(b.product.title));
  const groups=new Map();
  for(const family of ["pine","spruce","cedar","treated","stud","framing","special-treated"]){const group=matches.filter(p=>p.family===family);if(group.length)groups.set(family,group);}
  const result=[];
  // Round-robin the actual matching families before capping; longer families
  // cannot crowd cedar or treated lumber off the first page.
  while(groups.size&&result.length<40)for(const [family,group] of groups){const item=group.shift();result.push({product:item.product,score:500-result.length});if(!group.length)groups.delete(family);if(result.length===40)break;}
  return result;
}
module.exports={prepareLumber,searchLumber,dimension};
