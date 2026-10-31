export type Req={key:string;label:string;value:string};
export type KnowledgeItem={id:string;title:string;category:string;content:string;keywords:string[];status:"approved"|"draft"};
export const defaultKnowledge:KnowledgeItem[]=[
 {id:"KB-001",title:"การประเมินราคา",category:"นโยบายร้าน",content:"AI ห้ามเสนอราคา ประเมินราคาคร่าว ๆ ส่วนลด หรือเปิดเผยราคางานเก่า ต้องเก็บรายละเอียดให้ครบแล้วส่งให้แอดมินประเมินราคา",keywords:["ราคา","เท่าไหร่","กี่บาท","งบ","ส่วนลด"],status:"approved"},
 {id:"KB-002",title:"ข้อมูลพื้นฐานงานตัวอักษรไฟ",category:"ประเภทป้าย",content:"งานตัวอักษรไฟควรเก็บข้อความบนป้าย ประเภท/ขนาด จำนวนตัว รูปแบบไฟ การใช้งาน รูปหน้างาน โลโก้หรือแบบ และพื้นที่ติดตั้ง ถ้าลูกค้าไม่ทราบวัสดุให้บันทึกเพื่อให้แอดมินแนะนำ",keywords:["ตัวอักษร","ตัวหนังสือ","อักษรไฟ","ไฟออกหลัง","ไฟออกหน้า","ป้ายชื่อร้าน"],status:"approved"},
 {id:"KB-003",title:"ข้อมูลพื้นฐานงานกล่องไฟ",category:"ประเภทป้าย",content:"งานกล่องไฟควรเก็บข้อความหรือโลโก้ กว้าง×สูง ด้านเดียวหรือสองด้าน รูปแบบหน้า/วัสดุเท่าที่ลูกค้าทราบ Indoor/Outdoor รูปหน้างาน และพื้นที่ติดตั้ง",keywords:["กล่องไฟ","ป้ายกล่อง"],status:"approved"},
 {id:"KB-004",title:"ข้อมูลพื้นฐาน Neon Flex",category:"ประเภทป้าย",content:"งาน Neon Flex ควรขอข้อความหรือโลโก้ ขนาดโดยประมาณ สีไฟ ตำแหน่งติดตั้ง Indoor/Outdoor รูปหน้างาน และพื้นที่ติดตั้ง",keywords:["neon","นีออน","neon flex"],status:"approved"},
 {id:"KB-005",title:"ข้อมูลที่ไม่ควรเดาจากรูป",category:"กฎ AI",content:"รูปช่วยระบุลักษณะหน้างานและ reference ได้ แต่ห้ามยืนยันขนาดจริง วัสดุจริง ความแข็งแรง หรือเงื่อนไขติดตั้งจากภาพเพียงอย่างเดียว หากไม่แน่ใจให้ถามลูกค้าหรือส่งต่อแอดมิน",keywords:["รูป","ภาพ","หน้างาน","วัสดุ","ขนาด"],status:"approved"},
];
// Core fields used for progress. Extra facts (color/material/install position/etc.) are still extracted and displayed.
export const needed=["type","signtext","size","light","place","sitephoto","location"];
export const labels:Record<string,string>={type:"ประเภทงาน",signtext:"ข้อความบนป้าย",size:"ขนาด",light:"รูปแบบไฟ",place:"Indoor/Outdoor",sitephoto:"รูปหน้างาน",location:"พื้นที่ติดตั้ง"};

function cleanSignText(v:string){return v.trim().replace(/^[\s:："'“”]+|[\s,，.。!?！？"'“”]+$/g,'').trim()}
export function extract(text:string, prev:Req[]=[]){
 const map=new Map(prev.map(x=>[x.key,x])); const put=(key:string,label:string,value:string)=>{const v=String(value||'').trim();if(v)map.set(key,{key,label,value:v})};
 const t=text.trim();
 // Job type: understand common customer wording, not only technical product names.
 if(/ป้ายชื่อร้าน|ป้ายหน้าร้าน|ป้ายร้าน|ป้ายชื่อ(?!คน)/i.test(t)) put("type","ประเภทงาน","ป้ายชื่อร้าน/ป้ายหน้าร้าน");
 if(/ตัวอักษร|อักษรไฟ|ตัวหนังสือ|ตัวอักษรโลหะ|อักษรโลหะ/i.test(t)) put("type","ประเภทงาน","ตัวอักษรไฟ");
 if(/กล่องไฟ|ป้ายกล่อง/i.test(t)) put("type","ประเภทงาน","กล่องไฟ");
 if(/นีออน|neon\s*flex|neon/i.test(t)) put("type","ประเภทงาน","Neon Flex");
 if(/ไลท์บ็อกซ์|light\s*box/i.test(t)) put("type","ประเภทงาน","กล่องไฟ");

 // Sign wording/name. Prefer explicit phrases, then the common "ป้ายชื่อร้าน ABC" form.
 let sm=t.match(/(?:ข้อความ(?:บนป้าย)?|เขียนว่า|คำว่า|ชื่อร้าน(?:ว่า)?|ทำชื่อ)\s*["“']?\s*([^,，.!?\n]{1,60})/i);
 let sign=sm?.[1]||'';
 if(sign){sign=sign.split(/\s+(?:กว้าง|สูง|ขนาด|ไฟ|สี|ติด|ใช้|เอา|แบบ|วัสดุ)\b/i)[0]||sign;}
 if(!sign){sm=t.match(/ป้ายชื่อร้าน\s*["“']?\s*([A-Za-z0-9][A-Za-z0-9&._\- ]{0,39})/i);sign=sm?.[1]||'';if(sign)sign=sign.split(/\s+(?:กว้าง|สูง|ขนาด|ไฟ|สี|ติด|แบบ)\b/i)[0]||sign;}
 sign=cleanSignText(sign); if(sign)put("signtext","ข้อความบนป้าย",sign);

 // Dimensions: preserve direction when customer gives only width/height.
 const wh=t.match(/(?:กว้าง\s*)?(\d+(?:\.\d+)?)\s*(?:ซม\.?|cm|เมตร|ม\.)?\s*[x×*]\s*(?:สูง\s*)?(\d+(?:\.\d+)?)\s*(ซม\.?|cm|เมตร|ม\.)?/i);
 if(wh) put("size","ขนาด",`${wh[1]} × ${wh[2]} ${wh[3]||""}`.trim());
 else {
  const width=t.match(/กว้าง\s*(?:ประมาณ\s*)?(\d+(?:\.\d+)?)\s*(ซม\.?|cm|เมตร|ม\.)/i);
  const height=t.match(/สูง\s*(?:ประมาณ\s*)?(\d+(?:\.\d+)?)\s*(ซม\.?|cm|เมตร|ม\.)/i);
  if(width&&height) put("size","ขนาด",`กว้าง ${width[1]} ${width[2]} × สูง ${height[1]} ${height[2]}`);
  else if(width) put("size","ขนาด",`กว้าง ${width[1]} ${width[2]}`);
  else if(height) put("size","ขนาด",`สูง ${height[1]} ${height[2]}`);
  else {const cm=t.match(/(?:ขนาด\s*)?(\d{2,3})\s*(?:ซม\.?|cm)/i);if(cm)put("size","ขนาด",cm[1]+" ซม.");const m=t.match(/(?:ขนาด\s*)?(\d+(?:\.\d+)?)\s*(?:เมตร|ม\.)/);if(m)put("size","ขนาด",m[1]+" เมตร");}
 }

 if(/ไฟออกหลัง|ออกหลัง|backlit|halo/i.test(t)) put("light","รูปแบบไฟ","ไฟออกหลัง");
 if(/ไฟออกหน้า|ออกหน้า|frontlit/i.test(t)) put("light","รูปแบบไฟ","ไฟออกหน้า");
 if(/ไฟออกขอบ|ไฟขอบ|side\s*lit/i.test(t)) put("light","รูปแบบไฟ","ไฟออกขอบ");
 if(/ไม่เอาไฟ|ไม่มีไฟ|ไม่ติดไฟ/i.test(t)) put("light","รูปแบบไฟ","ไม่มีไฟ");
 if(/วอร์ม\s*ไวท์|วอร์มไวท์|warm\s*white|วอร์ม|warm/i.test(t)) put("color","สีไฟ","Warm White");
 else if(/คูล\s*ไวท์|cool\s*white/i.test(t)) put("color","สีไฟ","Cool White");
 else if(/เดย์ไลท์|daylight/i.test(t)) put("color","สีไฟ","Daylight");
 else if(/ไฟขาว|สีไฟ\s*ขาว|ไฟสีขาว/i.test(t)) put("color","สีไฟ","ขาว");

 if(/หน้าร้าน|ภายนอก|outdoor|นอกอาคาร|ด้านนอก/i.test(t)) put("place","การใช้งาน","Outdoor");
 if(/ในร้าน|ภายใน|indoor|ในอาคาร|ด้านใน/i.test(t)) put("place","การใช้งาน","Indoor");
 if(/หน้าร้าน/i.test(t)) put("install_position","ตำแหน่งติดตั้ง","หน้าร้าน");
 if(/บนผนัง|ติดผนัง/i.test(t)) put("install_position","ตำแหน่งติดตั้ง","ผนัง");

 if(/โลโก้|logo/i.test(t)) put("logo","โลโก้/Artwork","มี/กล่าวถึงโลโก้");
 if(/ไฟล์(?:โลโก้|แบบ)|ai\s*file|illustrator|pdf|vector|เวกเตอร์/i.test(t)) put("artwork","ไฟล์แบบ/Artwork","มี/กล่าวถึงไฟล์แบบ");
 if(/รูปหน้างาน|รูปหน้าร้าน|ภาพหน้างาน|ส่งรูป|มีรูป(?:หน้างาน|ร้าน)?/i.test(t)) put("sitephoto","รูปหน้างาน","มี/กำลังส่ง");
 const qty=t.match(/(\d+)\s*(?:ตัว|อักษร)/); if(qty) put("qty","จำนวนตัวอักษร",qty[1]+" ตัว");
 const material=t.match(/(?:วัสดุ|ทำจาก|เอา)\s*(อะคริลิก|สแตนเลส|อลูมิเนียม|อะลูมิเนียม|เหล็ก|ทองเหลือง|พลาสวูด|pvc)/i);if(material)put("material","วัสดุ",material[1]);

 // Geographic install area only; "หน้าร้าน" is position, not a province/location.
 const loc=t.match(/(?:ติดตั้งที่|อยู่ที่|แถว|จังหวัด)\s*([ก-๙A-Za-z][ก-๙A-Za-z\s-]{1,35})/i);
 if(loc){let v=loc[1].trim().split(/\s+(?:กว้าง|สูง|ขนาด|ไฟ|สี|ป้าย|อยาก|ต้องการ)\b/i)[0];if(v&&!/^หน้า?ร้าน$/i.test(v))put("location","พื้นที่ติดตั้ง",v.trim())}
 return [...map.values()];
}
export function nextQuestion(req:Req[]){const keys=new Set(req.map(x=>x.key));if(!keys.has("type"))return "พอมีรูปตัวอย่างหรือบอกได้ไหมครับว่าเป็นป้ายประเภทไหน เช่น ตัวอักษรไฟ กล่องไฟ หรือ Neon Flex";if(!keys.has("signtext"))return "บนป้ายต้องการให้เขียนชื่อหรือข้อความว่าอะไรครับ ถ้าเป็นโลโก้สามารถส่งไฟล์หรือรูปตัวอย่างมาได้ครับ";if(!keys.has("size"))return "ขอขนาดคร่าว ๆ ของป้ายหรือตัวอักษรได้ไหมครับ เช่น กว้าง×สูง หรือความสูงของตัวอักษร";if(!keys.has("light"))return "ต้องการไฟลักษณะไหนครับ เช่น ไฟออกหน้า ไฟออกหลัง หรือมีแบบตัวอย่างที่ต้องการ";if(!keys.has("place"))return "งานนี้ติดตั้งภายในหรือภายนอกอาคารครับ";if(!keys.has("sitephoto"))return "ขอรูปหน้างานหรือบริเวณที่จะติดตั้งเพิ่มเติมได้ไหมครับ จะช่วยให้ทีมดูรายละเอียดได้ครบขึ้น";if(!keys.has("location"))return "ติดตั้งที่จังหวัดหรือพื้นที่ไหนครับ";return "ข้อมูลหลักค่อนข้างครบแล้วครับ เดี๋ยวผมสรุปรายละเอียดส่งให้แอดมินตรวจและประเมินราคาต่อครับ";}
export function retrieveKnowledge(text:string){return defaultKnowledge.filter(k=>k.status==="approved"&&k.keywords.some(w=>text.toLowerCase().includes(w.toLowerCase()))).slice(0,3)}
