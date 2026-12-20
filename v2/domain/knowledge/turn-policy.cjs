'use strict';
const bare = s => /^(?:HD[-_ ]?)?[A-Z]{1,10}[-_]?\d+[A-Z0-9.+-]*[。.!！]?$/i.test(String(s||'').trim());
function turnLanguage(message,history,uiLang,isEnglish){
 if(!bare(message))return uiLang;
 for(const m of [...history].reverse()){
  if(m.role!=='user'||bare(m.content))continue;
  if(isEnglish(m.content))return 'en';
  if(/[\u4e00-\u9fff]/.test(m.content))return 'zh';
 }
 return uiLang;
}
function supportScope(message,history,models){
 const prior=[...history].reverse().find(m=>m.role==='user'&&!bare(m.content));
 const q=bare(message)?(prior?.content||'')+' '+message:message;
 const language=/语言|[意德法西日俄英韩葡中]语|意大利语|language|italian|spanish|german|french/i.test(q);
 const norm=s=>String(s).toUpperCase().replace(/^HD[-_ ]?/,'').replace(/[。.!！]$/,'').trim();
 const ids=[...new Set([...models,...(bare(message)?[message]:[])].map(norm).filter(Boolean))];
 const names=s=>String(s).toLowerCase().replace(/[\s_-]/g,'').match(/magicplayer|hdplayer|hdset|hdshow|ledart|hd201[0-9]|hdvideo|hdwell/g)||[];
 const named=names(q);
 function accepts(row){
  if(!ids.length&&!(language&&/处理器|processor/i.test(q)))return true;
  const declared=(Array.isArray(row.modelIds)?row.modelIds:[]).map(norm);
  if(declared.some(id=>ids.includes(id)))return true;
  const title=names(row.name);
  if(title.some(n=>named.includes(n)))return true;
  if(!language)return true;
  if(declared.length)return false;
  if(!title.length)return true;
  const tokens=String(row.text||'').toUpperCase().match(/[A-Z]+\d+[A-Z0-9]*/g)||[];
  return ids.some(id=>tokens.includes(id));
 }
 return {language,accepts};
}
function uniqueAdvice(body,lines){
 const contact=s=>/(联系|咨询|contact|reach out)/i.test(s)&&/(定制|customiz|customis)/i.test(s)&&/(语言|语种|language)/i.test(s);
 let seen=contact(body);
 return [...new Set(lines)].filter(t=>{
  if(!contact(t)||t.length>100||/[\d\n]/.test(t))return true;
  if(seen)return false;
  seen=true;return true;
 });
}
module.exports={turnLanguage,supportScope,uniqueAdvice};

// Keep suffixes significant and preserve genuinely shared documents.
const modelTokens=s=>[...new Set((String(s||'').toUpperCase().match(/[A-Z]{1,8}\d+[A-Z0-9]*/g)||[]).filter(t=>!/^V\d+$/.test(t)))];
function scopeAnswer(message,previous,out,en){
 if(!out||out.status!=='answer'||out.error)return out;
 const ids=modelTokens(message);
 if(!ids.length&&/处理器|processors?\b/i.test(message)&&/支持|support|available/i.test(message)&&/语言|意大利语|法语|日语|德语|西班牙语|葡萄牙语|韩语|俄语|阿拉伯语|italian|language|french|german|spanish|korean|russian|portuguese|arabic|japanese/i.test(message)&&!out.fileRequired&&!/哪些|哪款|推荐|系列|全部|所有|比较|软件|播放器|which|recommend|series|compare|software|player|hdset|[，,;\n]/i.test(message)&&message.length<85){
  return {...out,status:'clarify',reply:en?'Which processor model are you using? Language support varies by model.':'请问您用的是哪款处理器？不同型号支持的界面语言可能不同。',results:[],claims:[]};
 }
 if(ids.length!==1)return out;
 const id=ids[0],family=id.match(/^[A-Z]+\d+/)[0];
 const exact=s=>modelTokens(s).includes(id);
 const rows=out.results||[];
 if(rows.some(r=>r.download&&exact(r.name))){
  const filtered=rows.filter(r=>!r.download||exact(r.name)||!modelTokens(r.name).some(t=>t.startsWith(family)));
  if(filtered.length!==rows.length)out={...out,results:filtered};
 }
 const question=bare(message)?String(previous||''):String(message);
 if(!/支持|有没有|support|available/i.test(question)||/定制|custom|授权|软件|software|player|hdset|系统|字幕|播放|翻译|translate|manual|文档|资料|规格书|怎么|如何|设置|[,，;；\n]/i.test(question))return out;
 const langs=[['意大利语','Italian'],['德语','German'],['法语','French'],['西班牙语','Spanish'],['葡萄牙语','Portuguese'],['俄语','Russian'],['日语','Japanese'],['韩语','Korean'],['阿拉伯语','Arabic']];
 const hits=langs.filter(pair=>pair.some(w=>question.toLowerCase().includes(w.toLowerCase())));
 if(hits.length!==1||!/^VP\d+[A-Z0-9]*$/.test(id)||out.fileRequired||!Array.isArray(out.evidence))return out;
 const [zh,english]=hits[0];
 const own=out.evidence.filter(e=>e.modelIds?.some(exact)||exact(e.name));
 if(!own.length)return out;
 const mentions=s=>String(s).includes(zh)||String(s).toLowerCase().includes(english.toLowerCase());
 if(out.evidence.some(e=>(own.includes(e)&&mentions(e.text))||String(e.text).split(/[\n|]/).some(line=>exact(line)&&mentions(line))))return out;
 if(!mentions(out.reply))return out;
 return {...out,reply:en?'The standard HD-'+id+' does not support '+english+'. Please contact sales or technical support to check whether customization is available.':'HD-'+id+' 标准版不支持'+zh+'。如需定制，请联系销售或技术支持确认。'};
}
module.exports.scopeAnswer=scopeAnswer;
